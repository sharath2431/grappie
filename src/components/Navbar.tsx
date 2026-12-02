import { Link, NavLink } from 'react-router-dom';
import { FileCheck2, FlaskConical, History, LogIn, LogOut, Mic, Moon, Shield, Sun } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n';
import { useTheme } from '../lib/theme';

export default function Navbar() {
  const { user, signOut } = useAuth();
  const { t, language, setLanguage } = useI18n();
  const { dark, toggle } = useTheme();
  const link = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
      isActive ? 'bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
    }`;

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/85 backdrop-blur print:hidden dark:border-slate-800 dark:bg-slate-950/85">
      <nav className="mx-auto flex h-14 max-w-6xl items-center gap-2 px-4">
        <Link to="/" className="mr-2 flex items-center gap-2 font-display text-lg font-extrabold tracking-tight">
          <span className="h-2.5 w-2.5 rounded-full bg-brand-500" /> Grappie
          <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-brand-600 dark:bg-brand-500/15 dark:text-brand-400">v2</span>
        </Link>
        {user && (
          <>
            <NavLink to="/setup" className={link}>
              <Mic className="h-4 w-4" /> <span className="hidden sm:inline">{t('nav.practice')}</span>
            </NavLink>
            <NavLink to="/coach" className={link}>
              <FileCheck2 className="h-4 w-4" /> <span className="hidden sm:inline">{t('nav.coach')}</span>
            </NavLink>
            <NavLink to="/lab" className={link}>
              <FlaskConical className="h-4 w-4" /> <span className="hidden md:inline">{t('nav.lab')}</span>
            </NavLink>
            <NavLink to="/history" className={link}>
              <History className="h-4 w-4" /> <span className="hidden sm:inline">{t('nav.history')}</span>
            </NavLink>
          </>
        )}
        <NavLink to="/privacy" className={link}>
          <Shield className="h-4 w-4" /> <span className="hidden sm:inline">{t('nav.privacy')}</span>
        </NavLink>
        <div className="ml-auto flex items-center gap-1">
          <button
            onClick={() => setLanguage(language === 'en' ? 'de' : 'en')}
            className="rounded-lg px-2.5 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            title={t('nav.language')}
          >
            {language === 'en' ? 'DE' : 'EN'}
          </button>
          <button onClick={toggle} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800" aria-label="Theme">
            {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          {user ? (
            <button onClick={signOut} className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800">
              <LogOut className="h-4 w-4" /> <span className="hidden md:inline">{t('nav.logout')}</span>
            </button>
          ) : (
            <NavLink to="/login" className={link}>
              <LogIn className="h-4 w-4" /> {t('nav.login')}
            </NavLink>
          )}
        </div>
      </nav>
    </header>
  );
}
