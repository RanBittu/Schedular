import { getMobileShortcutPages, getMobileTabs } from '@/components/layout/mobileTabs';
import { getWorkspacePages } from '@/components/layout/workspacePages';
import { Button, Select } from '@/components/ui/Primitives';
import { useScheduler } from '@/store/SchedulerContext';

export function MobileShortcutSettings() {
  const { activeStudent, useCase, plannerModes, hasAcademicTracking, updateStudentProfile } = useScheduler();
  const saved = activeStudent.mobileShortcuts;
  const pages = getMobileShortcutPages(getWorkspacePages(useCase, plannerModes, hasAcademicTracking,
    activeStudent.hiddenWorkspaceViews));
  const tabs = getMobileTabs(pages, saved);

  return <fieldset id="mobile-bottom-bar" tabIndex={-1} className="settings-group my-4"
    aria-describedby="mobile-bottom-bar-description">
    <legend>Mobile bottom bar</legend>
    <p id="mobile-bottom-bar-description" className="settings-detail pb-2">
      Choose shortcuts in left-to-right order for this profile. Selecting a shortcut already in the bar swaps its position.
      Use More for the other pages and Settings.
    </p>
    <div className="grid gap-3 py-2 sm:grid-cols-2">
      {tabs.map(({ id }, index) => <label key={index} className="block min-w-0 text-sm font-semibold">
        Shortcut {index + 1}
        <Select className="mt-1" value={id} onChange={(event) => {
          const next = pages.find((page) => page.id === event.target.value);
          if (!next || next.id === id) return;
          updateStudentProfile(activeStudent.id, {
            mobileShortcuts: tabs.map((tab, position) => position === index ? next.id : tab.id === next.id ? id : tab.id),
          });
        }}>
          {pages.map((page) => <option key={page.id} value={page.id}>{page.label}</option>)}
        </Select>
      </label>)}
    </div>
    <Button type="button" variant="outline" size="sm" className="mb-3 mt-2" disabled={!saved?.length}
      onClick={() => updateStudentProfile(activeStudent.id, { mobileShortcuts: [] })}>
      Restore default shortcuts
    </Button>
  </fieldset>;
}
