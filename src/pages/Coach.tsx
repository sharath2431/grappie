// German application coach: CV + cover letter + job ad -> honest match report. Nothing is saved.
import { useRef, useState } from 'react';
import { ArrowRight, CheckCircle2, CircleDashed, FileUp, Sparkles, XCircle } from 'lucide-react';
import { Card, ErrorBox, ScoreRing, Spinner, btn, inputClass } from '../components/ui';
import { useI18n } from '../i18n';
import { aiFetch, friendlyError } from '../lib/api';
import { useModels } from '../lib/useModels';
import { cleanText, extractText } from '../interview/resumeParser';
import type { Language } from '../../shared/types';

interface Review {
  matchScore: number;
  requirements: { requirement: string; status: 'met' | 'partly' | 'missing'; evidence: string }[];
  missingKeywords: string[];
  germanConventions: { ok: boolean; point: string }[];
  improvements: { before: string; after: string; why: string }[];
  summary: string;
  model: string;
}

const STATUS = {
  met: { icon: CheckCircle2, cls: 'text-green-700 dark:text-green-400' },
  partly: { icon: CircleDashed, cls: 'text-amber-700 dark:text-amber-400' },
  missing: { icon: XCircle, cls: 'text-red-700 dark:text-red-400' },
} as const;

export default function Coach() {
  const { t, language: uiLanguage } = useI18n();
  const { models, model, setModel } = useModels();
  const [cvText, setCvText] = useState('');
  const [fileName, setFileName] = useState('');
  const [coverLetter, setCoverLetter] = useState('');
  const [jobAd, setJobAd] = useState('');
  const [language, setLanguage] = useState<Language>(uiLanguage);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [review, setReview] = useState<Review | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function readFile(file: File) {
    setError('');
    try {
      const text = cleanText(await extractText(file));
      if (text.length < 50) throw new Error(t('setup.tooShort'));
      setCvText(text);
      setFileName(file.name);
    } catch (e) {
      const message = (e as Error).message;
      setError(message === 'UNSUPPORTED' ? t('setup.badType') : t('setup.readError', { message }));
    }
  }

  async function run() {
    setBusy(true);
    setError('');
    setReview(null);
    try {
      setReview(await aiFetch<Review>('/api/coach/review', { cvText, coverLetter, jobAd, language, model }));
    } catch (e) {
      setError(friendlyError(e, t));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="font-display text-3xl font-extrabold">{t('coach.title')}</h1>
      <p className="mt-1 text-slate-600 dark:text-slate-400">{t('coach.subtitle')}</p>

      <Card className="mt-6 space-y-5">
        <div>
          <span className="font-semibold">{t('coach.cv')}</span>
          <button type="button" onClick={() => fileRef.current?.click()} className={`${btn.secondary} mt-2 flex w-full justify-center`}>
            <FileUp className="h-4 w-4" /> {fileName || t('coach.uploadCv')}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".pdf,.docx,.txt"
            className="sr-only"
            aria-label={t('coach.uploadCv')}
            onChange={(e) => e.target.files?.[0] && readFile(e.target.files[0])}
          />
        </div>
        <div>
          <label htmlFor="jobAd" className="font-semibold">{t('coach.jobAd')}</label>
          <textarea id="jobAd" rows={7} value={jobAd} onChange={(e) => setJobAd(e.target.value)} placeholder={t('coach.jobAdHint')} className={`${inputClass} mt-2`} />
        </div>
        <div>
          <label htmlFor="cover" className="font-semibold">
            {t('coach.cover')} <span className="font-normal text-slate-500">({t('coach.optional')})</span>
          </label>
          <textarea id="cover" rows={6} value={coverLetter} onChange={(e) => setCoverLetter(e.target.value)} className={`${inputClass} mt-2`} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="coachLang" className="font-semibold">{t('coach.feedbackLanguage')}</label>
            <select id="coachLang" value={language} onChange={(e) => setLanguage(e.target.value as Language)} className={`${inputClass} mt-2`}>
              <option value="de">{t('common.langDe')}</option>
              <option value="en">{t('common.langEn')}</option>
            </select>
          </div>
          <div>
            <label htmlFor="coachModel" className="font-semibold">{t('setup.model')}</label>
            <select id="coachModel" value={model} onChange={(e) => setModel(e.target.value)} className={`${inputClass} mt-2`}>
              {!models.some((m) => m.id === model) && model && <option value={model}>{model}</option>}
              {models.map((m) => (
                <option key={m.id} value={m.id}>{m.name}</option>
              ))}
            </select>
          </div>
        </div>
        <p className="text-xs text-slate-500">{t('coach.privacy')}</p>
        {error && <ErrorBox message={error} onClose={() => setError('')} />}
        <button onClick={run} disabled={busy || cvText.length < 50 || jobAd.trim().length < 80 || !model} className={`${btn.primary} w-full justify-center py-3`}>
          {busy ? <Spinner /> : <Sparkles className="h-4 w-4" />} {busy ? t('coach.checking') : t('coach.check')}
        </button>
      </Card>

      {review && (
        <section aria-live="polite" className="mt-8 space-y-6">
          <Card className="flex flex-col items-center gap-6 sm:flex-row">
            <ScoreRing value={review.matchScore} label={t('coach.match')} />
            <div>
              <h2 className="text-xl font-bold">{t('coach.summary')}</h2>
              <p className="mt-1 text-slate-700 dark:text-slate-300">{review.summary}</p>
              <p className="mt-2 text-xs text-slate-500">{t('coach.matchNote')}</p>
            </div>
          </Card>

          <Card>
            <h2 className="text-lg font-bold">{t('coach.requirements')}</h2>
            <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
              {review.requirements.map((r, i) => {
                const S = STATUS[r.status];
                return (
                  <li key={i} className="flex gap-3 py-2.5">
                    <S.icon className={`mt-0.5 h-5 w-5 shrink-0 ${S.cls}`} aria-hidden />
                    <div>
                      <p className="font-medium">
                        {r.requirement} <span className={`text-xs font-semibold ${S.cls}`}>· {t(`coach.status.${r.status}`)}</span>
                      </p>
                      {r.evidence && <p className="text-sm text-slate-500">{r.evidence}</p>}
                    </div>
                  </li>
                );
              })}
            </ul>
          </Card>

          {review.missingKeywords.length > 0 && (
            <Card>
              <h2 className="text-lg font-bold">{t('coach.keywords')}</h2>
              <p className="mt-1 text-xs text-slate-500">{t('coach.keywordsNote')}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {review.missingKeywords.map((k) => (
                  <span key={k} className="rounded-full bg-amber-50 px-3 py-1 text-sm text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">{k}</span>
                ))}
              </div>
            </Card>
          )}

          {review.germanConventions.length > 0 && (
            <Card>
              <h2 className="text-lg font-bold">{t('coach.conventions')}</h2>
              <ul className="mt-3 space-y-2">
                {review.germanConventions.map((c, i) => (
                  <li key={i} className="flex gap-2 text-sm">
                    {c.ok ? <CheckCircle2 className="h-4 w-4 shrink-0 text-green-600" aria-label="ok" /> : <XCircle className="h-4 w-4 shrink-0 text-red-600" aria-label="fix" />}
                    {c.point}
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {review.improvements.length > 0 && (
            <Card>
              <h2 className="text-lg font-bold">{t('coach.improvements')}</h2>
              <div className="mt-3 space-y-4">
                {review.improvements.map((imp, i) => (
                  <div key={i} className="rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-700">
                    {imp.before && <p className="text-slate-500 line-through decoration-red-400">{imp.before}</p>}
                    <p className="mt-1 flex gap-2 font-medium"><ArrowRight className="mt-0.5 h-4 w-4 shrink-0 text-green-600" aria-hidden /> {imp.after}</p>
                    {imp.why && <p className="mt-1 text-xs text-slate-500">{imp.why}</p>}
                  </div>
                ))}
              </div>
            </Card>
          )}
          <p className="text-center text-xs text-slate-500">{t('coach.disclaimer', { model: review.model })}</p>
        </section>
      )}
    </div>
  );
}
