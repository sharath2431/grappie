import { Link } from 'react-router-dom';
import { FileText, MessageSquareMore, Mic, ShieldCheck, Sparkles } from 'lucide-react';
import GrappieFace from '../components/GrappieFace';
import { btn } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n';

export default function Home() {
  const { t } = useI18n();
  const { user } = useAuth();
  const features = [
    { icon: FileText, title: t('home.f1t'), text: t('home.f1d') },
    { icon: Mic, title: t('home.f2t'), text: t('home.f2d') },
    { icon: MessageSquareMore, title: t('home.f3t'), text: t('home.f3d') },
    { icon: Sparkles, title: t('home.f4t'), text: t('home.f4d') },
  ];
  return (
    <div>
      <section className="mx-auto flex max-w-5xl flex-col items-center px-4 pb-16 pt-14 text-center">
        <span className="mb-6 inline-flex items-center gap-2 rounded-full border border-brand-100 bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-600 dark:border-brand-500/20 dark:bg-brand-500/10 dark:text-brand-400">
          <span className="h-1.5 w-1.5 rounded-full bg-brand-500" /> {t('home.badge')}
        </span>
        <GrappieFace size={112} />
        <h1 className="mt-8 font-display text-4xl font-extrabold tracking-tight sm:text-6xl">
          {t('home.title')}
          <span className="block bg-gradient-to-r from-brand-500 to-indigo-500 bg-clip-text text-transparent">{t('home.titleAccent')}</span>
        </h1>
        <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-600 dark:text-slate-400 sm:text-lg">{t('home.subtitle')}</p>
        <Link to={user ? '/setup' : '/login'} className={`${btn.primary} mt-8 px-7 py-3.5 text-base`}>
          <Mic className="h-5 w-5" /> {user ? t('home.cta') : t('home.ctaLogin')}
        </Link>
        <p className="mt-4 flex items-center gap-1.5 text-xs text-slate-500">
          <ShieldCheck className="h-4 w-4 text-green-600" /> {t('home.privacyNote')}
        </p>
      </section>

      <section className="mx-auto grid max-w-6xl gap-4 px-4 sm:grid-cols-2 lg:grid-cols-4">
        {features.map(({ icon: Icon, title, text }) => (
          <div key={title} className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 inline-flex rounded-xl bg-brand-50 p-2.5 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400">
              <Icon className="h-5 w-5" />
            </div>
            <h3 className="font-display font-bold">{title}</h3>
            <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-400">{text}</p>
          </div>
        ))}
      </section>

      <section className="mx-auto max-w-3xl px-4 py-16">
        <h2 className="mb-6 text-center font-display text-2xl font-extrabold">{t('home.howTitle')}</h2>
        <ol className="space-y-3">
          {[1, 2, 3, 4].map((n) => (
            <li key={n} className="flex gap-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-500 font-bold text-white">{n}</span>
              <span className="pt-1 text-sm text-slate-700 dark:text-slate-300">{t(`home.how${n}`)}</span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
