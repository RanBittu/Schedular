import { useRef, useState, type ChangeEvent } from 'react';
import { Button, Modal } from '@/components/ui/Primitives';
import { useAccount } from '@/store/AccountContext';
import { useTheme } from '@/store/ThemeContext';
import { useScheduler } from '@/store/SchedulerContext';
import { calendarTimetableDays, createCalendar } from '@/services/calendarExport';
import { parseWorkspaceBackup, serializeWorkspace } from '@/services/workspaceBackup';
import { downloadBlob } from '@/utils/download';
import { shiftIsoDate } from '@/utils/dateUtils';
import type { SchedulerDatabase } from '@/types/scheduler';
import { avatarBucket, ownAvatarPath, saveAvatarPhoto } from '@/services/avatars';

export function WorkspaceExports() {
  const { db, today, activeStudent, studentTests, studyDaysForDates, restoreWorkspace } = useScheduler();
  const account = useAccount();
  const { setTheme } = useTheme();
  const fileInput = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<SchedulerDatabase>();
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

  const exportCalendar = () => {
    const dates = Array.from({ length: calendarTimetableDays }, (_, day) => shiftIsoDate(today, day));
    const calendar = createCalendar(studyDaysForDates(dates), studentTests, today);
    downloadBlob(new Blob([calendar], { type: 'text/calendar;charset=utf-8' }), `scheduler-${today}.ics`);
    setStatus(`Calendar exported for ${activeStudent.name}.`);
  };

  const exportBackup = async () => {
    setBusy(true);
    let missingPhotos = 0;
    try {
      const students = await Promise.all(db.students.map(async (student) => {
        const path = account && student.avatar && ownAvatarPath(student.avatar, account.session.user.id);
        if (!path || !account) return student;
        try {
          if (!navigator.onLine) throw new Error('Offline');
          const { data, error } = await account.client.storage.from(avatarBucket).download(path, {}, {
            signal: AbortSignal.timeout(5000),
          });
          if (error) throw error;
          return { ...student, avatar: await saveAvatarPhoto(data) };
        } catch {
          missingPhotos += 1;
          return student;
        }
      }));
      downloadBlob(new Blob([serializeWorkspace({ ...db, students })], { type: 'application/json;charset=utf-8' }),
        `scheduler-backup-${today}.json`);
      setStatus(missingPhotos ? 'Backup exported. Unavailable profile photos are included as account-specific references.' : 'Workspace backup exported.');
    } catch {
      setStatus('Could not create the workspace backup. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const loadBackup = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
    setBusy(true);
    setStatus('');
    try {
      setDraft(parseWorkspaceBackup(await file.text()));
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not open the backup.');
    } finally {
      setBusy(false);
    }
  };

  return <section id="account-exports" tabIndex={-1} className="space-y-3 rounded-xl border border-border-subtle p-3 sm:p-4">
    <h3 className="font-bold">Backups &amp; exports</h3>
    <p className="text-sm text-text-secondary">Calendar export covers this profile’s upcoming tests, deadlines and sessions, including the next 90 days of automatic timetable slots. The JSON backup includes every profile in this workspace.</p>
    <div className="flex flex-wrap gap-2">
      <Button variant="outline" size="sm" onClick={exportCalendar}>Export calendar (.ics)</Button>
      <Button variant="outline" size="sm" disabled={busy} onClick={() => void exportBackup()}>Export workspace JSON</Button>
      <Button variant="outline" size="sm" disabled={busy} onClick={() => fileInput.current?.click()}>Import workspace JSON</Button>
      <input ref={fileInput} tabIndex={-1} type="file" accept=".json,application/json" className="hidden" onChange={(event) => void loadBackup(event)} />
    </div>
    <p role="status" className="text-sm text-text-secondary">{busy ? 'Preparing backup…' : status}</p>
    {draft && <Modal open title="Replace this workspace?" onClose={() => setDraft(undefined)}>
      <p className="text-sm text-text-secondary">
        This backup contains {draft.students.length} {draft.students.length === 1 ? 'profile' : 'profiles'}.
        Restoring it replaces the profiles, schedules, history and preferences in this workspace.
        {account && ' The restored workspace will sync to your account.'}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => setDraft(undefined)}>Cancel</Button>
        <Button variant="danger" onClick={() => {
          if (restoreWorkspace(draft)) {
            if (draft.theme) setTheme(draft.theme);
          } else {
            setDraft(undefined);
            setStatus('The backup could not be saved in this browser. Free up space and try again.');
          }
        }}>Replace workspace</Button>
      </div>
    </Modal>}
  </section>;
}
