import { useState } from 'react';
import { AvatarPicker, persistAvatar, type AvatarDraft } from '@/components/profile/AvatarPicker';
import { WorkspaceModePicker } from '@/components/profile/WorkspaceModePicker';
import { Button, Card } from '@/components/ui/Primitives';
import { useAccount } from '@/store/AccountContext';
import { useScheduler } from '@/store/SchedulerContext';

export function WorkspacePreferences() {
  const { activeStudent, useCase, setUseCase, updateStudentProfile, syncWorkspace } = useScheduler();
  const account = useAccount();
  const [avatarDraft, setAvatarDraft] = useState<AvatarDraft>();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const saveAvatar = async () => {
    if (avatarDraft === undefined || saving) return;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const avatar = await persistAvatar(avatarDraft, account);
      updateStudentProfile(activeStudent.id, { avatar });
      setAvatarDraft(undefined);
      if (syncWorkspace && !(await syncWorkspace())) {
        setError('Avatar updated on this device. Use Sync now to retry saving it to your account.');
      } else {
        setNotice('Profile avatar saved.');
      }
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not save this avatar.');
    } finally { setSaving(false); }
  };

  return <Card className="space-y-5 p-3 sm:p-5">
    <h2 className="font-bold">Workspace & profile</h2>
    <WorkspaceModePicker value={useCase} onChange={setUseCase} />
    {useCase !== 'study' && <label className="flex items-start gap-3 rounded-xl border border-border-subtle bg-bg-elevated p-3 text-sm">
      <input className="mt-1 accent-accent-primary" type="checkbox" checked={activeStudent.academicPdf ?? false}
        onChange={(event) => updateStudentProfile(activeStudent.id, { academicPdf: event.target.checked })} />
      <span><strong className="block">Enable academic PDF timetable sync</strong><span className="text-xs text-text-secondary">Use the study timetable parser in this workspace.</span></span>
    </label>}
    <div className="border-t border-border-subtle pt-4">
      <fieldset disabled={saving} className="min-w-0">
        <AvatarPicker value={avatarDraft === undefined ? activeStudent.avatar ?? null : avatarDraft} onChange={(next) => {
          setAvatarDraft(next); setNotice(''); setError('');
        }} initials={activeStudent.initials} background={activeStudent.avatarBg} />
        {avatarDraft !== undefined && <Button type="button" className="mt-3" onClick={() => void saveAvatar()}>{saving ? 'Saving avatar…' : 'Save avatar'}</Button>}
      </fieldset>
      {error && <p role="alert" className="mt-2 text-sm text-danger-text">{error}</p>}
      {notice && <p role="status" className="mt-2 text-sm text-success-text">{notice}</p>}
    </div>
  </Card>;
}
