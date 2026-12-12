import { useAutoSave } from '@/hooks/useAutoSave';
import { plainText } from '@/utils/plainText';
import { ClassSelect, olympiadTrack } from './ClassSelect';
import { OlympiadSelect, olympiadCode } from './OlympiadSelect';
import { PlannerModePicker } from '@/components/planner/PlannerModePicker';
import type { ArchivedPlannerSummary, PlannerMode } from '@/types/scheduler';
import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Check,
  FolderPlus,
  RotateCcw,
  History,
  Trash2,
  Pencil,
  User,
} from 'lucide-react';
import { useScheduler } from '@/store/SchedulerContext';
import { RequiredMark, Badge, Button, Input, Modal } from '@/components/ui/Primitives';
import { ProfileAvatar } from './AvatarPicker';
import { cn } from '@/utils/cn';

interface StudentProfileModalProps {
  open: boolean;
  onClose: () => void;
  initialTab?: 'profile' | 'planner';
  archiveId?: string;
}

const AVATAR_SWATCHES = [
  '#CCD5AE',
  '#D4A373',
  '#B5C496',
  '#C9A27E',
  '#A8B88E',
  '#DDA978',
  '#C5D1A5',
];

export function StudentProfileModal(props: StudentProfileModalProps) {
  const { activeStudent } = useScheduler();
  return props.open ? <ProfileEditor key={activeStudent.id} onClose={props.onClose} initialTab={props.initialTab} archiveId={props.archiveId} /> : null;
}

function ProfileEditor({
  onClose, initialTab = 'profile', archiveId,
}: Omit<StudentProfileModalProps, 'open'>) {
  const {
    activeStudent, useCase, workspaceLabels, subjectOptions,
    plannerModes,
    setPlannerModes,
    studentStudyDays,
    studentTests,
    updateStudentProfile,
    resetCurrentPlanner,
    createNewPlanner,
    reactivatePlanner,
    deleteArchivedPlanner, updateArchive,
  } = useScheduler();

  const [tab, setTab] = useState(initialTab);
  const archiveRow = useRef<HTMLDivElement>(null);
  useEffect(() => {
    archiveRow.current?.focus({ preventScroll: true });
    archiveRow.current?.scrollIntoView({ block: 'nearest' });
  }, [archiveId]);

  // Profile form state
  const [name, setName] = useState(activeStudent.name);
  const [grade, setGrade] = useState(activeStudent.grade);
  const [batch, setBatch] = useState(activeStudent.batch ?? '');
  const [school, setSchool] = useState(activeStudent.school ?? '');
  const [email, setEmail] = useState(activeStudent.email);
  const [initials, setInitials] = useState(activeStudent.initials);
  const [avatarBg, setAvatarBg] = useState(activeStudent.avatarBg);
  const [targetAttendance, setTargetAttendance] = useState(
    String(activeStudent.targetAttendance)
  );
  const [plannerName, setPlannerName] = useState(
    activeStudent.plannerName ?? (useCase === 'study' ? 'Academic Study Planner' : 'My Planner')
  );
  const [savedBanner, setSavedBanner] = useState<string | null>(null);

  // Reset confirmation state
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  // Create new planner state
  const [newPlannerOpen, setNewPlannerOpen] = useState(false);
  const [profileModes, setProfileModes] = useState<PlannerMode[]>(plannerModes);
  const [resetModes, setResetModes] = useState<PlannerMode[]>(plannerModes);
  const [newPlannerModes, setNewPlannerModes] = useState<PlannerMode[]>(['planner']);
  const [targetExam, setTargetExam] = useState(activeStudent.targetExam ?? '');
  const [editingArchive, setEditingArchive] = useState<ArchivedPlannerSummary>();
  const { queue, flush } = useAutoSave();
  const [newPlannerTitle, setNewPlannerTitle] = useState('');
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>(() => subjectOptions.slice(0, 5));
  const [customSubject, setCustomSubject] = useState('');
  const [seedStarter, setSeedStarter] = useState(true);

  useEffect(() => {
    if (!savedBanner) return;
    const timer = window.setTimeout(() => setSavedBanner(null), 4500);
    return () => window.clearTimeout(timer);
  }, [savedBanner]);

  const saveText = (field: 'name' | 'batch' | 'school' | 'targetExam' | 'email' | 'initials' | 'plannerName',
    setter: (value: string) => void, value: string, valid = true) => {
    setter(value);
    const clean = plainText(value);
    const required = field === 'name' || field === 'plannerName';
    queue(field, valid && (clean || !required) ? () => {
      updateStudentProfile(activeStudent.id, { [field]: clean });
    } : undefined);
  };

  const handleConfirmReset = () => {
    if (!resetModes.length) return;
    resetCurrentPlanner(activeStudent.id);
    setPlannerModes(resetModes);
    setConfirmResetOpen(false);
    setSavedBanner(
      'Planner progress, attendance records, and test scores cleared. Schedule structure kept intact.'
    );
  };

  const toggleSubject = (subj: string) => {
    setSelectedSubjects((prev) =>
      prev.includes(subj) ? prev.filter((s) => s !== subj) : [...prev, subj]
    );
  };

  const handleAddCustomSubject = () => {
    const clean = plainText(customSubject).slice(0, 100);
    if (!clean) return;
    if (!selectedSubjects.includes(clean)) {
      setSelectedSubjects((prev) => [...prev, clean]);
    }
    setCustomSubject('');
  };

  const handleCreateNewPlanner = () => {
    if (!newPlannerModes.length) return;
    createNewPlanner(activeStudent.id, {
      plannerName: newPlannerTitle.trim() || (useCase === 'study' ? 'New Study Term' : 'New Planner'),
      subjects: selectedSubjects,
      seedStarterSessions: seedStarter && newPlannerModes.includes('planner'),
      modes: newPlannerModes,
    });
    setNewPlannerOpen(false);
    setNewPlannerTitle('');
    setSavedBanner('New planner workspace initialized and previous planner archived.');
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Profile & Planners"
      subtitle={`Manage ${activeStudent.name}’s profile, reset progress, or start a new planner.`}
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-5">
        {/* Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-b border-[#E9E2CC] dark:border-border-subtle pb-3">
          <button
            type="button"
            onClick={() => setTab('profile')}
            className={cn(
              'inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold transition-colors',
              tab === 'profile'
                ? 'bg-[#3A422E] text-[#FEFAE0] dark:bg-accent-primary dark:text-bg-main'
                : 'bg-[#F3EFE0] text-[#6B705C] hover:bg-[#E9EDC9] dark:bg-bg-elevated dark:text-text-secondary dark:hover:bg-border-subtle'
            )}
          >
            <User className="h-3.5 w-3.5" />
            Profile Details
          </button>
          <button
            type="button"
            onClick={() => setTab('planner')}
            className={cn(
              'inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold transition-colors',
              tab === 'planner'
                ? 'bg-[#3A422E] text-[#FEFAE0] dark:bg-accent-primary dark:text-bg-main'
                : 'bg-[#F3EFE0] text-[#6B705C] hover:bg-[#E9EDC9] dark:bg-bg-elevated dark:text-text-secondary dark:hover:bg-border-subtle'
            )}
          >
            <FolderPlus className="h-3.5 w-3.5" />
            Planner Management
          </button>
        </div>

        {savedBanner && (
          <div className="flex items-center gap-2 rounded-2xl border border-[#CCD5AE] bg-[#E9EDC9] dark:border-border-subtle dark:bg-success-bg px-4 py-2.5 text-xs font-semibold text-[#2B2D26] dark:text-success-text">
            <Check className="h-4 w-4 shrink-0" />
            {savedBanner}
          </div>
        )}

        {tab === 'profile' ? (
          <form onSubmit={(event) => event.preventDefault()} className="space-y-4">
            {/* Avatar Preview + Color Picker */}
            <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-[#EDE6D0] bg-white dark:border-border-subtle dark:bg-bg-elevated p-4">
              <ProfileAvatar avatar={activeStudent.avatar} initials={initials || 'ST'} background={avatarBg} className="size-14 text-xl sm:size-16" />
              <div className="min-w-0 flex-1 basis-40">
                <p className="text-sm font-bold text-[#2B2D26] dark:text-text-primary">
                  {name || 'Display name'}
                </p>
                <p className="text-xs text-[#6B705C] dark:text-text-secondary">
                  {useCase === 'study' ? grade || 'Class / Grade' : workspaceLabels.label} {batch ? `· ${batch}` : ''}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {AVATAR_SWATCHES.map((swatch) => (
                    <button
                      key={swatch}
                      type="button"
                      onClick={() => { setAvatarBg(swatch); updateStudentProfile(activeStudent.id, { avatarBg: swatch }); }}
                      aria-label={`Select avatar color ${swatch}`}
                      className={cn(
                        'h-5 w-5 rounded-full border-2',
                        avatarBg === swatch
                          ? 'border-[#2B2D26] dark:border-text-primary scale-110'
                          : 'border-transparent'
                      )}
                      style={{ backgroundColor: swatch }}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="profile-display-name" className="block text-xs font-semibold text-[#2B2D26] dark:text-text-primary mb-1">
                  Display name<RequiredMark />
                </label>
                <Input id="profile-display-name"
                  required
                  value={name}
                  maxLength={100} onBlur={() => flush('name')} onChange={(e) => saveText('name', setName, e.target.value)}
                  placeholder="Enter your name"
                />
              </div>

              <ClassSelect value={grade} onChange={(value) => {
                setGrade(value);
                if (grade === olympiadTrack && value !== olympiadTrack && olympiadCode(targetExam)) {
                  flush('targetExam');
                  setTargetExam('');
                  updateStudentProfile(activeStudent.id, { grade: value, targetExam: '' });
                } else {
                  updateStudentProfile(activeStudent.id, { grade: value });
                }
              }} />
              {useCase === 'study' && <>
                <div>
                  <label className="block text-xs font-semibold text-[#2B2D26] dark:text-text-primary mb-1">
                    Batch
                  </label>
                  <Input
                    value={batch}
                    maxLength={100} onBlur={() => flush('batch')} onChange={(e) => saveText('batch', setBatch, e.target.value)}
                    placeholder="e.g., Board Prep 2027"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#2B2D26] dark:text-text-primary mb-1">
                    School / Institute
                  </label>
                  <Input
                    value={school}
                    maxLength={100} onBlur={() => flush('school')} onChange={(e) => saveText('school', setSchool, e.target.value)}
                    placeholder="e.g., Delhi Public School"
                  />
                </div>
                {(grade === olympiadTrack || olympiadCode(targetExam)) && <OlympiadSelect value={targetExam} onChange={(value) => {
                  flush('targetExam');
                  setTargetExam(value);
                  updateStudentProfile(activeStudent.id, { targetExam: value });
                }} />}
                {grade !== olympiadTrack && !olympiadCode(targetExam) && <label className="block text-xs font-semibold">
                  Target exam
                  <Input className="mt-1" value={targetExam} maxLength={100} onBlur={() => flush('targetExam')} onChange={(e) => saveText('targetExam', setTargetExam, e.target.value)} />
                </label>}
              </>}

              <div>
                <label className="block text-xs font-semibold text-[#2B2D26] dark:text-text-primary mb-1">
                  Email Address
                </label>
                <Input
                  type="email"
                  value={email}
                  maxLength={254} onBlur={() => flush('email')} onChange={(e) => saveText('email', setEmail, e.target.value, e.currentTarget.validity.valid)}
                  placeholder="student@scheduler.edu"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-[#2B2D26] dark:text-text-primary mb-1">
                    Avatar Initials
                  </label>
                  <Input
                    maxLength={3}
                    value={initials}
                    onBlur={() => flush('initials')} onChange={(e) => saveText('initials', setInitials, e.target.value.toUpperCase())}
                    placeholder="AS"
                  />
                </div>
                {useCase === 'study' && <div>
                  <label className="block text-xs font-semibold text-[#2B2D26] dark:text-text-primary mb-1">
                    Target Attend. %
                  </label>
                  <Input
                    type="number"
                    min={1}
                    max={100}
                    value={targetAttendance}
                    onBlur={() => flush('attendance')} onChange={(event) => {
                      const { value, valueAsNumber, validity } = event.currentTarget;
                      setTargetAttendance(value);
                      queue('attendance', value && validity.valid ? () => {
                        updateStudentProfile(activeStudent.id, { targetAttendance: valueAsNumber });
                      } : undefined);
                    }}
                  />
                </div>}
              </div>
            </div>

            <div>
              <label htmlFor="active-planner-name" className="block text-xs font-semibold text-[#2B2D26] dark:text-text-primary mb-1">
                Active Planner Name / Term<RequiredMark />
              </label>
              <Input id="active-planner-name" required
                value={plannerName}
                maxLength={100} onBlur={() => flush('plannerName')} onChange={(e) => saveText('plannerName', setPlannerName, e.target.value)}
                placeholder="e.g., Term 1 • Mid-Term Sprint"
              />
            </div>

            <PlannerModePicker useCase={useCase} value={profileModes} onChange={(modes) => { if (modes.length) { setProfileModes(modes); setPlannerModes(modes); } }} />
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <p className="text-xs text-text-secondary">Valid changes save automatically.</p>
              <Button type="button" variant="outline" onClick={onClose}>
                Close
              </Button>
            </div>
          </form>
        ) : (
          <div className="space-y-4">
            {/* Active Planner Summary */}
            <div className="rounded-2xl border border-[#EDE6D0] bg-white dark:border-border-subtle dark:bg-bg-elevated p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#6B705C] dark:text-text-secondary">
                  Active Planner Workspace
                </p>
                <p className="text-base font-extrabold text-[#2B2D26] dark:text-text-primary mt-0.5">
                  {activeStudent.plannerName || (useCase === 'study' ? 'Academic Study Planner' : 'My Planner')}
                </p>
                <p className="text-xs text-[#6B705C] dark:text-text-secondary mt-0.5">
                  {studentStudyDays.length} scheduled sessions{useCase !== 'personal' && ` · ${studentTests.length} ${workspaceLabels.reviews.toLowerCase()}`}
                </p>
              </div>
              <Badge tone="sage">Active</Badge>
            </div>

            {/* Action 1: Reset Current Planner */}
            <div className="rounded-2xl border border-[#E5DEC9] bg-white dark:border-border-subtle dark:bg-bg-elevated p-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h4 className="text-sm font-bold text-[#2B2D26] dark:text-text-primary">
                    Reset Current Planner Progress
                  </h4>
                  <p className="text-xs text-[#6B705C] dark:text-text-secondary mt-0.5">
                    Clears completion, check-ins, and results while keeping your schedule intact.
                  </p>
                </div>
                {!confirmResetOpen && (
                  <Button
                    type="button"
                    variant="danger"
                    size="sm"
                    onClick={() => { setResetModes(plannerModes); setConfirmResetOpen(true); }}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset Planner
                  </Button>
                )}
              </div>

              {confirmResetOpen && (
                <div className="rounded-xl border border-[#C86D51]/40 bg-[#F8E2DA]/60 dark:border-danger-text/40 dark:bg-danger-bg p-3.5 space-y-3">
                  <div className="flex items-start gap-2 text-xs text-[#9C4228] dark:text-danger-text">
                    <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                    <p>
                      <strong>Confirm Reset:</strong> All planner progress and check-ins for{' '}
                      <strong>{activeStudent.name}</strong> will be cleared. Scheduled sessions will remain.
                    </p>
                  </div>
                  <PlannerModePicker useCase={useCase} value={resetModes} onChange={setResetModes} />
                  <div className="flex flex-wrap justify-end gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setConfirmResetOpen(false)}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      variant="danger"
                      size="sm"
                      disabled={!resetModes.length}
                      onClick={handleConfirmReset}
                    >
                      Yes, Reset Progress
                    </Button>
                  </div>
                </div>
              )}
            </div>

            {/* Action 2: Create New Planner */}
            <div className="rounded-2xl border border-[#E5DEC9] bg-white dark:border-border-subtle dark:bg-bg-elevated p-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h4 className="text-sm font-bold text-[#2B2D26] dark:text-text-primary">
                    Create New Planner
                  </h4>
                  <p className="text-xs text-[#6B705C] dark:text-text-secondary mt-0.5">
                    Archive the current planner and start a fresh schedule.
                  </p>
                </div>
                {!newPlannerOpen && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => { setNewPlannerModes(plannerModes); setSelectedSubjects(subjectOptions.slice(0, 5)); setNewPlannerOpen(true); }}
                  >
                    <FolderPlus className="h-3.5 w-3.5" />
                    Create New Planner
                  </Button>
                )}
              </div>

              {newPlannerOpen && (
                <div className="space-y-3.5 border-t border-[#EDE6D0] dark:border-border-subtle pt-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#2B2D26] dark:text-text-primary mb-1">
                      New Planner Name / Term
                    </label>
                    <Input
                      value={newPlannerTitle}
                      onChange={(e) => setNewPlannerTitle(e.target.value)}
                      placeholder="e.g., Term 2 • Final Board Sprint"
                    />
                  </div>

                  <PlannerModePicker useCase={useCase} value={newPlannerModes} onChange={setNewPlannerModes} />
                  <div>
                    <label className="block text-xs font-semibold text-[#2B2D26] dark:text-text-primary mb-1.5">
                      Select {workspaceLabels.categories}
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {[...new Set([...subjectOptions, ...selectedSubjects])].map((subj) => {
                        const active = selectedSubjects.includes(subj);
                        return (
                          <button
                            key={subj}
                            type="button"
                            onClick={() => toggleSubject(subj)}
                            className={cn(
                              'rounded-full px-3 py-1 text-xs font-semibold transition-colors',
                              active
                                ? 'bg-[#3A422E] text-[#FEFAE0] dark:bg-accent-primary dark:text-bg-main'
                                : 'bg-[#F3EFE0] text-[#6B705C] hover:bg-[#E9EDC9] dark:bg-bg-card dark:text-text-secondary dark:border dark:border-border-subtle'
                            )}
                          >
                            {subj}
                          </button>
                        );
                      })}
                    </div>

                    <div className="mt-2 flex items-center gap-2">
                      <Input
                        value={customSubject}
                        onChange={(e) => setCustomSubject(e.target.value)}
                        placeholder={`Add a custom ${workspaceLabels.category.toLowerCase()}…`}
                        className="h-8 text-xs"
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={handleAddCustomSubject}
                      >
                        Add
                      </Button>
                    </div>
                  </div>

                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={seedStarter}
                      onChange={(e) => setSeedStarter(e.target.checked)}
                      className="h-4 w-4 accent-[#3A422E] dark:accent-accent-primary"
                    />
                    <span className="text-xs font-medium text-[#2B2D26] dark:text-text-primary">
                      Create starter sessions for the selected {workspaceLabels.categories.toLowerCase()}
                    </span>
                  </label>

                  <div className="flex flex-wrap justify-end gap-2 pt-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setNewPlannerOpen(false)}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      disabled={!newPlannerModes.length}
                      onClick={handleCreateNewPlanner}
                    >
                      <FolderPlus className="h-3.5 w-3.5" />
                      Initialize Workspace
                    </Button>
                  </div>
                </div>
              )}
            </div>

            {/* Archived Planners History */}
            {activeStudent.archivedPlanners && activeStudent.archivedPlanners.length > 0 && (
              <div className="rounded-2xl border border-[#EDE6D0] bg-[#FEFAE0]/50 dark:border-border-subtle dark:bg-bg-main/60 p-4 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#6B705C] dark:text-text-secondary">
                  <Archive className="h-3.5 w-3.5" />
                  Archived Planners
                </div>
                <div className="space-y-1.5">
                  {activeStudent.archivedPlanners.map((arch) => (
                    <div
                      key={arch.id}
                      ref={arch.id === archiveId ? archiveRow : undefined}
                      tabIndex={arch.id === archiveId ? -1 : undefined}
                      className="flex flex-wrap items-center justify-between gap-2 text-xs rounded-xl bg-white/80 dark:bg-bg-card px-3 py-2 border border-[#EDE6D0] dark:border-border-subtle"
                    >
                      <div>
                        <span className="font-semibold text-[#2B2D26] dark:text-text-primary">
                          {arch.name}
                        </span>
                        <span className="ml-2 text-[#6B705C] dark:text-text-secondary">
                          {arch.studyDaysCount} sessions • {arch.testsCount} tests • Archived{' '}
                          {arch.archivedAt}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Button type="button" variant="ghost" size="sm" onClick={() => setEditingArchive(arch)}>
                          <Pencil size={16} /> Edit
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={!arch.snapshot}
                          title={arch.snapshot ? 'Restore this planner and its saved progress' : 'This older archive contains summary data only'}
                          onClick={() => {
                            reactivatePlanner(activeStudent.id, arch.id);
                            setSavedBanner(`Reactivated “${arch.name}” with its saved progress and records.`);
                          }}
                        >
                          <History className="h-3.5 w-3.5" />
                          Reactivate
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="danger"
                          title={`Delete archived planner ${arch.name}`}
                          onClick={() => {
                            if (window.confirm(`Delete the archived planner “${arch.name}”? Its saved schedule, attendance, and tests cannot be recovered.`)) {
                              deleteArchivedPlanner(activeStudent.id, arch.id);
                              setSavedBanner(`Deleted archived planner “${arch.name}”.`);
                            }
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
                {editingArchive && <form key={editingArchive.id} className="space-y-3 pt-2" onSubmit={(event) => {
                  event.preventDefault();
                  if (updateArchive(editingArchive.id, editingArchive.name, editingArchive.modes ?? plannerModes)) setEditingArchive(undefined);
                }}>
                  <label className="block text-sm font-semibold">Archived planner name<RequiredMark />
                    <Input required maxLength={100} value={editingArchive.name} onChange={(event) => setEditingArchive({ ...editingArchive, name: event.target.value })} />
                  </label>
                  <PlannerModePicker useCase={useCase} value={editingArchive.modes ?? plannerModes}
                    onChange={(modes) => setEditingArchive({ ...editingArchive, modes })} />
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" variant="outline" onClick={() => setEditingArchive(undefined)}>Cancel</Button>
                    <Button type="submit" disabled={!plainText(editingArchive.name) || editingArchive.modes?.length === 0}>Update archive</Button>
                  </div>
                </form>}
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
