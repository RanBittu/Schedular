import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useAccount } from '@/store/AccountContext';
import { RequiredMark, Button, Input, Modal } from '@/components/ui/Primitives';

export function DeleteAccountButton() {
  const account = useAccount();
  const [open, setOpen] = useState(false);
  const [confirmation, setConfirmation] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  if (!account) return null;

  const close = () => {
    if (pending) return;
    setOpen(false);
    setConfirmation('');
    setError('');
  };

  return (
    <section id="account-deletion" tabIndex={-1} className="space-y-3 rounded-xl border border-danger-text/30 bg-danger-bg/40 p-4">
      <h3 className="font-bold text-danger-text">Danger zone</h3>
      <p className="text-sm text-text-secondary">Permanently delete your account and all associated data.</p>
      <Button type="button" variant="danger" onClick={() => setOpen(true)}><Trash2 size={16} />Delete Account</Button>
      <Modal open={open} onClose={close} closeDisabled={pending} title="Delete your account?">
        <form className="space-y-4" onSubmit={async (event) => {
          event.preventDefault();
          if (pending || confirmation !== 'DELETE') return;
          setPending(true);
          setError('');
          try {
            await account.deleteAccount();
          } catch (failure) {
            setError(failure instanceof Error ? failure.message : 'Could not delete your account. Try again.');
            setPending(false);
          }
        }}>
          <p className="text-sm text-text-secondary">
            This permanently erases your profiles, planners, schedule entries, attendance records, to-do items,
            test scores, focus history, and profile photos. It also clears this browser’s local Scheduler.ai data.
            This action cannot be undone.
          </p>
          <label className="block text-sm font-semibold">
            Type DELETE to confirm<RequiredMark />
            <Input className="mt-1" required value={confirmation} onChange={(event) => setConfirmation(event.target.value)}
              autoComplete="off" spellCheck={false} disabled={pending} />
          </label>
          {error && <p role="alert" className="break-words text-sm text-danger-text">{error}</p>}
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" disabled={pending} onClick={close}>Cancel</Button>
            <Button type="submit" variant="danger" disabled={pending || confirmation !== 'DELETE'}>
              {pending ? 'Deleting account…' : 'Delete Account'}
            </Button>
          </div>
        </form>
      </Modal>
    </section>
  );
}
