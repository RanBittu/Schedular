import { SecretField } from '@/components/ui/SecretField';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Moon, Sun } from 'lucide-react';
import { plainText } from '@/utils/plainText';
import { supabase } from '@/services/cloud';
import { useTheme } from '@/store/ThemeContext';
import { RequiredMark, Button, Card, Input } from '@/components/ui/Primitives';
import { SchedulerLogo } from '@/components/ui/SchedulerLogo';
import { HomeLink } from '@/components/ui/HomeLink';

const authErrors: Record<string, string> = {
  email_address_invalid: 'Enter a valid email address.',
  invalid_credentials: 'That email or password did not match. Check your details or use your original sign-in method.',
  user_already_exists: 'An account already exists for this email. Log in with your original sign-in method.',
  email_exists: 'An account already exists for this email. Log in with your original sign-in method.',
  email_not_confirmed: 'Verify your email using the link in your inbox, then log in again.',
  over_email_send_rate_limit: 'Too many verification emails were requested. Wait a few minutes and try again.',
  over_request_rate_limit: 'Too many attempts. Wait a few minutes and try again.',
  email_address_not_authorized: 'Email verification is unavailable for this address. Contact Scheduler.ai support.',
  email_provider_disabled: 'Email sign-in is currently unavailable. Contact Scheduler.ai support.',
  signup_disabled: 'Email registration is currently unavailable.',
};

function authErrorCode(failure: unknown) {
  return failure && typeof failure === 'object' && 'code' in failure && typeof failure.code === 'string' ? failure.code : '';
}

function authErrorMessage(failure: unknown, confirmation = false) {
  const code = authErrorCode(failure);
  if (authErrors[code]) return authErrors[code];
  if (failure instanceof Error) {
    if (code === 'weak_password') return failure.message;
    if (confirmation && 'status' in failure && failure.status === 500) {
      return 'Scheduler.ai could not send a verification email. Try again later or contact support.';
    }
    if (failure.name === 'AuthRetryableFetchError' || failure instanceof TypeError) {
      return 'Could not connect to Scheduler.ai. Check your internet connection and try again.';
    }
    if (/sending.*email|smtp/i.test(failure.message)) return 'Scheduler.ai could not send a verification email. Try again later or contact support.';
  }
  return 'Sign-in could not be completed. Try again or contact Scheduler.ai support.';
}

export function AuthView({ initiallyCreating = false, signInExtra }: { initiallyCreating?: boolean; signInExtra?: ReactNode }) {
  const { isDark, toggleTheme } = useTheme();
  const [create, setCreate] = useState(initiallyCreating);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pending, setPending] = useState(false);
  const [resendEmail, setResendEmail] = useState('');
  const [error, setError] = useState(() => {
    const query = new URLSearchParams(window.location.search);
    const fragment = new URLSearchParams(window.location.hash.slice(1));
    if (query.has('code') || query.has('error') || query.has('error_code') || fragment.has('error') || fragment.has('error_code') || fragment.has('access_token')) {
      return 'This sign-in link could not start a session. Try logging in, or open a new verification link in the browser where you signed up.';
    }
    return '';
  });
  const [message, setMessage] = useState('');
  const redirectTo = new URL('/', window.location.origin).href;
  const confirmation = useRef<PromiseLike<{ error: unknown }>>();
  useEffect(() => {
    if (!supabase) return;
    const url = new URL(window.location.href);
    const tokenHash = url.searchParams.get('token_hash');
    const type = url.searchParams.get('type');
    if (tokenHash && (type === 'email' || type === 'signup') && !confirmation.current) {
      url.searchParams.delete('token_hash');
      url.searchParams.delete('type');
      window.history.replaceState(window.history.state, '', url);
      confirmation.current = supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    }
    if (!confirmation.current) return;
    let active = true;
    setPending(true);
    void Promise.resolve(confirmation.current).then(({ error: failure }) => {
      if (failure) throw failure;
    }).catch(() => {
      if (active) setError('This verification link expired or has already been used. Try logging in or signing up again.');
    }).finally(() => {
      if (active) setPending(false);
    });
    return () => { active = false; };
  }, []);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!supabase || pending) return;
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = plainText(name);
    setMessage('');
    setResendEmail('');
    if (create && !cleanName) { setError('Enter your name.'); return; }
    if (cleanEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) { setError('Enter a valid email address.'); return; }
    if (!password || (create && password.length < 8)) {
      setError(create ? 'Use a password with at least eight characters.' : 'Enter your password.');
      return;
    }
    setPending(true);
    setError('');
    setMessage('');
    try {
      if (create) {
        const { data, error: failure } = await supabase.auth.signUp({
          email: cleanEmail, password,
          options: { emailRedirectTo: redirectTo, data: { full_name: cleanName } },
        });
        if (failure) throw failure;
        if (!data.session) {
          setResendEmail(cleanEmail);
          setPassword('');
          setMessage('Check your inbox to verify your email. If you already registered, log in with your original sign-in method.');
        }
      } else {
        const { error: failure } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
        if (failure) throw failure;
      }
    } catch (failure) {
      if (authErrorCode(failure) === 'email_not_confirmed') setResendEmail(cleanEmail);
      setError(authErrorMessage(failure, create));
    } finally {
      setPending(false);
    }
  };

  const resend = async () => {
    if (!supabase || !resendEmail || pending) return;
    setPending(true);
    setError('');
    setMessage('');
    try {
      const { error: failure } = await supabase.auth.resend({
        type: 'signup', email: resendEmail, options: { emailRedirectTo: redirectTo },
      });
      if (failure) throw failure;
      setResendEmail('');
      setMessage('If this account still needs verification, check your inbox for a new link.');
    } catch (failure) {
      setError(authErrorMessage(failure, true));
    } finally {
      setPending(false);
    }
  };

  const google = async () => {
    if (!supabase) return;
    setPending(true);
    setError('');
    try {
      const { error: failure } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo } });
      if (failure) throw failure;
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Google sign-in failed.');
      setPending(false);
    }
  };

  return (
    <main className="mobile-app grid min-h-dvh place-items-center bg-bg-main p-5 text-text-primary">
      <Button className="absolute right-5 top-5" variant="outline" aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'} onClick={toggleTheme}>
        {isDark ? <Sun size={16} /> : <Moon size={16} />}
      </Button>
      <Card className="w-full max-w-md space-y-5 p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 text-sm font-bold">
            <SchedulerLogo size={26} /> Scheduler.ai
          </div>
          <HomeLink />
        </div>
        <h1 className="text-2xl font-extrabold">{create ? 'Create account' : 'Log in'}</h1>
        {supabase ? <>
          <form noValidate className="space-y-3" onSubmit={(event) => void submit(event)}>
            {create && <label className="block text-sm font-semibold">Name<RequiredMark /><Input className="mt-1" autoComplete="name" required maxLength={100} value={name} onChange={(event) => setName(event.target.value)} /></label>}
            <label className="block text-sm font-semibold">Email<RequiredMark /><Input className="mt-1" type="email" autoComplete="email" maxLength={254} required value={email} onChange={(event) => setEmail(event.target.value)} /></label>
            <SecretField key={String(create)} id="auth-password" label="Password" name="password"
              autoComplete={create ? 'new-password' : 'current-password'} required minLength={create ? 8 : undefined}
              value={password} onChange={(event) => setPassword(event.target.value)} />
            {error && <p role="alert" className="rounded-lg bg-danger-bg p-2 text-sm text-danger-text">{error}</p>}
            {message && <p role="status" className="text-sm text-success-text">{message}</p>}
            {resendEmail && <Button type="button" variant="outline" disabled={pending} onClick={() => void resend()}>Resend verification email</Button>}
            <Button type="submit" className="w-full" disabled={pending}>{create ? 'Create account' : 'Log in'}</Button>
            <Button type="button" className="w-full !gap-3 !border-[#dadce0] !bg-white !text-[#1f1f1f] hover:!bg-[#f4f7ff]" variant="outline" disabled={pending} onClick={() => void google()}>
              <img src="/brand/google-g.svg" alt="" width={18} height={18} />Continue with Google
            </Button>
          </form>
          <button type="button" className="text-sm font-semibold text-text-secondary underline" disabled={pending} onClick={() => { setCreate(!create); setPassword(''); setError(''); setMessage(''); setResendEmail(''); }}>
            {create ? 'Already have an account? Log in' : 'New to Scheduler.ai? Create an account'}
          </button>
        </> : <a className="block text-sm font-semibold underline" href="/app?local=1">Open local workspace</a>}
        {signInExtra}
      </Card>
    </main>
  );
}
