import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Line } from 'react-chartjs-2';
import { CategoryScale, Chart as ChartJS, Filler, LinearScale, LineElement, PointElement, Tooltip } from 'chart.js';
import { Trash2 } from 'lucide-react';
import { Card, ErrorBox, Spinner, btn } from '../components/ui';
import { useI18n } from '../i18n';
import { apiFetch, friendlyError } from '../lib/api';
import type { SessionData } from '../interview/session';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Filler);

type Row = Omit<SessionData, 'delivery' | 'summary' | 'items'> & { id: string; created_at: string };

export default function History() {
  const { t, language } = useI18n();
  const [rows, setRows] = useState<Row[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(
    async (before?: string) => {
      setLoading(true);
      try {
        const q = before ? `?before=${encodeURIComponent(before)}` : '';
        const data = await apiFetch<{ items: Row[]; nextCursor: string | null }>(`/api/sessions${q}`);
        setRows((r) => (before ? [...r, ...data.items] : data.items));
        setCursor(data.nextCursor);
      } catch (e) {
        setError(friendlyError(e, t));
      } finally {
        setLoading(false);
      }
    },
    [t],
  );

  useEffect(() => {
    load();
  }, [load]);

  async function remove(id: string) {
    if (!window.confirm(t('history.deleteConfirm'))) return;
    try {
      await apiFetch(`/api/sessions/${id}`, { method: 'DELETE' });
      setRows((r) => r.filter((x) => x.id !== id));
    } catch (e) {
      setError(friendlyError(e, t));
    }
  }

  const dateFmt = new Intl.DateTimeFormat(language === 'de' ? 'de-DE' : 'en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
  const chartRows = [...rows].reverse().slice(-20);

  return (
    <div className="mx-auto max-w-5xl space-y-5 px-4 py-10">
      <h1 className="font-display text-3xl font-extrabold">{t('history.title')}</h1>
      {error && <ErrorBox message={error} onClose={() => setError('')} />}

      {chartRows.length >= 2 && (
        <Card>
          <h2 className="font-display font-bold">{t('history.progress')}</h2>
          <p className="mb-3 text-xs text-slate-500">{t('history.progressHelp')}</p>
          <div className="h-56">
            <Line
              data={{
                labels: chartRows.map((r) => dateFmt.format(new Date(r.created_at))),
                datasets: [
                  {
                    label: t('report.overall'),
                    data: chartRows.map((r) => r.overall_score),
                    borderColor: '#1a6bff',
                    backgroundColor: 'rgba(26,107,255,0.12)',
                    fill: true,
                    tension: 0.3,
                  },
                ],
              }}
              options={{ maintainAspectRatio: false, scales: { y: { min: 0, max: 100 } }, plugins: { legend: { display: false } } }}
            />
          </div>
        </Card>
      )}

      {!loading && rows.length === 0 && !error && (
        <Card className="text-center">
          <p className="text-slate-600 dark:text-slate-400">{t('history.empty')}</p>
          <Link to="/setup" className={`${btn.primary} mt-4`}>
            {t('home.cta')}
          </Link>
        </Card>
      )}

      <div className="space-y-2">
        {rows.map((r) => (
          <Card key={r.id} className="flex flex-wrap items-center gap-4 !p-4">
            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-50 font-display text-lg font-extrabold text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
              {r.overall_score}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">
                {t(`types.${r.interview_type}`)}
                {r.target_role && ` · ${r.target_role}`}
                {r.target_company && ` · ${r.target_company}`}
              </p>
              <p className="text-xs text-slate-500">
                {dateFmt.format(new Date(r.created_at))} · {r.language.toUpperCase()} · {t('report.answerQuality')} {r.answer_quality} · {t('report.completion')} {r.completion}%
              </p>
            </div>
            <Link to={`/report/${r.id}`} className={btn.secondary}>
              {t('history.open')}
            </Link>
            <button onClick={() => remove(r.id)} className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40" aria-label={t('common.delete')}>
              <Trash2 className="h-4 w-4" />
            </button>
          </Card>
        ))}
      </div>

      {loading && <div className="flex justify-center py-6"><Spinner className="h-6 w-6 text-brand-500" /></div>}
      {cursor && !loading && (
        <div className="text-center">
          <button onClick={() => load(cursor)} className={btn.secondary}>
            {t('history.loadMore')}
          </button>
        </div>
      )}
    </div>
  );
}
