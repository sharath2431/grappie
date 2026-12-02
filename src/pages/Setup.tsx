import { useEffect, useRef, useState, type DragEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Camera, CheckCircle2, FileUp, Mic, Play, X } from 'lucide-react';
import { Card, ErrorBox, Spinner, btn, inputClass } from '../components/ui';
import { useInterview, type InterviewSetup } from '../context/InterviewContext';
import { useI18n } from '../i18n';
import { aiFetch, apiFetch, friendlyError } from '../lib/api';
import { fetchFreeModels, type ModelOption } from '../lib/models';
import { cleanText, extractText } from '../interview/resumeParser';
import { speechRecognitionSupported } from '../interview/speech';
import { INTERVIEW_TYPES, type InterviewType, type Language, type Question } from '../../shared/types';

type DeviceState = 'idle' | 'asking' | 'ready' | 'micOnly' | 'denied';

export default function Setup() {
  const { t, language: uiLanguage } = useI18n();
  const navigate = useNavigate();
  const interview = useInterview();
  const previous = interview.setup;

  const [resumeText, setResumeText] = useState(previous?.resumeText ?? '');
  const [fileName, setFileName] = useState('');
  const [jobDescription, setJobDescription] = useState(previous?.jobDescription ?? '');
  const [type, setType] = useState<InterviewType>(previous?.type ?? 'mixed');
  const [language, setLanguage] = useState<Language>(previous?.language ?? uiLanguage);
  const [role, setRole] = useState(previous?.role ?? '');
  const [company, setCompany] = useState(previous?.company ?? '');
  const [count, setCount] = useState(previous?.count ?? 6);
  const [followUps, setFollowUps] = useState(previous?.followUps ?? true);
  const [useCamera, setUseCamera] = useState(previous?.useCamera ?? true);
  const [models, setModels] = useState<ModelOption[]>([]);
  const [model, setModel] = useState(previous?.model ?? '');
  const [device, setDevice] = useState<DeviceState>('idle');
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [reading, setReading] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState('');
  const videoRef = useRef<HTMLVideoElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const handedOver = useRef(false);

  // Free models (live from OpenRouter) + the server's default model
  useEffect(() => {
    Promise.all([fetchFreeModels().catch(() => []), apiFetch<{ defaultModel: string | null }>('/api/config').catch(() => ({ defaultModel: null }))]).then(
      ([list, config]) => {
        setModels(list);
        setModel((m) => m || config.defaultModel || list[0]?.id || '');
      },
    );
  }, []);

  // Stop the camera if the user leaves the page without starting
  useEffect(
    () => () => {
      if (!handedOver.current) stream?.getTracks().forEach((track) => track.stop());
    },
    [stream],
  );

  useEffect(() => {
    if (videoRef.current) videoRef.current.srcObject = stream;
  }, [stream, device]);

  async function readFile(file: File) {
    setError('');
    setReading(true);
    try {
      const text = cleanText(await extractText(file));
      if (text.length < 50) throw new Error(t('setup.tooShort'));
      setResumeText(text);
      setFileName(file.name);
    } catch (e) {
      const message = (e as Error).message;
      setError(message === 'UNSUPPORTED' ? t('setup.badType') : t('setup.readError', { message }));
    } finally {
      setReading(false);
    }
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file) readFile(file);
  }

  async function requestDevices(): Promise<MediaStream | null> {
    stream?.getTracks().forEach((track) => track.stop());
    setDevice('asking');
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true, video: useCamera ? { width: 640, height: 480 } : false });
      setStream(s);
      setDevice(useCamera ? 'ready' : 'micOnly');
      return s;
    } catch {
      setDevice('denied');
      setStream(null);
      return null;
    }
  }

  async function start() {
    if (!resumeText) return setError(t('setup.needResume'));
    setError('');
    setStarting(true);
    const s = stream ?? (await requestDevices());
    const setup: InterviewSetup = { resumeText, jobDescription, type, language, role, company, count, followUps, model, useCamera: useCamera && Boolean(s?.getVideoTracks().length) };
    try {
      const { questions } = await aiFetch<{ questions: Question[] }>('/api/interview/questions', {
        resumeText,
        jobDescription,
        type,
        role,
        company,
        language,
        count,
        model,
      });
      handedOver.current = true;
      interview.start(setup, questions, s);
      navigate('/interview');
    } catch (e) {
      setError(friendlyError(e, t));
      setStarting(false);
    }
  }

  const aiCalls = 1 + (followUps ? 2 : 0) + 1;
  const pill = (active: boolean) =>
    `rounded-xl border px-3 py-2 text-sm font-medium transition ${
      active ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300' : 'border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800'
    }`;

  if (starting) {
    return (
      <div className="flex flex-col items-center gap-4 px-4 py-32 text-center">
        <Spinner className="h-10 w-10 text-brand-500" />
        <p className="font-display text-xl font-bold">{t('setup.preparing')}</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <h1 className="font-display text-3xl font-extrabold">{t('setup.title')}</h1>
      <p className="mt-1 text-slate-600 dark:text-slate-400">{t('setup.subtitle')}</p>

      {error && <div className="mt-4"><ErrorBox message={error} onClose={() => setError('')} /></div>}

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {/* Resume */}
        <Card className="md:col-span-2">
          <h2 className="font-semibold">{t('setup.resume')}</h2>
          <p className="mb-3 text-xs text-slate-500">{t('setup.resumeHelp')}</p>
          {resumeText ? (
            <div className="flex items-center gap-3 rounded-xl bg-green-50 px-4 py-3 text-sm text-green-800 dark:bg-green-950/40 dark:text-green-300">
              <CheckCircle2 className="h-5 w-5" />
              <span className="flex-1 truncate">
                {fileName && <b className="mr-2">{fileName}</b>}
                {t('setup.resumeLoaded', { chars: resumeText.length })}
              </span>
              <button onClick={() => { setResumeText(''); setFileName(''); }} className="flex items-center gap-1 text-xs font-semibold hover:underline">
                <X className="h-3.5 w-3.5" /> {t('setup.clear')}
              </button>
            </div>
          ) : (
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={onDrop}
              className="flex flex-col items-center gap-2 rounded-xl border-2 border-dashed border-slate-300 px-4 py-8 text-center dark:border-slate-700"
            >
              {reading ? <Spinner className="h-6 w-6 text-brand-500" /> : <FileUp className="h-7 w-7 text-slate-400" />}
              <button onClick={() => fileRef.current?.click()} className={btn.secondary} disabled={reading}>
                {t('setup.upload')}
              </button>
              <span className="text-xs text-slate-500">{t('setup.dropHere')}</span>
              <input
                ref={fileRef}
                type="file"
                accept=".pdf,.docx,.txt"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) readFile(file);
                  e.target.value = '';
                }}
              />
            </div>
          )}
        </Card>

        {/* Job description */}
        <Card className="md:col-span-2">
          <label className="font-semibold" htmlFor="jd">
            {t('setup.jobDescription')}
          </label>
          <p className="mb-2 text-xs text-slate-500">{t('setup.jobDescriptionHelp')}</p>
          <textarea id="jd" rows={4} maxLength={8000} value={jobDescription} onChange={(e) => setJobDescription(e.target.value)} placeholder={t('setup.jobPlaceholder')} className={inputClass} />
        </Card>

        {/* Type */}
        <Card className="md:col-span-2">
          <h2 className="mb-3 font-semibold">{t('setup.type')}</h2>
          <div className="flex flex-wrap gap-2">
            {INTERVIEW_TYPES.map((it) => (
              <button key={it} onClick={() => setType(it)} className={pill(type === it)}>
                {t(`types.${it}`)}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-slate-500">{t(`typeHelp.${type}`)}</p>
        </Card>

        <Card>
          <h2 className="mb-3 font-semibold">{t('setup.language')}</h2>
          <div className="flex gap-2">
            {(['en', 'de'] as const).map((l) => (
              <button key={l} onClick={() => setLanguage(l)} className={pill(language === l)}>
                {l === 'en' ? '🇬🇧 ' : '🇩🇪 '}
                {t(l === 'en' ? 'common.langEn' : 'common.langDe')}
              </button>
            ))}
          </div>
        </Card>

        <Card>
          <h2 className="mb-3 font-semibold">{t('setup.count')}</h2>
          <div className="flex gap-2">
            {[4, 6, 8, 10].map((n) => (
              <button key={n} onClick={() => setCount(n)} className={pill(count === n)}>
                {n}
              </button>
            ))}
          </div>
        </Card>

        <Card>
          <label className="font-semibold" htmlFor="role">
            {t('setup.role')}
          </label>
          <input id="role" maxLength={100} value={role} onChange={(e) => setRole(e.target.value)} placeholder={t('setup.rolePlaceholder')} className={`${inputClass} mt-2`} />
        </Card>

        <Card>
          <label className="font-semibold" htmlFor="company">
            {t('setup.company')}
          </label>
          <input id="company" maxLength={100} value={company} onChange={(e) => setCompany(e.target.value)} placeholder={t('setup.companyPlaceholder')} className={`${inputClass} mt-2`} />
        </Card>

        <Card>
          <label className="flex cursor-pointer items-start gap-3">
            <input type="checkbox" checked={followUps} onChange={(e) => setFollowUps(e.target.checked)} className="mt-1 h-4 w-4 accent-brand-500" />
            <span>
              <span className="font-semibold">{t('setup.followUps')}</span>
              <span className="block text-xs text-slate-500">{t('setup.followUpsHelp')}</span>
            </span>
          </label>
        </Card>

        <Card>
          <label className="font-semibold" htmlFor="model">
            {t('setup.model')}
          </label>
          <select id="model" value={model} onChange={(e) => setModel(e.target.value)} className={`${inputClass} mt-2`}>
            {!models.some((m) => m.id === model) && model && <option value={model}>{model}</option>}
            {models.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
          <p className="mt-1 text-xs text-slate-500">{t('setup.modelHelp')}</p>
        </Card>

        {/* Camera + microphone */}
        <Card className="md:col-span-2">
          <h2 className="font-semibold">{t('setup.camera')}</h2>
          <p className="mb-3 text-xs text-slate-500">{t('setup.cameraHelp')}</p>
          <div className="flex flex-col gap-4 sm:flex-row">
            <div className="flex-1 space-y-3">
              <label className="flex cursor-pointer items-center gap-2 text-sm">
                <input type="checkbox" checked={useCamera} onChange={(e) => setUseCamera(e.target.checked)} className="h-4 w-4 accent-brand-500" />
                <Camera className="h-4 w-4" /> {t('setup.useCamera')}
              </label>
              <button onClick={requestDevices} className={btn.secondary} disabled={device === 'asking'}>
                {device === 'asking' ? <Spinner className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                {device === 'asking' ? t('setup.testing') : t('setup.test')}
              </button>
              {device === 'ready' && <p className="text-sm font-medium text-green-700 dark:text-green-400">✓ {t('setup.ready')}</p>}
              {device === 'micOnly' && <p className="text-sm font-medium text-green-700 dark:text-green-400">✓ {t('setup.micOnly')}</p>}
              {device === 'denied' && <p className="text-sm text-amber-700 dark:text-amber-400">{t('setup.denied')}</p>}
              {!speechRecognitionSupported() && <p className="text-sm text-amber-700 dark:text-amber-400">{t('setup.noSpeech')}</p>}
            </div>
            {device === 'ready' && (
              <video ref={videoRef} autoPlay muted playsInline className="aspect-[4/3] w-full rounded-xl bg-slate-900 object-cover sm:w-56" style={{ transform: 'scaleX(-1)' }} />
            )}
          </div>
        </Card>
      </div>

      <div className="mt-8 flex flex-col items-center gap-2">
        <button onClick={start} disabled={!resumeText || !model} className={`${btn.primary} px-8 py-3.5 text-base`}>
          <Play className="h-5 w-5" /> {t('setup.start')}
        </button>
        <p className="text-xs text-slate-500">{t('setup.aiCalls', { n: aiCalls })}</p>
      </div>
    </div>
  );
}
