import { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Info, Mic, MicOff, Repeat2, Send, SkipForward, Square, Timer } from 'lucide-react';
import GrappieFace from '../components/GrappieFace';
import { Card, ErrorBox, Spinner, btn, inputClass } from '../components/ui';
import { useInterview } from '../context/InterviewContext';
import { useI18n } from '../i18n';
import { aiFetch, apiFetch, friendlyError } from '../lib/api';
import { startAttentionTracker } from '../interview/attention';
import { createRecognizer, speak, speechRecognitionSupported, stopSpeaking } from '../interview/speech';
import { buildSession } from '../interview/session';
import { countFillers, countWords, speechStats } from '../../shared/speech';
import type { AnswerRecord, Evaluation } from '../../shared/types';

const THINK_SECONDS = 15;
const MAX_FOLLOW_UPS = 2;
const MIN_WORDS_FOR_FOLLOW_UP = 12;

type Phase = 'asking' | 'thinking' | 'answering' | 'waiting' | 'evaluating';

export default function Interview() {
  const { setup, questions, stream, reset } = useInterview();
  const { t, list } = useI18n();
  const navigate = useNavigate();

  const [index, setIndex] = useState(0);
  const [followUp, setFollowUp] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>('asking');
  const [think, setThink] = useState(THINK_SECONDS);
  const [answer, setAnswer] = useState('');
  const [interim, setInterim] = useState('');
  const [listening, setListening] = useState(false);
  const [talking, setTalking] = useState(false);
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [elapsed, setElapsed] = useState(0);
  const [eye, setEye] = useState<'off' | 'loading' | 'on' | 'contact' | 'away' | 'failed'>(stream?.getVideoTracks().length ? 'loading' : 'off');

  const [hint, setHint] = useState<'' | 'hintFast' | 'hintLook' | 'hintFillers'>('');
  const lastContactAt = useRef(Date.now());
  const records = useRef<AnswerRecord[]>([]);
  const followUpsUsed = useRef(0);
  const answerStart = useRef(0);
  const mainAnswer = useRef<{ answer: string; seconds: number } | null>(null);
  const startedAt = useRef(Date.now());
  const phaseRef = useRef<Phase>('asking');
  const active = useRef(true); // master stop flag: false = interview over, ignore late events
  const videoRef = useRef<HTMLVideoElement>(null);
  const tracker = useRef<Awaited<ReturnType<typeof startAttentionTracker>> | null>(null);
  const recognizer = useRef<ReturnType<typeof createRecognizer>>(null);

  phaseRef.current = phase;
  const question = questions[index];

  // ---------- voice input ----------
  useEffect(() => {
    if (!setup) return;
    recognizer.current = createRecognizer(setup.language, {
      onFinal: (text) => setAnswer((a) => (a ? `${a} ${text}` : text)),
      onInterim: setInterim,
      onError: (code) => setError(`Mic: ${code}`),
    });
    return () => recognizer.current?.stop();
  }, [setup]);

  const startMic = useCallback(() => {
    if (!active.current || !recognizer.current) return;
    recognizer.current.start();
    setListening(true);
  }, []);
  const stopMic = useCallback(() => {
    recognizer.current?.stop();
    setListening(false);
  }, []);

  // ---------- camera + eye-contact tracking (on this device only) ----------
  useEffect(() => {
    if (!stream?.getVideoTracks().length || !videoRef.current) return;
    videoRef.current.srcObject = stream;
    let cancelled = false;
    startAttentionTracker(videoRef.current, () => phaseRef.current === 'answering', (contact, face) => {
      if (contact) lastContactAt.current = Date.now();
      setEye(!face ? 'away' : contact ? 'contact' : 'away');
    })
      .then((tr) => {
        if (cancelled) return tr.stop();
        tracker.current = tr;
        setEye('on');
      })
      .catch(() => !cancelled && setEye('failed'));
    return () => {
      cancelled = true;
      tracker.current?.stop();
    };
  }, [stream]);

  // ---------- elapsed time ----------
  useEffect(() => {
    const timer = setInterval(() => setElapsed(Math.round((Date.now() - startedAt.current) / 1000)), 1000);
    return () => clearInterval(timer);
  }, []);

  // ---------- live speaking hints (only while answering) ----------
  useEffect(() => {
    if (phase !== 'answering' || !setup) return setHint('');
    const timer = setInterval(() => {
      const text = answer;
      const words = countWords(text);
      const secs = (Date.now() - answerStart.current) / 1000;
      const trackingOn = tracker.current !== null;
      if (trackingOn && Date.now() - Math.max(lastContactAt.current, answerStart.current) > 4000) return setHint('hintLook');
      if (secs >= 15 && words >= 25 && (words / secs) * 60 > 175) return setHint('hintFast');
      if (words >= 20 && (countFillers(text, setup.language) / words) * 100 > 8) return setHint('hintFillers');
      setHint('');
    }, 1000);
    return () => clearInterval(timer);
  }, [phase, answer, setup]);

  // ---------- ask a question: speak it, then think time, then answer ----------
  const beginAnswering = useCallback(() => {
    if (!active.current) return;
    stopSpeaking();
    setTalking(false);
    setPhase('answering');
    answerStart.current = Date.now();
    startMic();
  }, [startMic]);

  const ask = useCallback(
    async (text: string) => {
      if (!setup || !active.current) return;
      stopMic();
      setAnswer('');
      setInterim('');
      setPhase('asking');
      await speak(text, setup.language, () => setTalking(true));
      setTalking(false);
      if (!active.current || phaseRef.current !== 'asking') return;
      setThink(THINK_SECONDS);
      setPhase('thinking');
    },
    [setup, stopMic],
  );

  useEffect(() => {
    if (question) ask(question.q);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  useEffect(() => {
    if (phase !== 'thinking') return;
    if (think <= 0) return beginAnswering();
    const timer = setTimeout(() => setThink((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [phase, think, beginAnswering]);

  // Space bar = microphone on/off (not while typing in the answer box)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || (e.target as HTMLElement).tagName === 'TEXTAREA' || phaseRef.current !== 'answering') return;
      e.preventDefault();
      listening ? stopMic() : startMic();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [listening, startMic, stopMic]);

  // Clean up everything when leaving the page
  useEffect(
    () => () => {
      active.current = false;
      stopSpeaking();
      recognizer.current?.stop();
      tracker.current?.stop();
    },
    [],
  );

  if (!setup || !questions.length) return <Navigate to="/setup" replace />;

  // ---------- moving through the interview ----------
  const seconds = () => Math.max(1, Math.round((Date.now() - answerStart.current) / 1000));

  function nextQuestion() {
    setFollowUp(null);
    mainAnswer.current = null;
    if (index + 1 >= questions.length) finish();
    else {
      setComment(list('interview.reactions')[index % 5] ?? '');
      setIndex(index + 1);
    }
  }

  async function submit() {
    const text = answer.trim();
    if (!text) return setError(t('interview.emptyAnswer'));
    stopMic();
    setError('');

    if (followUp && mainAnswer.current) {
      // This was the answer to a follow-up question
      records.current.push({
        question: question.q,
        category: question.category,
        answer: mainAnswer.current.answer,
        skipped: false,
        followUp: { question: followUp, answer: text },
        seconds: mainAnswer.current.seconds + seconds(),
      });
      return nextQuestion();
    }

    const wantFollowUp = setup!.followUps && followUpsUsed.current < MAX_FOLLOW_UPS && text.split(/\s+/).length >= MIN_WORDS_FOR_FOLLOW_UP;
    if (wantFollowUp) {
      setPhase('waiting');
      try {
        const { followUp: next } = await aiFetch<{ followUp: string | null }>('/api/interview/followup', {
          question: question.q,
          answer: text,
          type: setup!.type,
          language: setup!.language,
          model: setup!.model,
        });
        followUpsUsed.current++;
        if (next && active.current) {
          mainAnswer.current = { answer: text, seconds: seconds() };
          setFollowUp(next);
          return ask(next);
        }
      } catch {
        // A follow-up is a bonus: if it fails, simply continue.
      }
    }
    records.current.push({ question: question.q, category: question.category, answer: text, skipped: false, seconds: seconds() });
    nextQuestion();
  }

  function skip() {
    stopMic();
    stopSpeaking();
    setError('');
    if (followUp && mainAnswer.current) {
      records.current.push({ question: question.q, category: question.category, answer: mainAnswer.current.answer, skipped: false, followUp: { question: followUp, answer: '' }, seconds: mainAnswer.current.seconds });
    } else {
      records.current.push({ question: question.q, category: question.category, answer: '', skipped: true, seconds: 0 });
    }
    nextQuestion();
  }

  function endEarly() {
    if (!window.confirm(t('interview.endConfirm'))) return;
    stopMic();
    stopSpeaking();
    // The current and all later questions count as skipped
    for (let i = records.current.length; i < questions.length; i++) {
      records.current.push({ question: questions[i].q, category: questions[i].category, answer: '', skipped: true, seconds: 0 });
    }
    finish();
  }

  async function finish() {
    active.current = false;
    stopMic();
    stopSpeaking();
    if (!records.current.some((r) => !r.skipped && r.answer.trim())) {
      // Nothing was answered: there is nothing to rate, so we go back without an AI call.
      reset();
      return navigate('/setup', { replace: true });
    }
    setPhase('evaluating');
    const attention = tracker.current?.counter.summary() ?? null;
    tracker.current?.stop();
    try {
      const evaluation = await aiFetch<Evaluation>('/api/interview/evaluate', {
        records: records.current,
        type: setup!.type,
        role: setup!.role,
        company: setup!.company,
        language: setup!.language,
        model: setup!.model,
      });
      const speech = speechStats(
        records.current.flatMap((r) => [{ text: r.answer, seconds: r.seconds }, ...(r.followUp ? [{ text: r.followUp.answer, seconds: 0 }] : [])]),
        setup!.language,
      );
      const session = buildSession(setup!, records.current, evaluation, { durationSeconds: (Date.now() - startedAt.current) / 1000, attention, speech });
      let saveError = '';
      try {
        const saved = await apiFetch<{ id: string; created_at: string }>('/api/sessions', { method: 'POST', body: session });
        Object.assign(session, saved);
      } catch (e) {
        saveError = friendlyError(e, t);
      }
      reset();
      navigate(session.id ? `/report/${session.id}` : '/report/unsaved', { state: { session, saveError, fresh: true }, replace: true });
    } catch (e) {
      setError(friendlyError(e, t));
      setPhase('waiting');
    }
  }

  // ---------- screen ----------
  if (phase === 'evaluating') {
    return (
      <div className="flex flex-col items-center gap-5 px-4 py-28 text-center">
        <GrappieFace size={96} talking />
        <Spinner className="h-8 w-8 text-brand-500" />
        <p className="font-display text-xl font-bold">{t('interview.evaluating')}</p>
      </div>
    );
  }

  const canSpeak = speechRecognitionSupported();
  const mm = `${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, '0')}`;
  const eyeBadge = {
    off: { cls: 'bg-slate-100 text-slate-500 dark:bg-slate-800', text: t('interview.camOff'), icon: EyeOff },
    loading: { cls: 'bg-slate-100 text-slate-500 dark:bg-slate-800', text: t('interview.trackerLoading'), icon: Eye },
    failed: { cls: 'bg-amber-50 text-amber-700 dark:bg-amber-950/40', text: t('interview.trackerFailed'), icon: EyeOff },
    on: { cls: 'bg-slate-100 text-slate-600 dark:bg-slate-800', text: t('interview.eyeContact'), icon: Eye },
    contact: { cls: 'bg-green-50 text-green-700 dark:bg-green-950/40 dark:text-green-300', text: t('interview.eyeContact'), icon: Eye },
    away: { cls: 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300', text: t('interview.eyeContact'), icon: EyeOff },
  }[eye];
  const EyeIcon = eyeBadge.icon;
  const failedFinish = phase === 'waiting' && !active.current;

  return (
    <div className="mx-auto grid max-w-6xl gap-5 px-4 py-8 lg:grid-cols-[300px_1fr]">
      {/* Left: Grappie, camera, progress */}
      <aside className="space-y-4">
        <Card className="flex flex-col items-center text-center">
          <GrappieFace size={88} talking={talking} />
          <p className="mt-3 min-h-[1.5rem] text-sm italic text-slate-500">{comment}</p>
        </Card>
        <Card className="space-y-3">
          <div className="flex items-center justify-between text-sm">
            <span className="font-semibold">{t('interview.question', { n: index + 1, total: questions.length })}</span>
            <span className="flex items-center gap-1 text-slate-500">
              <Timer className="h-4 w-4" /> {mm}
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div className="h-full rounded-full bg-brand-500 transition-all" style={{ width: `${(index / questions.length) * 100}%` }} />
          </div>
        </Card>
        {stream?.getVideoTracks().length ? (
          <div className="relative overflow-hidden rounded-2xl bg-slate-900">
            <video ref={videoRef} autoPlay muted playsInline className="aspect-[4/3] w-full object-cover" style={{ transform: 'scaleX(-1)' }} />
          </div>
        ) : null}
        <div className={`flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium ${eyeBadge.cls}`}>
          <EyeIcon className="h-4 w-4" /> {eyeBadge.text}
        </div>
      </aside>

      {/* Right: question + answer */}
      <section className="space-y-4">
        <Card>
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-brand-600 dark:text-brand-400">
            {followUp ? t('interview.followUp') : question.category}
          </div>
          {followUp && <p className="mb-2 text-sm text-slate-500 line-through decoration-slate-300">{question.q}</p>}
          <p className="font-display text-xl font-bold leading-snug sm:text-2xl">{followUp ?? question.q}</p>
          {phase === 'thinking' && (
            <div className="mt-4 flex items-center gap-3 rounded-xl bg-brand-50 px-4 py-3 text-sm dark:bg-brand-500/10">
              <Timer className="h-4 w-4 text-brand-600" />
              <span className="flex-1">{t('interview.think', { s: think })}</span>
              <button onClick={beginAnswering} className="font-semibold text-brand-600 hover:underline dark:text-brand-400">
                {t('interview.startNow')}
              </button>
            </div>
          )}
        </Card>

        <Card>
          <div className="mb-2 flex items-center justify-between">
            <span className={`flex items-center gap-2 text-sm font-semibold ${listening ? 'text-red-600' : 'text-slate-500'}`}>
              {listening && <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-red-500" />}
              {listening ? t('interview.listening') : t('interview.micOff')}
            </span>
            {canSpeak && (
              <button onClick={listening ? stopMic : startMic} disabled={phase !== 'answering'} className={listening ? btn.secondary : btn.primary}>
                {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                {listening ? t('interview.stopMic') : t('interview.startMic')}
              </button>
            )}
          </div>
          <textarea
            rows={7}
            value={answer + (interim ? (answer ? ' ' : '') + interim : '')}
            onChange={(e) => {
              setAnswer(e.target.value);
              setInterim('');
            }}
            onFocus={() => phase === 'thinking' && beginAnswering()}
            placeholder={t('interview.answerPlaceholder')}
            className={inputClass}
            disabled={phase === 'waiting' || phase === 'asking'}
          />
          {hint && (
            <p role="status" className="mt-2 flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
              <Info className="h-4 w-4 shrink-0" /> {t(`interview.${hint}`)}
            </p>
          )}
          {error && <div className="mt-3"><ErrorBox message={error} onClose={() => setError('')} /></div>}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {failedFinish ? (
              <button onClick={finish} className={btn.primary}>
                {t('common.retry')}
              </button>
            ) : (
              <>
                <button onClick={submit} disabled={phase !== 'answering'} className={btn.primary}>
                  {phase === 'waiting' ? <Spinner className="h-4 w-4" /> : <Send className="h-4 w-4" />}
                  {phase === 'waiting' ? t('interview.thinking') : t('interview.submit')}
                </button>
                <button onClick={skip} disabled={phase === 'waiting'} className={btn.secondary}>
                  <SkipForward className="h-4 w-4" /> {t('interview.skip')}
                </button>
                <button onClick={() => ask(followUp ?? question.q)} disabled={phase === 'waiting'} className={btn.secondary}>
                  <Repeat2 className="h-4 w-4" /> {t('interview.repeat')}
                </button>
                <button onClick={endEarly} disabled={phase === 'waiting'} className={`${btn.danger} ml-auto`}>
                  <Square className="h-4 w-4" /> {t('interview.end')}
                </button>
              </>
            )}
          </div>
        </Card>
      </section>
    </div>
  );
}
