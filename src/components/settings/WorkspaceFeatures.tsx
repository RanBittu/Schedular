import { getWorkspacePages } from '@/components/layout/workspacePages';
import { useScheduler } from '@/store/SchedulerContext';
import type { OptionalWorkspaceView } from '@/types/scheduler';

const descriptions: Record<OptionalWorkspaceView, string> = {
  syllabus: 'Track chapters, sub-topics and revision progress.',
  timetable: 'Build a recurring schedule. Turn this off to pause automatic slots in your planner.',
  focus: 'Use the timer and stopwatch and review your focus log.',
  attendance: 'Record check-ins and review your history and statistics.',
  tests: 'Manage assessments, deadlines or reviews for this workspace.',
};

export function WorkspaceFeatures() {
  const { activeStudent, useCase, hasAcademicTracking, plannerModes, setPlannerModes,
    updateStudentProfile, isViewAvailable } = useScheduler();
  const tools = getWorkspacePages(useCase, ['planner', 'todos'], hasAcademicTracking);
  const hidden = activeStudent.hiddenWorkspaceViews ?? [];

  return <div id="workspace-features" tabIndex={-1}>
    <p className="settings-detail mb-5">
      These choices apply to the active profile. Turn a tool back on any time to see its saved records.
    </p>
    <fieldset aria-describedby="planner-requirement" className="settings-group">
      <legend>Planning tools</legend>
      <p id="planner-requirement" className="settings-detail pb-2">Keep at least one planning tool enabled.</p>
      {tools.map(({ id, label, icon: Icon }) => {
        if (id !== 'planner' && id !== 'todos') return null;
        const enabled = isViewAvailable(id);
        return <label key={id} className="settings-row settings-feature">
          <Icon size={19} aria-hidden="true" />
          <span><strong>{label}</strong>
            <span className="settings-detail">{id === 'planner' ? 'Schedule sessions and see your weekly plan.' : 'Organize and check off daily tasks.'}</span>
          </span>
          <input type="checkbox" role="switch" checked={enabled} disabled={enabled && plannerModes.length === 1}
            aria-label={label} aria-describedby={enabled && plannerModes.length === 1 ? 'planner-requirement' : undefined}
            onChange={() => setPlannerModes(enabled ? plannerModes.filter((mode) => mode !== id) : [...plannerModes, id])} />
        </label>;
      })}
    </fieldset>
    <fieldset className="settings-group mt-6">
      <legend>Workspace tools</legend>
      {tools.map(({ id, label, icon: Icon }) => {
        if (id === 'planner' || id === 'todos' || id === 'dashboard' || id === 'settings' || id === 'guide') return null;
        const enabled = isViewAvailable(id);
        return <label key={id} className="settings-row settings-feature">
          <Icon size={19} aria-hidden="true" />
          <span><strong>{label}</strong><span className="settings-detail">{descriptions[id]}</span></span>
          <input type="checkbox" role="switch" checked={enabled} aria-label={label} onChange={(event) => {
            updateStudentProfile(activeStudent.id, {
              hiddenWorkspaceViews: event.target.checked ? hidden.filter((view) => view !== id) : [...hidden, id],
            });
          }} />
        </label>;
      })}
    </fieldset>
  </div>;
}
