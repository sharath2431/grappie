import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Card, ErrorBox, Spinner, btn, inputClass } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n';

export default function Login() {
  const { t } = useI18n();
  const { user, signIn, signUp } = useAuth();
  const navigate = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from ?? '/setup';
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  if (user) return <Navigate to={from} replace />;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (mode === 'login') {
        await signIn(email, password);
        navigate(from, { replace: true });
      } else {
        await signUp(email, password);
        setInfo(t('login.checkEmail'));
        setMode('login');
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-sm px-4 py-16">
      <Card>
        <h1 className="mb-1 font-display text-2xl font-extrabold">{mode === 'login' ? t('login.title') : t('login.signupTitle')}</h1>
        <p className="mb-5 text-xs text-slate-500">{t('login.sharedNote')}</p>
        <form onSubmit={submit} className="space-y-3">
          <label className="block text-sm font-medium">
            {t('login.email')}
            <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={`${inputClass} mt-1`} />
          </label>
          <label className="block text-sm font-medium">
            {t('login.password')}
            <input
              type="password"
              required
              minLength={6}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={`${inputClass} mt-1`}
            />
          </label>
          {error && <ErrorBox message={error} />}
          {info && <p className="rounded-xl bg-green-50 px-3 py-2 text-sm text-green-700 dark:bg-green-950/40 dark:text-green-300">{info}</p>}
          <button type="submit" disabled={busy} className={`${btn.primary} w-full`}>
            {busy && <Spinner className="h-4 w-4" />} {mode === 'login' ? t('login.submit') : t('login.signupSubmit')}
          </button>
        </form>
        <button onClick={() => setMode(mode === 'login' ? 'signup' : 'login')} className="mt-4 w-full text-center text-sm text-brand-600 hover:underline dark:text-brand-400">
          {mode === 'login' ? t('login.toSignup') : t('login.toLogin')}
        </button>
      </Card>
    </div>
  );
}
