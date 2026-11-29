import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Eye, EyeOff, Moon, Sun } from 'lucide-react';
import { plainText } from '@/utils/plainText';
import { supabase } from '@/services/cloud';
import { useTheme } from '@/store/ThemeContext';
import { Button, Card, Input } from '@/components/ui/Primitives';
import { SchedulerLogo } from '@/components/ui/SchedulerLogo';
import { HomeLink } from '@/components/ui/HomeLink';

export function AuthView({ initiallyCreating = false }: { initiallyCreating?: boolean }) {
  const { isDark, toggleTheme } = useTheme();
  const [create, setCreate] = useState(initiallyCreating);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(() => {
    const query = new URLSearchParams(window.location.search);
    const fragment = new URLSearchParams(window.location.hash.slice(1));
    return query.has('error') || fragment.has('error') ? 'The sign-in link could not be completed. Try signing in again.' : '';
  });
  const [message, setMessage] = useState('');
  const redirectTo = new URL('/', window.location.origin).href;
  const confirmation = useRef<PromiseLike<{ error: unknown }>>();
  useEffect(() => {
    if (!supabase) return;
    const url = new URL(window.location.href);
    const tokenHash = url.searchParams.get('token_hash');
    if (tokenHash && url.searchParams.get('type') === 'email' && !confirmation.current) {
      url.searchParams.delete('token_hash');
      url.searchParams.delete('type');
      window.history.replaceState(window.history.state, '', url);
      confirmation.current = supabase.auth.verifyOtp({ token_hash: tokenHash, type: 'email' });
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
    if (!supabase) return;
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = plainText(name);
    setMessage('');
    if (create && !cleanName) { setError('Enter your name.'); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) { setError('Enter a valid email address.'); return; }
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
          setPassword('');
          setVisible(false);
          setMessage('Check your inbox to verify your email. If you already registered, log in with your original sign-in method.');
        }
      } else {
        const { error: failure } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
        if (failure) throw failure;
      }
    } catch (failure) {
      const code = failure instanceof Error && 'code' in failure ? failure.code : undefined;
      const errors: Record<string, string> = {
        email_address_invalid: 'Enter a valid email address.',
        user_already_exists: 'An account already exists for this email. Log in with your original sign-in method.',
        email_exists: 'An account already exists for this email. Log in with your original sign-in method.',
        email_not_confirmed: 'Verify your email using the link in your inbox, then log in again.',
      };
      setError((typeof code === 'string' && errors[code]) || (failure instanceof Error ? failure.message : 'Sign-in failed. Try again.'));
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
    <main className="grid min-h-dvh place-items-center bg-bg-main p-5 text-text-primary">
      <Button className="absolute right-5 top-5" variant="outline" aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'} onClick={toggleTheme}>
        {isDark ? <Sun size={16} /> : <Moon size={16} />}
      </Button>
      <Card className="w-full max-w-md space-y-5 p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 text-sm font-bold">
            <SchedulerLogo size={26} /> Scheduler
          </div>
          <HomeLink />
        </div>
        <h1 className="text-2xl font-extrabold">{create ? 'Create account' : 'Log in'}</h1>
        <form noValidate className="space-y-3" onSubmit={(event) => void submit(event)}>
          {create && <label className="block text-sm font-semibold">Name<Input className="mt-1" autoComplete="name" required maxLength={100} value={name} onChange={(event) => setName(event.target.value)} /></label>}
          <label className="block text-sm font-semibold">Email<Input className="mt-1" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></label>
          <div>
            <label className="block text-sm font-semibold" htmlFor="auth-password">Password</label>
            <div className="relative mt-1">
              <Input id="auth-password" className="pr-12" type={visible ? 'text' : 'password'} autoComplete={create ? 'new-password' : 'current-password'}
                required minLength={create ? 8 : undefined} value={password} onChange={(event) => setPassword(event.target.value)} />
              <Button className="absolute inset-y-0 right-0" size="sm" variant="ghost" type="button" aria-label={visible ? 'Hide password' : 'Show password'} onClick={() => setVisible(!visible)}>
                {visible ? <EyeOff size={16} /> : <Eye size={16} />}
              </Button>
            </div>
          </div>
          {error && <p role="alert" className="rounded-lg bg-danger-bg p-2 text-sm text-danger-text">{error}</p>}
          {message && <p role="status" className="text-sm text-success-text">{message}</p>}
          <Button type="submit" className="w-full" disabled={pending}>{create ? 'Create account' : 'Log in'}</Button>
          <Button type="button" className="w-full !gap-3 !border-[#dadce0] !bg-white !text-[#1f1f1f] hover:!bg-[#f4f7ff]" variant="outline" disabled={pending} onClick={() => void google()}>
            <img src="/brand/google-g.svg" alt="" width={18} height={18} />Continue with Google
          </Button>
        </form>
        <button type="button" className="text-sm font-semibold text-text-secondary underline" disabled={pending} onClick={() => { setCreate(!create); setPassword(''); setVisible(false); setError(''); setMessage(''); }}>
          {create ? 'Already have an account? Log in' : 'New to Scheduler? Create an account'}
        </button>
      </Card>
    </main>
  );
}
