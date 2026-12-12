import { UserRound } from 'lucide-react';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { useState } from 'react';
import { AvatarPicker, persistAvatar, type AvatarDraft } from '@/components/profile/AvatarPicker';
import { WorkspaceModePicker } from '@/components/profile/WorkspaceModePicker';
import { Card } from '@/components/ui/Primitives';
import { useAccount } from '@/store/AccountContext';
import { useScheduler } from '@/store/SchedulerContext';

export function WorkspacePreferences() {
  const { activeStudent, useCase, setUseCase, updateStudentProfile, syncWorkspace } = useScheduler();
  const account = useAccount();
  const [avatarDraft, setAvatarDraft] = useState<AvatarDraft>();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const saveAvatar = async (next: AvatarDraft) => {
    if (saving) return;
    setAvatarDraft(next);
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const avatar = await persistAvatar(next, account);
      updateStudentProfile(activeStudent.id, { avatar });
      setAvatarDraft(undefined);
      if (syncWorkspace && !(await syncWorkspace())) {
        setError('Avatar updated on this device. Use Sync now to retry saving it to your account.');
      } else {
        setNotice('Profile avatar saved.');
      }
    } catch (failure) {
      setAvatarDraft(undefined);
      setError(failure instanceof Error ? failure.message : 'Could not save this avatar.');
    } finally { setSaving(false); }
  };

  return <Card id="workspace-profile" tabIndex={-1} className="space-y-5 p-4 sm:p-5">
    <SectionHeading title="Workspace & profile" icon={UserRound} />
    <WorkspaceModePicker value={useCase} onChange={setUseCase} />
    <div className="border-t border-border-subtle pt-4">
      <fieldset disabled={saving} className="min-w-0">
        <AvatarPicker value={avatarDraft === undefined ? activeStudent.avatar ?? null : avatarDraft} onChange={(next) => void saveAvatar(next)} initials={activeStudent.initials} background={activeStudent.avatarBg} />
        {saving && <p className="mt-2 text-sm text-text-secondary" role="status">Saving avatar…</p>}
      </fieldset>
      {error && <p role="alert" className="mt-2 text-sm text-danger-text">{error}</p>}
      {notice && <p role="status" className="mt-2 text-sm text-success-text">{notice}</p>}
    </div>
  </Card>;
}
