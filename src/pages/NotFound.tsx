import { Link } from 'react-router-dom';
import GrappieFace from '../components/GrappieFace';
import { btn } from '../components/ui';
import { useI18n } from '../i18n';

export default function NotFound() {
  const { t } = useI18n();
  return (
    <div className="flex flex-col items-center px-4 py-24 text-center">
      <GrappieFace size={80} />
      <h1 className="mt-6 font-display text-3xl font-extrabold">{t('notFound.title')}</h1>
      <Link to="/" className={`${btn.primary} mt-6`}>
        {t('notFound.home')}
      </Link>
    </div>
  );
}
