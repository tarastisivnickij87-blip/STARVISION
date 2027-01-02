import { FormEvent, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Loader2, Mail, X } from 'lucide-react';
import {
  resetPasswordByEmail,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
} from '../../lib/firebase';
import { NotificationKind } from '../../shared/types';

type AuthMode = 'login' | 'register' | 'reset';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  notify: (kind: NotificationKind, title: string, message: string) => void;
}

export function AuthModal({ open, onClose, notify }: AuthModalProps) {
  const [mode, setMode] = useState<AuthMode>('register');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [errorText, setErrorText] = useState('');

  useEffect(() => {
    if (!open) return;
    setErrorText('');
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleGoogle = async () => {
    setErrorText('');
    setGoogleBusy(true);
    try {
      await signInWithGoogle();
      notify('success', 'Вхід виконано', 'Ваш Google-акаунт успішно підключено.');
      onClose();
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Не вдалося увійти через Google.');
    } finally {
      setGoogleBusy(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorText('');

    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setErrorText('Введіть коректну адресу електронної пошти.');
      return;
    }

    setBusy(true);
    try {
      if (mode === 'reset') {
        await resetPasswordByEmail(cleanEmail);
        notify(
          'success',
          'Лист надіслано',
          'Перевірте пошту (і папку «Спам») для відновлення пароля.'
        );
        setMode('login');
        return;
      }

      if (password.length < 6) {
        setErrorText('Пароль має містити щонайменше 6 символів.');
        return;
      }

      if (mode === 'register') {
        if (!name.trim()) {
          setErrorText('Вкажіть ваше ім’я або нікнейм.');
          return;
        }
        await signUpWithEmail(cleanEmail, password, name);
        notify(
          'success',
          'Акаунт створено!',
          'Ми надіслали лист на вашу пошту — перейдіть за посиланням для підтвердження.'
        );
        onClose();
        return;
      }

      const signedIn = await signInWithEmail(cleanEmail, password);
      if (signedIn.emailVerified) {
        notify('success', 'Вхід виконано', 'З поверненням до STARVISION!');
      } else {
        notify(
          'info',
          'Підтвердіть пошту',
          'Перейдіть за посиланням у листі, щоб активувати голосування і профіль.'
        );
      }
      onClose();
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Помилка авторизації. Спробуйте ще раз.');
    } finally {
      setBusy(false);
    }
  };

  const content = (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Вхід і реєстрація"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="min-card w-full max-w-md p-5 sm:p-6 space-y-4 max-h-[92dvh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-extrabold text-[var(--ink)]">
              {mode === 'register'
                ? 'Реєстрація учасника'
                : mode === 'login'
                  ? 'Вхід в акаунт'
                  : 'Відновлення пароля'}
            </h2>
            <p className="text-xs text-[var(--ink-muted)] mt-0.5">
              Через Email і пароль працює навіть у Telegram та на iPhone без спливаючих вікон.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer shrink-0"
            aria-label="Закрити"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Google Sign-In button */}
        <button
          type="button"
          disabled={busy || googleBusy}
          onClick={handleGoogle}
          className="min-btn-secondary w-full flex items-center justify-center gap-2.5 py-2.5 px-4 text-sm font-bold cursor-pointer disabled:opacity-60"
        >
          {googleBusy ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <span className="w-4 h-4 rounded-full bg-white text-[#111] text-[11px] font-black flex items-center justify-center">
              G
            </span>
          )}
          <span>Увійти через Google</span>
        </button>

        <div className="flex items-center gap-3 text-[11px] font-semibold text-[var(--ink-muted)]">
          <div className="h-px flex-1 bg-[var(--border)]" />
          <span>або</span>
          <div className="h-px flex-1 bg-[var(--border)]" />
        </div>

        {/* Mode switch */}
        {mode !== 'reset' && (
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[var(--surface-muted)] border border-[var(--border)]">
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setErrorText('');
              }}
              className={`py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                mode === 'register'
                  ? 'bg-[var(--accent)] text-white'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink)]'
              }`}
            >
              Реєстрація
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setErrorText('');
              }}
              className={`py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                mode === 'login'
                  ? 'bg-[var(--accent)] text-white'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink)]'
              }`}
            >
              Вхід
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          {mode === 'register' && (
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[var(--ink-secondary)]">
                Ім’я або нікнейм
              </span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Наприклад, Тарас"
                autoComplete="name"
                maxLength={60}
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3.5 py-2.5 text-sm text-[var(--ink)] outline-none focus:border-[var(--accent)]"
                required
              />
            </label>
          )}

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[var(--ink-secondary)]">
              Електронна пошта (Email)
            </span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              autoComplete="email"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3.5 py-2.5 text-sm text-[var(--ink)] outline-none focus:border-[var(--accent)]"
              required
            />
          </label>

          {mode !== 'reset' && (
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[var(--ink-secondary)]">Пароль</span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Мінімум 6 символів"
                autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                minLength={6}
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3.5 py-2.5 text-sm text-[var(--ink)] outline-none focus:border-[var(--accent)]"
                required
              />
            </label>
          )}

          {errorText && (
            <div className="rounded-xl border border-[var(--danger)]/40 bg-[var(--danger)]/10 px-3 py-2 text-xs text-[var(--ink)] leading-snug">
              {errorText}
            </div>
          )}

          <button
            type="submit"
            disabled={busy || googleBusy}
            className="min-btn-primary w-full flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-bold cursor-pointer disabled:opacity-60"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />}
            <span>
              {mode === 'register'
                ? 'Створити акаунт'
                : mode === 'login'
                  ? 'Увійти'
                  : 'Надіслати посилання для скидання'}
            </span>
          </button>
        </form>

        <div className="flex items-center justify-between text-xs text-[var(--ink-muted)] pt-0.5">
          {mode === 'login' ? (
            <button
              type="button"
              onClick={() => {
                setMode('reset');
                setErrorText('');
              }}
              className="hover:text-[var(--ink)] underline cursor-pointer"
            >
              Забули пароль?
            </button>
          ) : mode === 'reset' ? (
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setErrorText('');
              }}
              className="hover:text-[var(--ink)] underline cursor-pointer"
            >
              Повернутися до входу
            </button>
          ) : (
            <span>Після реєстрації підтвердіть лист на пошті.</span>
          )}
        </div>
      </div>
    </div>
  );

  return createPortal(content, document.body);
}
