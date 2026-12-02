import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';
import { Spinner } from './components/ui';
import { supabaseConfigured } from './lib/supabase';
import Home from './pages/Home';
import Login from './pages/Login';
// Heavy pages are loaded only when needed (code splitting): faster first page load.
const Setup = lazy(() => import('./pages/Setup'));
const Interview = lazy(() => import('./pages/Interview'));
const Report = lazy(() => import('./pages/Report'));
const History = lazy(() => import('./pages/History'));
import Privacy from './pages/Privacy';
import NotFound from './pages/NotFound';
import SetupNeeded from './pages/SetupNeeded';

const guard = (el: JSX.Element) => <ProtectedRoute>{el}</ProtectedRoute>;

export default function App() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Navbar />
      <main>
        {supabaseConfigured ? (
          <Suspense fallback={<div className="flex justify-center py-24"><Spinner className="h-8 w-8 text-brand-500" /></div>}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/login" element={<Login />} />
            <Route path="/setup" element={guard(<Setup />)} />
            <Route path="/interview" element={guard(<Interview />)} />
            <Route path="/report/:id" element={guard(<Report />)} />
            <Route path="/history" element={guard(<History />)} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
          </Suspense>
        ) : (
          <SetupNeeded />
        )}
      </main>
    </div>
  );
}
