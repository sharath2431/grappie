import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowUpRight, CheckCircle2, Eye, Lightbulb, Mic, Printer, RotateCcw, Target, TriangleAlert } from 'lucide-react';
import { Card, ErrorBox, ScoreRing, Spinner, btn } from '../components/ui';
import { useI18n } from '../i18n';
import { apiFetch, friendlyError } from '../lib/api';
import { answerScore } from '../../shared/scoring';
import type { SessionData, SessionItem } from '../interview/session';
import { useInterview } from '../context/InterviewContext';

function Metric({ icon: Icon, label, value, unit, help }: { icon: typeof Mic; label: string; value: number | null | undefined; unit?: string; help?: string }) {
  const { t } = useI18n();
  return (
    <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
        <Icon className="h-4 w-4" /> {label}
      </div>
      <div className="mt-1 font-display text-2xl font-extrabold">
        {value == null ? <span className="text-base font-medium text-slate-500 dark:text-slate-400">{t('common.notAvailable')}</span> : value}
        {value != null && unit && <span className="ml-1 text-sm font-medium text-slate-500">{unit}</span>}
      </div>
      {help && <p className="mt-1 text-xs text-slate-500">{help}</p>}
    </div>
  );
}

function List({ title, items, tone }: { title: string; items: string[]; tone: 'green' | 'amber' | 'blue' }) {
  const color = { green: 'text-green-700 dark:text-green-400', amber: 'text-amber-700 dark:text-amber-400', blue: 'text-brand-600 dark:text-brand-400' }[tone];
  const Icon = { green: CheckCircle2, amber: TriangleAlert, blue: ArrowUpRight }[tone];
  return (
    <Card>
      <h3 className="mb-3 font-display font-bold">{title}</h3>
      <ul className="space-y-2">
        {items.map((item) => (
          <li key={item} className="flex gap-2 text-sm leading-relaxed">
            <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${color}`} /> <span>{item}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export default function Report() {
  const { id } = useParams();
  const { t, language } = useI18n();
  const state = useLocation().state as { session?: SessionData; saveError?: string; fresh?: boolean } | null;
  const [session, setSession] = useState<SessionData | null>(state?.session ?? null);
  const [error, setError] = useState('');
  const interview = useInterview();
  const navigate = useNavigate();

  useEffect(() => {
    if (session || !id || id === 'unsaved') return;
    apiFetch<SessionData>(`/api/sessions/${id}`)
      .then(setSession)
      .catch((e) => setError(friendlyError(e, t)));
  }, [id, session, t]);

  if (error) return <div className="mx-auto max-w-3xl px-4 py-10"><ErrorBox message={error} /></div>;
  if (!session) return <div className="flex justify-center py-24"><Spinner className="h-8 w-8 text-brand-500" /></div>;

  const { delivery, summary, items } = session;

  /** Practise ONE question again: no new questions are generated (saves an AI call). */
  async function practise(item: SessionItem) {
    let stream: MediaStream | null = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
    } catch {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true }).catch(() => null);
    }
    interview.start(
      {
        resumeText: '',
        jobDescription: '',
        type: session!.interview_type,
        language: session!.language,
        role: session!.target_role ?? '',
        company: session!.target_company ?? '',
        count: 1,
        followUps: true,
        model: session!.model,
        useCamera: Boolean(stream?.getVideoTracks().length),
      },
      [{ q: item.question, category: item.category }],
      stream,
    );
    navigate('/interview');
  }
  const date = session.created_at
    ? new Intl.DateTimeFormat(language === 'de' ? 'de-DE' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(session.created_at))
    : '';
  const answered = items.filter((i) => !i.skipped).length;

  return (
    <div className="mx-auto max-w-5xl space-y-5 px-4 py-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-extrabold">{t('report.title')}</h1>
          <p className="mt-1 text-sm text-slate-500">
            {t(`types.${session.interview_type}`)} · {t(session.language === 'en' ? 'common.langEn' : 'common.langDe')}
            {session.target_role && ` · ${session.target_role}`}
            {session.target_company && ` · ${session.target_company}`}
            {date && ` · ${date}`} ·{' '}
            {session.duration_seconds < 60 ? `${session.duration_seconds} ${t('common.seconds')}` : `${Math.round(session.duration_seconds / 60)} ${t('common.minutes')}`}
          </p>
        </div>
        <div className="flex gap-2 print:hidden">
          <button onClick={() => window.print()} className={btn.secondary}>
            <Printer className="h-4 w-4" /> {t('report.print')}
          </button>
          <Link to="/setup" className={btn.primary}>
            <RotateCcw className="h-4 w-4" /> {t('report.again')}
          </Link>
        </div>
      </div>

      {state?.fresh && (state.saveError ? <ErrorBox message={t('report.notSaved', { message: state.saveError })} /> : <p className="text-sm text-green-700 dark:text-green-400 print:hidden">✓ {t('report.saved')}</p>)}

      <Card>
        <div className="flex flex-wrap items-center justify-around gap-6">
          <ScoreRing value={session.overall_score} label={t('report.overall')} size={150} />
          <ScoreRing value={session.answer_quality} label={t('report.answerQuality')} />
          <ScoreRing value={session.completion} label={`${t('report.completion')} (${answered}/${items.length})`} />
        </div>
        <p className="mt-4 text-center text-xs text-slate-500">
          {t('report.formula')}
        </p>
      </Card>

      <Card>
        <h2 className="font-display text-lg font-bold">{t('report.verdict')}</h2>
        <p className="mt-1 leading-relaxed text-slate-700 dark:text-slate-300">{summary.verdict}</p>
      </Card>

      <div className="grid gap-4 md:grid-cols-3">
        <List title={t('report.strengths')} items={summary.strengths} tone="green" />
        <List title={t('report.weaknesses')} items={summary.weaknesses} tone="amber" />
        <List title={t('report.improvements')} items={summary.improvements} tone="blue" />
      </div>

      <Card>
        <h2 className="mb-3 font-display text-lg font-bold">{t('report.delivery')}</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Metric icon={Mic} label={t('report.pace')} value={delivery.speech.wordsPerMinute} unit={t('report.paceUnit')} help={t('report.paceHelp')} />
          <Metric icon={Mic} label={t('report.fillers')} value={delivery.speech.fillerPer100Words} unit={t('report.fillersUnit')} />
          <Metric icon={Eye} label={t('report.eyeContact')} value={delivery.attention?.eyeContactPct} unit="%" />
          <Metric icon={Eye} label={t('report.facePresent')} value={delivery.attention?.facePresentPct} unit="%" />
        </div>
        <p className="mt-3 text-xs text-slate-500">{t('report.measuredOnDevice')}</p>
      </Card>

      <div>
        <h2 className="mb-3 font-display text-lg font-bold">{t('report.perQuestion')}</h2>
        <div className="space-y-3">
          {items.map((item, i) => (
            <Card key={i} className="break-inside-avoid">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wide text-brand-600 dark:text-brand-400">
                    {i + 1} · {item.category}
                  </span>
                  <p className="mt-1 font-semibold">{item.question}</p>
                </div>
                {item.evaluation && <span className="shrink-0 rounded-lg bg-brand-50 px-2.5 py-1 font-display text-lg font-extrabold text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">{answerScore(item.evaluation)}</span>}
              </div>
              <p className="mt-2 whitespace-pre-wrap rounded-xl bg-slate-50 p-3 text-sm text-slate-700 dark:bg-slate-950 dark:text-slate-300">
                {item.skipped ? <em>{t('report.skipped')}</em> : item.answer}
              </p>
              <button onClick={() => practise(item)} className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-brand-600 hover:underline print:hidden dark:text-brand-400">
                <Target className="h-3.5 w-3.5" /> {t('report.practise')}
              </button>
              {item.followUp && (
                <div className="mt-2 border-l-2 border-brand-200 pl-3 text-sm dark:border-brand-500/40">
                  <p className="font-medium">↳ {item.followUp.question}</p>
                  <p className="mt-1 text-slate-600 dark:text-slate-400">{item.followUp.answer || <em>{t('report.skipped')}</em>}</p>
                </div>
              )}
              {item.evaluation && (
                <>
                  <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {(['relevance', 'structure', 'specificity', 'communication'] as const).map((k) => (
                      <div key={k}>
                        <div className="flex justify-between text-xs text-slate-500">
                          <span>{t(`report.${k}`)}</span>
                          <span>{item.evaluation!.scores[k]}/10</span>
                        </div>
                        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                          <div className="h-full rounded-full bg-brand-500" style={{ width: `${item.evaluation!.scores[k] * 10}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                  <p className="mt-3 text-sm text-slate-700 dark:text-slate-300">{item.evaluation.feedback}</p>
                  <p className="mt-2 flex gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
                    <Lightbulb className="mt-0.5 h-4 w-4 shrink-0" /> <span><b>{t('report.tip')}:</b> {item.evaluation.tip}</span>
                  </p>
                  {item.evaluation.example && (
                    <details className="mt-2 rounded-xl border border-green-200 bg-green-50/60 p-3 text-sm dark:border-green-900 dark:bg-green-950/20">
                      <summary className="cursor-pointer font-semibold text-green-800 dark:text-green-300">{t('report.example')}</summary>
                      <p className="mt-2 whitespace-pre-wrap text-slate-700 dark:text-slate-300">{item.evaluation.example}</p>
                      <p className="mt-2 text-xs text-slate-500">{t('report.exampleNote')}</p>
                    </details>
                  )}
                </>
              )}
            </Card>
          ))}
        </div>
      </div>
      <p className="text-center text-xs text-slate-500">{t('report.aiNote')} · {session.model}</p>
    </div>
  );
}
