import { useState, type FormEvent } from 'react';
import { Send } from 'lucide-react';
import { RequiredMark, Button, Input } from '@/components/ui/Primitives';
import { supabase } from '@/services/cloud';
import { plainText } from '@/utils/plainText';

export function FeedbackForm() {
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!supabase || sending) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const name = plainText(String(fields.get('name') ?? '')).slice(0, 100);
    const email = plainText(String(fields.get('email') ?? '')).toLowerCase().slice(0, 254);
    const message = plainText(String(fields.get('message') ?? '')).slice(0, 2000);
    setError('');
    setSent(false);
    if (!message) { setError('Enter a message before sending.'); return; }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setError('Enter a valid email address.'); return; }
    setSending(true);
    try {
      const { error: failure } = await supabase.rpc('scheduler_submit_feedback', {
        p_name: name,
        p_email: email,
        p_message: message,
      });
      if (failure?.code === 'PT429') {
        setError('Feedback submission limit reached. Please try again later.');
        return;
      }
      if (failure) throw failure;
      form.reset();
      setSent(true);
    } catch {
      setError('Your feedback could not be sent. Please try again.');
    } finally {
      setSending(false);
    }
  };

  return (
    <section id="feedback" className="lp-section lp-wrap" aria-labelledby="feedback-title">
      <div className="rounded-[1.75rem] border border-border-subtle bg-bg-card p-5 sm:p-8">
        <h2 id="feedback-title" className="text-3xl font-extrabold tracking-tight sm:text-4xl">Share feedback</h2>
        <p className="mt-2 text-sm text-text-secondary">Tell us what’s working, what got in your way, or what you’d like to see added. Your message and any contact details you add go to the Scheduler feedback team.</p>
        <form className="mt-5 max-w-2xl space-y-4" onSubmit={(event) => void submit(event)}>
          <fieldset disabled={!supabase || sending} className="min-w-0 space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-sm font-semibold">Name <span className="font-normal text-text-secondary">(optional)</span>
                <Input autoComplete="name" name="name" maxLength={100} className="mt-1" />
              </label>
              <label className="block text-sm font-semibold">Email <span className="font-normal text-text-secondary">(optional)</span>
                <Input autoComplete="email" name="email" type="email" maxLength={254} className="mt-1" />
              </label>
            </div>
            <label className="block text-sm font-semibold" htmlFor="feedback-message">Feedback<RequiredMark /></label>
            <textarea id="feedback-message" name="message" maxLength={2000} rows={4} required aria-describedby="feedback-privacy"
              className="!mt-1 block w-full resize-y rounded-xl border border-border-subtle bg-bg-elevated px-3.5 py-2 text-base text-text-primary focus-visible:outline-accent-primary" />
            <p id="feedback-privacy" className="text-sm text-text-secondary">Leave out passwords and private workspace details.</p>
            <Button type="submit"><Send size={16} />{sending ? 'Sending…' : 'Send feedback'}</Button>
          </fieldset>
          {!supabase && <p className="text-sm text-text-secondary">Feedback is unavailable in local mode.</p>}
          {error && <p role="alert" className="text-sm text-danger-text">{error}</p>}
          {sent && <p role="status" className="text-sm text-success-text">Thanks. Your feedback has been sent.</p>}
        </form>
      </div>
    </section>
  );
}
