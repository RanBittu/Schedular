import { FilterDropdown } from '@/components/ui/FilterDropdown';
import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, RefreshCw } from 'lucide-react';
import { SignOutButton } from '@/components/auth/SignOutButton';
import { Badge, Button, Card, Input, Select } from '@/components/ui/Primitives';
import { HomeLink } from '@/components/ui/HomeLink';
import { SchedulerLogo } from '@/components/ui/SchedulerLogo';
import { supabase } from '@/services/cloud';
import { useAccount } from '@/store/AccountContext';

type Feedback = {
  id: number;
  created_at: string;
  name: string | null;
  email: string | null;
  message: string;
  implemented_at: string | null;
};

const pageSize = 25;
const dateLabel = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export function OwnerFeedback() {
  const account = useAccount();
  return (
    <main className="min-h-dvh bg-bg-main px-3 py-5 text-text-primary sm:p-8">
      <div className="mx-auto max-w-4xl space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-2">
          <a href="/" className="inline-flex items-center gap-2 font-bold"><SchedulerLogo size={32} />Schedular</a>
          <div className="flex flex-wrap gap-2"><HomeLink /><SignOutButton /></div>
        </header>
        {account ? <FeedbackInbox key={account.session.user.id} client={account.client} /> : <OwnerSignIn />}
      </div>
    </main>
  );
}

function OwnerSignIn() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  const signIn = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!supabase || pending) return;
    const fields = new FormData(event.currentTarget);
    setPending(true);
    setError('');
    try {
      const { error: failure } = await supabase.auth.signInWithPassword({
        email: String(fields.get('email') ?? '').trim(), password: String(fields.get('password') ?? ''),
      });
      if (failure) setError(failure.message);
    } catch {
      setError('Could not connect to sign-in. Try again.');
    } finally {
      setPending(false);
    }
  };

  return (
    <Card className="mx-auto max-w-md space-y-4 p-5 sm:p-7">
      <div>
        <h1 className="text-2xl font-extrabold">Owner sign-in</h1>
        <p className="mt-1 text-sm text-text-secondary">Sign in with an authorized Schedular account to review feedback.</p>
      </div>
      <form className="space-y-3" onSubmit={(event) => void signIn(event)}>
        <fieldset disabled={!supabase || pending} className="space-y-3">
          <label className="block text-sm font-semibold">Email
            <Input type="email" name="email" autoComplete="username" required className="mt-1" />
          </label>
          <label className="block text-sm font-semibold">Password
            <Input type="password" name="password" autoComplete="current-password" required className="mt-1" />
          </label>
          <Button type="submit">{pending ? 'Signing in…' : 'Sign in'}</Button>
        </fieldset>
        {error && <p role="alert" className="text-sm text-danger-text">{error}</p>}
        {!supabase && <p className="text-sm text-text-secondary">Owner sign-in requires a Supabase connection.</p>}
      </form>
    </Card>
  );
}

function FeedbackInbox({ client }: { client: NonNullable<typeof supabase> }) {
  const [verified, setVerified] = useState<boolean>();
  const [attempt, setAttempt] = useState(0);
  const [accessError, setAccessError] = useState('');

  useEffect(() => {
    const request = new AbortController();
    const check = async () => {
      try {
        const { data, error } = await client.rpc('scheduler_is_feedback_owner').abortSignal(request.signal);
        if (error) throw error;
        if (!request.signal.aborted) setVerified(data === true);
      } catch {
        if (!request.signal.aborted) setAccessError('Could not verify owner access. Check your connection and try again.');
      }
    };
    void check();
    return () => request.abort();
  }, [attempt, client]);

  if (verified === undefined && !accessError) return <div className="grid min-h-32 place-items-center">
    <span role="status" aria-label="Verifying owner access"
      className="size-8 animate-spin rounded-full border-[3px] border-accent-secondary/50 border-t-accent-primary motion-reduce:animate-none" />
  </div>;
  if (!verified) return <Card className="space-y-3 p-5">
    <h1 className="text-2xl font-extrabold">Feedback inbox</h1>
    {accessError ? <>
      <p role="alert" className="text-sm text-danger-text">{accessError}</p>
      <Button variant="outline" onClick={() => { setAccessError(''); setAttempt(attempt + 1); }}>Retry</Button>
    </> : <p role="alert" className="text-sm text-text-secondary">This account doesn’t have owner access. Sign out to use an authorized account.</p>}
  </Card>;

  return <FeedbackList client={client} />;
}

function FeedbackList({ client }: { client: NonNullable<typeof supabase> }) {
  const [items, setItems] = useState<Feedback[]>([]);
  const [filter, setFilter] = useState('all');
  const [request, setRequest] = useState<{ cursor?: number }>({});
  const [more, setMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<number>();
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      try {
        let query = client.from('scheduler_feedback').select('id, created_at, name, email, message, implemented_at')
          .order('id', { ascending: false }).limit(pageSize + 1);
        if (filter === 'open') query = query.is('implemented_at', null);
        if (filter === 'implemented') query = query.not('implemented_at', 'is', null);
        if (request.cursor !== undefined) query = query.lt('id', request.cursor);
        const { data, error: failure } = await query.abortSignal(controller.signal);
        if (failure) throw failure;
        if (controller.signal.aborted) return;
        setMore(data.length > pageSize);
        const page = data.slice(0, pageSize);
        setItems((previous) => request.cursor === undefined ? page : [...previous, ...page]);
      } catch {
        if (!controller.signal.aborted) setError('Could not load feedback. Try refreshing the inbox.');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    void load();
    return () => controller.abort();
  }, [client, filter, request]);

  const loadPage = (cursor?: number) => {
    setLoading(true);
    setError('');
    setRequest({ cursor });
    if (cursor === undefined) { setItems([]); setMore(false); }
  };

  const filterOptions = [
    { value: 'all', label: 'All feedback' }, { value: 'open', label: 'Open' }, { value: 'implemented', label: 'Implemented' },
  ];
  const changeFilter = (value: string) => {
    setFilter(value);
    loadPage();
  };

  const changeStatus = async (item: Feedback) => {
    setSaving(item.id);
    setError('');
    try {
      const { data, error: failure } = await client.rpc('scheduler_set_feedback_implemented', {
        p_id: item.id, p_implemented: !item.implemented_at,
      });
      if (failure) throw failure;
      setItems((previous) => filter === 'all'
        ? previous.map((row) => row.id === item.id ? { ...row, implemented_at: data } : row)
        : previous.filter((row) => row.id !== item.id));
      if (filter !== 'all' && items.length === 1 && more) loadPage();
    } catch {
      setError('Could not update feedback status. Try again.');
    } finally {
      setSaving(undefined);
    }
  };

  return (
    <section aria-labelledby="inbox-heading" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 id="inbox-heading" className="text-3xl font-extrabold">Feedback inbox</h1>
        <div className="flex w-full flex-wrap gap-2 md:w-auto">
          <FilterDropdown className="flex-1 md:hidden" label="Status" value={filter} options={filterOptions}
            disabled={saving !== undefined} onChange={changeFilter} />
          <Select aria-label="Feedback status" className="hidden w-auto md:block" value={filter} disabled={saving !== undefined}
            onChange={(event) => changeFilter(event.target.value)}>
            {filterOptions.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
          </Select>
          <Button variant="outline" disabled={loading || saving !== undefined} onClick={() => loadPage()}><RefreshCw size={16} />Refresh</Button>
        </div>
      </div>
      {error && <p role="alert" className="text-sm text-danger-text">{error}</p>}
      {items.map((item) => (
        <Card key={item.id} className="min-w-0 space-y-3 p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <h2 className="break-words font-bold">{item.name || 'Anonymous'}</h2>
              <p className="break-words text-xs text-text-secondary">{dateLabel.format(new Date(item.created_at))}{item.email && ` · ${item.email}`}</p>
            </div>
            <Badge tone={item.implemented_at ? 'sage' : 'neutral'}>{item.implemented_at ? 'Implemented' : 'Open'}</Badge>
          </div>
          <p className="whitespace-pre-wrap break-words text-sm">{item.message}</p>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="outline" disabled={saving !== undefined || loading} onClick={() => void changeStatus(item)}>
              <CheckCircle2 size={16} />{saving === item.id ? 'Saving…' : item.implemented_at ? 'Reopen' : 'Mark implemented'}
            </Button>
            {item.implemented_at && <span className="text-xs text-text-secondary">{dateLabel.format(new Date(item.implemented_at))}</span>}
          </div>
        </Card>
      ))}
      {loading && <p role="status" className="text-sm text-text-secondary">Loading feedback…</p>}
      {!loading && !items.length && !error && <Card className="p-5 text-sm text-text-secondary">No feedback in this view.</Card>}
      {more && items.length > 0 && <Button variant="outline" disabled={loading || saving !== undefined}
        onClick={() => loadPage(items[items.length - 1].id)}>Load more</Button>}
    </section>
  );
}
