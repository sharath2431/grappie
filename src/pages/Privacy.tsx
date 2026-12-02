import { useState } from 'react';
import { Card, ErrorBox, btn } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n';
import { apiFetch, friendlyError } from '../lib/api';

export default function Privacy() {
  const { t } = useI18n();
  const { user } = useAuth();
  const [done, setDone] = useState('');
  const [error, setError] = useState('');

  async function deleteAll() {
    if (!window.confirm(t('privacy.deleteAllConfirm'))) return;
    setError('');
    try {
      const { deleted } = await apiFetch<{ deleted: number }>('/api/sessions', { method: 'DELETE' });
      setDone(t('privacy.deleted', { n: deleted }));
    } catch (e) {
      setError(friendlyError(e, t));
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="font-display text-3xl font-extrabold">{t('privacy.title')}</h1>
      <p className="mt-2 text-slate-600 dark:text-slate-400">{t('privacy.intro')}</p>
      <div className="mt-6 space-y-4">
        {[1, 2, 3, 5].map((n) => (
          <Card key={n}>
            <h2 className="font-display text-lg font-bold">{t(`privacy.h${n}`)}</h2>
            <p className="mt-1 text-sm leading-relaxed text-slate-700 dark:text-slate-300">{t(`privacy.p${n}`)}</p>
          </Card>
        ))}
        <Card>
          <h2 className="font-display text-lg font-bold">{t('privacy.h4')}</h2>
          <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">{t('privacy.p4')}</p>
          {user && (
            <button onClick={deleteAll} className={`${btn.danger} mt-4`}>
              {t('privacy.deleteAll')}
            </button>
          )}
          {done && <p className="mt-3 text-sm text-green-700 dark:text-green-400">{done}</p>}
          {error && <div className="mt-3"><ErrorBox message={error} /></div>}
        </Card>
      </div>
      <p className="mt-6 text-xs text-slate-500">{t('privacy.note')}</p>
    </div>
  );
}
