import { useI18n } from '../i18n';

export default function SetupNeeded() {
  const { t } = useI18n();
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <h1 className="font-display text-3xl font-extrabold">{t('setupNeeded.title')}</h1>
      <p className="mt-3 text-slate-600 dark:text-slate-400">{t('setupNeeded.text')}</p>
    </div>
  );
}
