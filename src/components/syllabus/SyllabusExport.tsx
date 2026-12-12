import { useState } from 'react';
import { chapterMetrics, chapterProgress, chapterTitle, syllabusStages } from '@/services/syllabus';
import { chaptersWithPresetSections } from '@/services/syllabusPresets';
import { formatElapsed } from '@/services/focusTime';
import { useScheduler } from '@/store/SchedulerContext';
import { Button, Modal } from '@/components/ui/Primitives';
import type { ExportFormat } from '@/utils/timetableExport';

export function SyllabusExport({ close }: { close: () => void }) {
  const { syllabus, activeStudent, syllabusTests, studentFocusSessions, today } = useScheduler();
  const [exporting, setExporting] = useState<ExportFormat>();
  const [error, setError] = useState(false);
  const download = async (format: ExportFormat) => {
    setError(false);
    setExporting(format);
    try {
      const { downloadChecklist } = await import('@/utils/timetableExport');
      const progress = chapterProgress(syllabus.chapters);
      await downloadChecklist(format, {
        title: 'Syllabus Checklist',
        filename: 'scheduler-syllabus-' + today,
        metadata: [
          [activeStudent.name, activeStudent.grade, today].filter(Boolean).join(' · '),
          `${progress.completed} / ${progress.total} chapters completed (${progress.percent}%) · ${progress.remaining} remaining`,
          `Revision threshold: latest score below ${syllabus.revisionThreshold}%`,
        ],
        columns: ['Subject', 'Chapter', 'Sub-topics', 'Status', 'Time spent', 'Revision', 'Count', 'Latest %'],
        rows: chaptersWithPresetSections(syllabus.chapters, activeStudent.grade, activeStudent.targetExam).slice().sort((a, b) => a.subject.localeCompare(b.subject)).map((chapter) => {
          const metrics = chapterMetrics(chapter.id, studentFocusSessions, syllabusTests, syllabus.revisionThreshold);
          const review = chapter.stage === 'needs-revision' || metrics.needsRevision;
          return [chapter.subject, [chapter.section, chapterTitle(chapter)].filter(Boolean).join('\n'),
            chapter.topics.map((topic) => (topic.completed ? '✓ ' : '○ ') + topic.title).join('\n'),
            chapter.completed ? 'Completed' : syllabusStages[chapter.stage === 'needs-revision' ? 'in-progress' : chapter.stage],
            formatElapsed(metrics.seconds), review ? 'Needed' : '—', chapter.revisions,
            metrics.latest === undefined ? '—' : Math.round(metrics.latest)];
        }),
      });
      close();
    } catch {
      setError(true);
    } finally {
      setExporting(undefined);
    }
  };
  return <Modal open title="Export syllabus checklist" onClose={close}>
    <p className="text-sm text-text-secondary">Includes all subjects, checklist status, focus time, and revision flags.</p>
    <div className="mt-4 flex flex-wrap gap-2">
      {(['PDF', 'XLSX', 'CSV'] as const).map((format) => <Button key={format} type="button" variant="outline"
        disabled={!!exporting} onClick={() => void download(format)}>{exporting === format ? 'Preparing…' : format}</Button>)}
    </div>
    {error && <p role="alert" className="mt-3 text-sm text-danger-text">The report could not be downloaded. Try again.</p>}
  </Modal>;
}
