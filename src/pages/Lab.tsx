// AI evaluation lab: run the labelled test set through free models and compare how well each one rates answers.
import { useState } from 'react';
import { Bar } from 'react-chartjs-2';
import { BarElement, CategoryScale, Chart as ChartJS, Legend, LinearScale, Tooltip } from 'chart.js';
import { Download, FlaskConical, Play } from 'lucide-react';
import { Card, ErrorBox, Spinner, btn, inputClass } from '../components/ui';
import { useI18n } from '../i18n';
import { ApiError, apiFetch, friendlyError } from '../lib/api';
import { useModels } from '../lib/useModels';
import { LAB_ITEMS, computeMetrics, labRecords, scoresFromEvaluation, type ModelMetrics, type RunResult } from '../../shared/lab';
import type { AnswerEvaluation } from '../../shared/types';

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend);

const MAX_MODELS = 3;
const short = (id: string) => id.split('/').pop()!.replace(':free', '');

export default function Lab() {
  const { t } = useI18n();
  const { models } = useModels();
  const [chosen, setChosen] = useState<string[]>([]);
  const [runsPerModel, setRunsPerModel] = useState(1);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  const [raw, setRaw] = useState<Record<string, RunResult[]>>({});

  const busy = progress !== '';
  const results = Object.entries(raw).map(([model, runs]) => ({ model, metrics: computeMetrics(runs) }));

  function toggle(id: string) {
    setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : c.length < MAX_MODELS ? [...c, id] : c));
  }

  async function run() {
    setError('');
    setRaw({});
    const all: Record<string, RunResult[]> = {};
    try {
      for (const model of chosen) {
        all[model] = [];
        for (let r = 0; r < runsPerModel; r++) {
          setProgress(t('lab.running', { model: short(model), run: r + 1, runs: runsPerModel }));
          const started = performance.now();
          try {
            const res = await apiFetch<{ answers: AnswerEvaluation[] }>('/api/interview/evaluate', {
              method: 'POST',
              body: { records: labRecords(), strictModel: true, type: 'mixed', language: 'en', model },
            });
            const scores = scoresFromEvaluation(res.answers);
            all[model].push({ ok: scores.every((s) => s !== null), ms: performance.now() - started, scores });
          } catch (e) {
            // Daily limit or login problems stop the whole lab; a model failing only counts as one failed run.
            if (e instanceof ApiError && ['DAILY_LIMIT', 'RATE_LIMITED', 'UNAUTHORIZED', 'CONFIG_MISSING', 'AI_KEY_INVALID', 'AI_NO_CREDITS'].includes(e.code)) throw e;
            all[model].push({ ok: false, ms: performance.now() - started, scores: [] });
          }
          setRaw({ ...all });
        }
      }
    } catch (e) {
      setError(friendlyError(e, t));
    } finally {
      setProgress('');
    }
  }

  function exportJson() {
    const data = { date: new Date().toISOString(), runsPerModel, items: LAB_ITEMS, results: Object.entries(raw).map(([model, runs]) => ({ model, runs, metrics: computeMetrics(runs) })) };
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `grappie-eval-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const metricRows: { key: keyof ModelMetrics; label: string; unit: string; better: 'high' | 'low' }[] = [
    { key: 'accuracy', label: t('lab.accuracy'), unit: '%', better: 'high' },
    { key: 'orderAccuracy', label: t('lab.order'), unit: '%', better: 'high' },
    { key: 'validRate', label: t('lab.valid'), unit: '%', better: 'high' },
    { key: 'spread', label: t('lab.spread'), unit: ' pts', better: 'low' },
    { key: 'avgMs', label: t('lab.latency'), unit: ' ms', better: 'low' },
  ];
  const colours = ['#1a6bff', '#16a34a', '#f59e0b'];

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="flex items-center gap-2 font-display text-3xl font-extrabold">
        <FlaskConical className="h-7 w-7 text-brand-600" aria-hidden /> {t('lab.title')}
      </h1>
      <p className="mt-1 text-slate-600 dark:text-slate-400">{t('lab.subtitle')}</p>

      <Card className="mt-6 space-y-5">
        <div>
          <p className="font-semibold">{t('lab.chooseModels', { max: MAX_MODELS })}</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {models.map((m) => (
              <label key={m.id} className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700">
                <input type="checkbox" checked={chosen.includes(m.id)} onChange={() => toggle(m.id)} disabled={busy || (!chosen.includes(m.id) && chosen.length >= MAX_MODELS)} />
                {m.name}
              </label>
            ))}
            {models.length === 0 && <Spinner />}
          </div>
        </div>
        <div className="flex flex-wrap items-end gap-4">
          <div>
            <label htmlFor="runs" className="font-semibold">{t('lab.runs')}</label>
            <select id="runs" value={runsPerModel} onChange={(e) => setRunsPerModel(Number(e.target.value))} className={`${inputClass} mt-2 w-40`} disabled={busy}>
              <option value={1}>1</option>
              <option value={2}>2 ({t('lab.runsHint')})</option>
            </select>
          </div>
          <p className="text-sm text-slate-500">{t('lab.cost', { calls: chosen.length * runsPerModel })}</p>
        </div>
        <details className="text-sm">
          <summary className="cursor-pointer font-semibold">{t('lab.howTitle')}</summary>
          <p className="mt-2 text-slate-600 dark:text-slate-400">{t('lab.how')}</p>
        </details>
        {error && <ErrorBox message={error} onClose={() => setError('')} />}
        <div className="flex flex-wrap gap-2">
          <button onClick={run} disabled={busy || chosen.length === 0} className={btn.primary}>
            {busy ? <Spinner /> : <Play className="h-4 w-4" />} {busy ? progress : t('lab.start')}
          </button>
          {results.length > 0 && !busy && (
            <button onClick={exportJson} className={btn.secondary}>
              <Download className="h-4 w-4" /> {t('lab.export')}
            </button>
          )}
        </div>
      </Card>

      {results.length > 0 && (
        <section className="mt-8 space-y-6" aria-live="polite">
          <Card>
            <h2 className="text-lg font-bold">{t('lab.quality')}</h2>
            <div className="mt-4 h-72">
              <Bar
                aria-label={t('lab.quality')}
                options={{ maintainAspectRatio: false, scales: { y: { min: 0, max: 100 } } }}
                data={{
                  labels: [t('lab.accuracy'), t('lab.order'), t('lab.valid')],
                  datasets: results.map((r, i) => ({
                    label: short(r.model),
                    backgroundColor: colours[i],
                    data: [r.metrics.accuracy ?? 0, r.metrics.orderAccuracy ?? 0, r.metrics.validRate],
                  })),
                }}
              />
            </div>
          </Card>

          <Card className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left dark:border-slate-700">
                  <th className="py-2 pr-4">{t('lab.metric')}</th>
                  {results.map((r) => (
                    <th key={r.model} className="py-2 pr-4">{short(r.model)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {metricRows.map((row) => (
                  <tr key={row.key} className="border-b border-slate-100 dark:border-slate-800">
                    <td className="py-2 pr-4">
                      {row.label} <span className="text-xs text-slate-500">({row.better === 'high' ? t('lab.higher') : t('lab.lower')})</span>
                    </td>
                    {results.map((r) => {
                      const v = r.metrics[row.key] as number | null;
                      return <td key={r.model} className="py-2 pr-4 font-semibold">{v === null ? '—' : `${v}${row.unit}`}</td>;
                    })}
                  </tr>
                ))}
                {(['good', 'average', 'weak'] as const).map((level) => (
                  <tr key={level} className="border-b border-slate-100 dark:border-slate-800">
                    <td className="py-2 pr-4">{t(`lab.avgFor.${level}`)}</td>
                    {results.map((r) => (
                      <td key={r.model} className="py-2 pr-4">{r.metrics.avgScoreByLevel[level] ?? '—'}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-3 text-xs text-slate-500">{t('lab.note')}</p>
          </Card>
        </section>
      )}
    </div>
  );
}
