import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';
import { useI18n } from './i18n';
import FeedbackButton from './components/FeedbackButton';
import { Spinner } from './components/ui';
import { supabaseConfigured } from './lib/supabase';
import Home from './pages/Home';
import Login from './pages/Login';
// Heavy pages are loaded only when needed (code splitting): faster first page load.
const Setup = lazy(() => import('./pages/Setup'));
const Interview = lazy(() => import('./pages/Interview'));
const Report = lazy(() => import('./pages/Report'));
const History = lazy(() => import('./pages/History'));
const Coach = lazy(() => import('./pages/Coach'));
const Lab = lazy(() => import('./pages/Lab'));
import Privacy from './pages/Privacy';
import NotFound from './pages/NotFound';
import SetupNeeded from './pages/SetupNeeded';

const guard = (el: JSX.Element) => <ProtectedRoute>{el}</ProtectedRoute>;

export default function App() {
  const { t } = useI18n();
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <a href="#main" className="sr-only z-50 rounded-lg bg-brand-600 px-4 py-2 font-semibold text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4">
        {t('common.skip')}
      </a>
      <Navbar />
      <main id="main" tabIndex={-1} className="outline-none">
        {supabaseConfigured ? (
          <Suspense fallback={<div className="flex justify-center py-24"><Spinner className="h-8 w-8 text-brand-500" /></div>}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/login" element={<Login />} />
            <Route path="/setup" element={guard(<Setup />)} />
            <Route path="/interview" element={guard(<Interview />)} />
            <Route path="/report/:id" element={guard(<Report />)} />
            <Route path="/history" element={guard(<History />)} />
            <Route path="/coach" element={guard(<Coach />)} />
            <Route path="/lab" element={guard(<Lab />)} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
          </Suspense>
        ) : (
          <SetupNeeded />
        )}
      </main>
      {supabaseConfigured && <FeedbackButton />}
    </div>
  );
}
