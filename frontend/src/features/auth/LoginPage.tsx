import { useQueryClient } from '@tanstack/react-query';
import { motion } from 'motion/react';
import { useEffect, useState, type SubmitEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router';
import { meQueryKey, requestPasswordReset, resetPassword, useLogin, useMe } from '@/api/auth';
import { ApiError } from '@/api/client';
import { Button, EASE, Hairline, Input, ThemeToggle, Wordmark } from '@/design';
import { safeNext } from '@/lib/safeNext';

const titles = {
  login: 'The Desk',
  forgot: 'Forgot password?',
  sent: 'Check your email',
  reset: 'New password',
} as const;
type Step = keyof typeof titles;

function describeError(error: unknown, step: Step): string {
  if (error instanceof ApiError) {
    if (error.status === 429) {
      const minutes = Math.ceil((error.problem.retryAfterSeconds ?? 60) / 60);
      return `Too many attempts. Try again in ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}.`;
    }
    if (error.status === 503 && step === 'forgot')
      return 'Email recovery is unavailable. Please try again later.';
    if (error.status === 400) {
      if (step === 'reset') return 'This link is invalid or expired. Request a new one.';
      return step === 'forgot'
        ? 'Enter a valid email address.'
        : 'Enter a valid email and your password.';
    }
    if (error.status >= 500) return 'The server could not complete your request. Please try again.';
    if (error.fromApi) return error.message;
  }
  return 'Could not reach the server. Check your connection and try again.';
}

export function LoginPage() {
  const me = useMe();
  const login = useLogin();
  const client = useQueryClient();
  const navigate = useNavigate();
  const { hash, pathname, search } = useLocation();
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [token, setToken] = useState(() => new URLSearchParams(hash.slice(1)).get('reset'));
  const [step, setStep] = useState<Step>(token === null ? 'login' : 'reset');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [changed, setChanged] = useState(false);
  const pending = busy || login.isPending;

  // The fragment stays out of the HTTP request. Remove it from the address bar on load.
  useEffect(() => {
    if (hash && token !== null) void navigate({ pathname, search, hash: '' }, { replace: true });
  }, [hash, navigate, pathname, search, token]);

  if (me.data?.authenticated && step === 'login') return <Navigate to={next} replace />;

  const show = (view: Step) => {
    setError('');
    setChanged(false);
    setPassword('');
    setConfirmation('');
    setToken(null);
    login.reset();
    setStep(view);
  };

  const onSubmit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;
    setError('');
    setChanged(false);
    if (step === 'login') {
      login.mutate({ email: email.trim(), password });
      return;
    }
    setBusy(true);
    try {
      if (step === 'forgot') {
        await requestPasswordReset(email.trim());
        show('sent');
      } else if (step === 'reset' && token !== null) {
        if (password.trim().length === 0 || password.length < 12) {
          setError('Use at least 12 characters.');
          return;
        }
        if (new TextEncoder().encode(password).length > 72) {
          setError('Choose a shorter password. The limit is 72 UTF-8 bytes.');
          return;
        }
        if (password !== confirmation) {
          setError('The passwords do not match.');
          return;
        }
        await resetPassword(token, password);
        await client.cancelQueries({ queryKey: meQueryKey });
        client.setQueryData(meQueryKey, { authenticated: false });
        show('login');
        setChanged(true);
      }
    } catch (e) {
      setError(describeError(e, step));
    } finally {
      setBusy(false);
    }
  };

  return (
    <main
      id="main"
      className="grid min-h-dvh grid-rows-[auto_1fr] px-(--frame) pt-[max(var(--frame),env(safe-area-inset-top))] pb-[max(var(--frame),env(safe-area-inset-bottom))]"
    >
      <header className="flex items-center justify-between">
        <Link to="/" aria-label="Home">
          <Wordmark size="sm" layout="inline" className="reading-logo" />
        </Link>
        <ThemeToggle />
      </header>

      <section className="flex items-center justify-center py-10 sm:py-16">
        <motion.div
          className="w-full max-w-md min-w-0"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, ease: EASE }}
        >
          <p className="meta">Private</p>
          <h1
            aria-live="polite"
            className="mt-4 text-[min(12vw,4rem)] leading-[1.04] wrap-anywhere"
          >
            {titles[step]}
          </h1>
          <Hairline tone="accent" draw="mount" delay={0.3} className="mt-6 w-12" />

          <form
            key={step}
            className="mt-8 flex flex-col gap-7 sm:mt-10"
            onSubmit={(e) => void onSubmit(e)}
          >
            {changed && <p role="status">Password updated. Sign in with your new password.</p>}
            {step === 'forgot' && (
              <p className="text-muted">
                Enter your sign-in email to request a password reset link.
              </p>
            )}
            {step === 'sent' && (
              <p role="status" className="wrap-anywhere text-muted">
                If {email.trim()} is the email for this Desk, a reset link will arrive shortly. It
                expires in 15 minutes. Check your spam folder too.
              </p>
            )}
            {(step === 'login' || step === 'forgot') && (
              <Input
                label="Email"
                type="email"
                name="email"
                autoComplete="username"
                inputMode="email"
                autoCapitalize="none"
                maxLength={320}
                required
                disabled={pending}
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                }}
              />
            )}
            {step === 'login' && (
              <div>
                <Input
                  label="Password"
                  type="password"
                  name="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                  }}
                  error={login.isError ? describeError(login.error, step) : null}
                />
                <button
                  type="button"
                  disabled={pending}
                  className="mt-1 min-h-11 text-ui text-muted transition-colors hover:text-accent"
                  onClick={() => {
                    show('forgot');
                  }}
                >
                  Forgot password?
                </button>
              </div>
            )}
            {step === 'reset' && (
              <>
                <Input
                  label="New password"
                  type="password"
                  name="newPassword"
                  autoComplete="new-password"
                  minLength={12}
                  required
                  hint="Use at least 12 characters."
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                  }}
                />
                <Input
                  label="Confirm password"
                  type="password"
                  name="confirmPassword"
                  autoComplete="new-password"
                  minLength={12}
                  required
                  value={confirmation}
                  onChange={(e) => {
                    setConfirmation(e.target.value);
                  }}
                />
                <p className="text-ui text-muted">
                  Updating your password signs you out on all devices.
                </p>
              </>
            )}
            {error && (
              <p role="alert" className="text-ui text-accent">
                {error}
              </p>
            )}
            <div className="flex flex-wrap items-center justify-between gap-3">
              {step === 'login' ? (
                <Link to="/" className="meta transition-colors duration-500 hover:text-ink">
                  Back to Words
                </Link>
              ) : (
                <button
                  type="button"
                  className="min-h-11 meta hover:text-ink"
                  disabled={busy}
                  onClick={() => {
                    show('login');
                  }}
                >
                  Back to sign in
                </button>
              )}
              {step === 'sent' ? (
                <Button
                  variant="text"
                  onClick={() => {
                    show('forgot');
                  }}
                >
                  Request again
                </Button>
              ) : (
                <Button
                  type="submit"
                  busy={pending}
                  busyLabel={
                    step === 'login' ? 'Opening' : step === 'forgot' ? 'Sending' : 'Updating'
                  }
                >
                  {step === 'login' ? 'Enter' : step === 'forgot' ? 'Send link' : 'Update password'}
                </Button>
              )}
            </div>
            {step === 'reset' && (
              <button
                type="button"
                disabled={busy}
                className="min-h-11 self-start text-ui text-muted hover:text-accent"
                onClick={() => {
                  show('forgot');
                }}
              >
                Request a new link
              </button>
            )}
          </form>
        </motion.div>
      </section>
    </main>
  );
}
