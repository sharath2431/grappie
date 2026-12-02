// Small feedback button (bottom right). Sends 1-5 stars + an optional message to /api/feedback.
import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { MessageSquareHeart, Star, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n';
import { apiFetch, friendlyError } from '../lib/api';
import { ErrorBox, Spinner, btn, inputClass } from './ui';

export default function FeedbackButton() {
  const { user } = useAuth();
  const { t, language } = useI18n();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(0);
  const [message, setMessage] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [error, setError] = useState('');
  const firstStar = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    firstStar.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  // Hidden for guests and during an interview (it would distract).
  if (!user || pathname === '/interview') return null;

  async function send() {
    setState('sending');
    setError('');
    try {
      // Only the page type is sent (e.g. "/report"), never IDs.
      await apiFetch('/api/feedback', { method: 'POST', body: { rating, message, page: '/' + (pathname.split('/')[1] ?? ''), language } });
      setState('sent');
      setTimeout(() => {
        setOpen(false);
        setState('idle');
        setRating(0);
        setMessage('');
      }, 1800);
    } catch (e) {
      setError(friendlyError(e, t));
      setState('idle');
    }
  }

  return (
    <div className="fixed bottom-4 right-4 z-40 print:hidden">
      {open ? (
        <div role="dialog" aria-labelledby="fb-title" className="w-80 rounded-2xl border border-slate-200 bg-white p-4 shadow-xl dark:border-slate-700 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <h2 id="fb-title" className="font-bold">{t('feedback.title')}</h2>
            <button onClick={() => setOpen(false)} aria-label={t('common.cancel')} className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800">
              <X className="h-4 w-4" />
            </button>
          </div>
          {state === 'sent' ? (
            <p role="status" className="py-6 text-center font-semibold text-green-700 dark:text-green-400">{t('feedback.thanks')}</p>
          ) : (
            <>
              <div className="mt-3 flex gap-1" role="radiogroup" aria-label={t('feedback.rating')}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    ref={n === 1 ? firstStar : undefined}
                    role="radio"
                    aria-checked={rating === n}
                    aria-label={t('feedback.stars', { n })}
                    onClick={() => setRating(n)}
                    className="rounded p-1"
                  >
                    <Star className={`h-7 w-7 ${n <= rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300 dark:text-slate-600'}`} />
                  </button>
                ))}
              </div>
              <label htmlFor="fb-msg" className="sr-only">{t('feedback.message')}</label>
              <textarea id="fb-msg" rows={3} maxLength={1000} value={message} onChange={(e) => setMessage(e.target.value)} placeholder={t('feedback.message')} className={`${inputClass} mt-3`} />
              {error && <div className="mt-2"><ErrorBox message={error} /></div>}
              <button onClick={send} disabled={rating === 0 || state === 'sending'} className={`${btn.primary} mt-3 w-full justify-center`}>
                {state === 'sending' && <Spinner />} {t('feedback.send')}
              </button>
              <p className="mt-2 text-xs text-slate-500">{t('feedback.note')}</p>
            </>
          )}
        </div>
      ) : (
        <button onClick={() => setOpen(true)} className={`${btn.secondary} shadow-lg`}>
          <MessageSquareHeart className="h-4 w-4" /> {t('feedback.button')}
        </button>
      )}
    </div>
  );
}
