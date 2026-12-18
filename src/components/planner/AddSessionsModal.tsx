import { useState, type FormEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useScheduler } from '@/store/SchedulerContext';
import { Button, Input, Modal, RequiredMark } from '@/components/ui/Primitives';
import { SubjectSelect } from '@/components/ui/SubjectSelect';
import { getDayName, isIsoCalendarDate } from '@/utils/dateUtils';
import { plainText } from '@/utils/plainText';

interface DraftSession {
  key: string;
  subject: string;
  topic: string;
  isTest: boolean;
}

const createEmptySession = (subject = ''): DraftSession => ({
  key: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
  subject,
  topic: '',
  isTest: false,
});

export function AddSessionsModal({ date, subject, onClose }: { date: string; subject: string; onClose: () => void }) {
  const { subjectOptions, workspaceLabels, useCase, isViewAvailable, addStudyDays } = useScheduler();
  const [newDate, setNewDate] = useState(date);
  const [draftSessions, setDraftSessions] = useState<DraftSession[]>(() => [
    createEmptySession(subject),
  ]);

  const updateDraftSession = (key: string, patch: Partial<DraftSession>) => {
    setDraftSessions((prev) =>
      prev.map((s) => (s.key === key ? { ...s, ...patch } : s))
    );
  };

  const addAnotherDraftSession = () => {
    const nextSubject = subjectOptions.length ? subjectOptions[draftSessions.length % subjectOptions.length] : '';
    setDraftSessions((prev) => [...prev, createEmptySession(nextSubject)]);
  };

  const removeDraftSession = (key: string) => {
    setDraftSessions((prev) => (prev.length > 1 ? prev.filter((s) => s.key !== key) : prev));
  };

  const handleAddStudyDay = (e: FormEvent) => {
    e.preventDefault();
    const valid = draftSessions.filter((s) => plainText(s.topic));
    if (!valid.length || !isIsoCalendarDate(newDate)) return;

    addStudyDays(
      valid.map((s) => ({
        date: newDate,
        day: getDayName(newDate),
        subject: s.subject.trim(),
        topic: plainText(s.topic),
        isTest: isViewAvailable('tests') && s.isTest,
        status: 'pending',
      }))
    );
    onClose();
  };

  return (
      <Modal
        open
        onClose={onClose}
        title={useCase === 'study' ? 'Add Study Sessions' : 'Add Scheduled Sessions'}
        subtitle="Schedule one or more sessions for the same day."
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleAddStudyDay} className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex-1 min-w-0 basis-40">
              <label htmlFor="new-session-date" className="block text-xs font-semibold text-[#2B2D26] mb-1.5 dark:text-text-primary">
                Date ({getDayName(newDate)})<RequiredMark />
              </label>
              <Input
                type="date"
                required
                id="new-session-date"
                aria-label="Session date"
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
              />
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={addAnotherDraftSession}
            >
              <Plus className="h-3.5 w-3.5" />
              Add Another for Same Day
            </Button>
          </div>

          <div className="space-y-3 max-h-[48vh] overflow-y-auto pr-1">
            {draftSessions.map((session, idx) => (
              <div
                key={session.key}
                className="rounded-2xl border border-[#E5DEC9] bg-white p-3.5 space-y-3 dark:bg-bg-elevated dark:border-border-subtle"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#6B705C] dark:text-text-secondary">
                    Session #{idx + 1}
                  </span>
                  {draftSessions.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeDraftSession(session.key)}
                      className="rounded-lg p-1 text-[#9C4228] hover:bg-[#F8E2DA] dark:text-danger-text"
                      aria-label="Remove session"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label htmlFor={`session-subject-${session.key}`} className="block text-[11px] font-semibold text-[#2B2D26] mb-1 dark:text-text-primary">
                      {workspaceLabels.category}
                    </label>
                    <SubjectSelect
                      id={`session-subject-${session.key}`}
                      value={session.subject}
                      onChange={(subject) =>
                        updateDraftSession(session.key, { subject })
                      }
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label htmlFor={`session-topic-${session.key}`} className="block text-[11px] font-semibold text-[#2B2D26] mb-1 dark:text-text-primary">
                      {workspaceLabels.topic}<RequiredMark />
                    </label>
                    <Input
                      required
                      id={`session-topic-${session.key}`}
                      value={session.topic}
                      onChange={(e) =>
                        updateDraftSession(session.key, { topic: e.target.value })
                      }
                      aria-label={workspaceLabels.topic}
                      placeholder={useCase === 'study' ? 'e.g., Similar triangles' : 'What will you work on?'}
                    />
                  </div>
                </div>

                {isViewAvailable('tests') && <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={session.isTest}
                    onChange={(e) =>
                      updateDraftSession(session.key, { isTest: e.target.checked })
                    }
                    className="h-4 w-4 accent-[#3A422E]"
                  />
                  <span className="text-xs font-semibold text-[#2B2D26] dark:text-text-primary">
                    {useCase === 'study' ? 'Mark as a test day and sync to Test Tracker' : `Add to ${workspaceLabels.tracker}`}
                  </span>
                </label>}
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit">
              <Plus className="h-4 w-4" />
              Save {draftSessions.length}{' '}
              {draftSessions.length === 1 ? 'Session' : 'Sessions'} to Planner
            </Button>
          </div>
        </form>
      </Modal>

  );
}
