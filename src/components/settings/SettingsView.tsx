import { useEffect, useState } from 'react';
import { Cloud } from 'lucide-react';
import { useScheduler } from '@/store/SchedulerContext';
import { SignOutButton } from '@/components/auth/SignOutButton';
import { useAccount } from '@/store/AccountContext';
import { Button, Card, Input } from '@/components/ui/Primitives';
import { StudentProfileModal } from '@/components/profile/StudentProfileModal';
import { DeleteAccountButton } from './DeleteAccountButton';
import { GeminiKeyEditor } from './GeminiKeyEditor';
import { PlannerModePicker } from '@/components/planner/PlannerModePicker';
import { SubjectManager } from './SubjectManager';
import { WorkspacePreferences } from './WorkspacePreferences';
import { DurationFields } from '@/components/focus/DurationFields';
import { focusDuration, focusRingtoneDuration, maxFocusRingtoneSeconds } from '@/services/focusTime';
import type { PlannerMode } from '@/types/scheduler';

export function SettingsView({ onOpenPdfImport }: { onOpenPdfImport: () => void }) {
  const {
    activeStudent, db, updateStudentProfile, plannerModes, setPlannerModes, useCase, pdfEnabled,
    updateSettings, resetAllData, cloudStatus, retryCloudSync, importLocalData,
  } = useScheduler();
  const account = useAccount();
  const savedDuration = focusDuration(db.settings);
  const savedRingtoneDuration = focusRingtoneDuration(db.settings);
  const [duration, setDuration] = useState(savedDuration);
  const [ringtoneDuration, setRingtoneDuration] = useState(String(savedRingtoneDuration));
  const [target, setTarget] = useState(String(activeStudent.targetScore ?? 85));
  const [notice, setNotice] = useState('');
  const [profileOpen, setProfileOpen] = useState(false);
  const [modeDraft, setModeDraft] = useState<PlannerMode[]>();
  const modes = modeDraft ?? plannerModes;
  useEffect(() => { setDuration(savedDuration); }, [savedDuration]);
  useEffect(() => { setRingtoneDuration(String(savedRingtoneDuration)); }, [savedRingtoneDuration]);
  useEffect(() => { setModeDraft(undefined); }, [activeStudent.id]);
  useEffect(() => { setTarget(String(activeStudent.targetScore ?? 85)); }, [activeStudent.id, activeStudent.targetScore]);

  return (
    <div className="max-w-4xl space-y-5">
      <h1 className="text-3xl font-extrabold">Settings & Integrations</h1>
      <WorkspacePreferences key={activeStudent.id} />
      <SubjectManager key={`${activeStudent.id}:${useCase}`} />
      <Card className="space-y-4 p-5">
        <h2 className="font-bold">Planner & focus preferences</h2>
        <form className="space-y-3" onSubmit={(event) => {
          event.preventDefault();
          if (!modes.length || !duration) return;
          if (modeDraft) setPlannerModes(modes);
          setModeDraft(undefined);
          updateSettings({
            pomodoroSeconds: duration,
            pomodoroMinutes: duration / 60,
            focusRingtoneSeconds: Number(ringtoneDuration),
          });
          if (useCase === 'study') updateStudentProfile(activeStudent.id, { targetScore: Number(target) });
          setNotice('Planner preferences saved.');
        }}>
          <PlannerModePicker useCase={useCase} value={modes} onChange={(next) => { setModeDraft(next); setNotice(''); }} />
          <div className="grid gap-3 sm:grid-cols-2">
            <DurationFields value={duration} onChange={setDuration} label="Default focus duration" />
            <label className="block text-sm font-semibold">Focus completion ringtone (seconds)
              <Input className="mt-1" type="number" min={1} max={maxFocusRingtoneSeconds} step={1} required
                value={ringtoneDuration} onChange={(event) => { setRingtoneDuration(event.target.value); setNotice(''); }} />
            </label>
            {useCase === 'study' && <label className="block text-sm font-semibold">Target test score (%)
              <Input className="mt-1" type="number" min={0} max={100} required value={target} onChange={(event) => setTarget(event.target.value)} />
            </label>}
          </div>
          <Button type="submit" disabled={!modes.length || !duration}>Save planner preferences</Button>
          {notice && <p role="status" className="text-sm text-success-text">{notice}</p>}
        </form>
        <Button variant="outline" onClick={() => setProfileOpen(true)}>Manage profile and planners</Button>
        {profileOpen && <StudentProfileModal open onClose={() => setProfileOpen(false)} onOpenPdfImport={onOpenPdfImport} />}
      </Card>
      {pdfEnabled && <Card className="p-5"><GeminiKeyEditor /></Card>}
      <Card className="space-y-3 p-5">
        <h2 className="flex items-center gap-2 font-bold"><Cloud size={18} className="text-accent-primary" />Account & sync</h2>
        {account ? (
          <>
            <p className="text-sm text-text-secondary">{account.session.user.email}</p>
            <p role="status" className="text-sm text-text-secondary">{cloudStatus}</p>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={retryCloudSync}>Sync now</Button>
              {importLocalData && <Button variant="outline" onClick={importLocalData}>Import local planner</Button>}
              <SignOutButton />
            </div>
            <DeleteAccountButton />
          </>
        ) : (
          <>
            <p className="text-sm text-text-secondary">This workspace is saved in this browser. Cloud sign-in is available when Supabase is configured for this deployment.</p>
            <Button variant="danger" size="sm" onClick={() => {
              if (window.confirm('Delete this browser’s workspace and start over?')) resetAllData?.();
            }}>Reset local workspace</Button>
          </>
        )}
      </Card>
    </div>
  );
}
