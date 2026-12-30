import { RevisionTestLink, RevisionTestReadiness } from '@/components/syllabus/RevisionTestLink';
import { SyllabusTestLinks } from '@/components/syllabus/SyllabusTestLinks';
import { openSearchSection, useSearchRequest } from '@/components/layout/searchNavigation';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { TestEditor } from '@/components/ui/EntryEditors';
import { FilterDropdown } from '@/components/ui/FilterDropdown';
import { FilterBar, FilterDate, FilterSearch } from '@/components/ui/FilterBar';
import { MetricGrid, MetricTile } from '@/components/ui/MetricGrid';
import { QuickActions } from '@/components/ui/QuickActions';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Ban,
  ChevronDown,
  ClipboardList,
  Clock,
  Download,
  Edit3,
  FileSpreadsheet,
  Plus,
  Target,
  Trash2,
} from 'lucide-react';
import { useScheduler } from '@/store/SchedulerContext';
import { RequiredMark, Badge, Button, Card, Input, Modal, SubjectBadge } from '@/components/ui/Primitives';
import { SubjectSelect } from '@/components/ui/SubjectSelect';
import { formatDisplayDate, shiftIsoDate, toIsoDate } from '@/utils/dateUtils';
import { calculateAveragePercentage, calculateTestGrade, detectWeakestSubject } from '@/utils/gradeUtils';
import { exportReportCsv, exportReportExcel } from '@/utils/exportReport';
import { subjectKey } from '@/services/subjectCategories';

export function TestTrackerView() {
  const {
    activeStudent, today,
    studentStudyDays, subjectOptions, subjectStyle,
    studentAttendance, syllabus,
    studentTests: allTests,
    addManualTest,
    deleteTest,
  } = useScheduler();

  const studentTests = useMemo(() => allTests.filter((test) => test.kind !== 'review'), [allTests]);
  const [selectedSubject, setSubjectFilter] = useState('');
  const statusOptions = [
    { value: 'all', label: 'All Tests' },
    { value: 'pending', label: 'Pending Score' },
    { value: 'graded', label: 'Graded' },
    { value: 'not_conducted', label: 'Not Conducted' },
    { value: 'missed', label: 'Missed / Absent' },
    { value: 'holiday', label: 'Holiday' },
  ] as const;
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'graded' | 'not_conducted' | 'missed' | 'holiday'>('all');
  const [localSearch, setLocalSearch] = useState('');
  const [selectedDate, setSelectedDate] = useState(() => toIsoDate(new Date()));
  const [viewAllDates, setViewAllDates] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [exportSearchCount, setExportSearchCount] = useState(0);
  const [exportError, setExportError] = useState('');
  const exportMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!exportMenuOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !exportMenuRef.current?.contains(event.target)) setExportMenuOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setExportMenuOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [exportMenuOpen]);

  // Score Edit Modal State
  const [edit, setEdit] = useState<{ id: string; enterScore: boolean }>();
  const editingTest = studentTests.find(({ id }) => id === edit?.id);
  // Manual Test Modal State
  const [manualOpen, setManualOpen] = useState(false);
  const [mTitle, setMTitle] = useState('');
  const [mSubject, setMSubject] = useState(subjectOptions[0] ?? '');
  const [mDate, setMDate] = useState(toIsoDate(new Date()));
  const [mMarks, setMMarks] = useState('');
  const [mMaxMarks, setMMaxMarks] = useState('50');
  const [mNotes, setMNotes] = useState('');
  const [mChapters, setMChapters] = useState<string[]>([]);
  const [revisionPlanId, setRevisionPlanId] = useState('');
  const [manualError, setManualError] = useState('');
  const openManualTest = () => {
    setMSubject(subjectOptions[0] ?? '');
    setManualError('');
    setManualOpen(true);
  };

  useSearchRequest('tests', (request) => {
    if (request.kind === 'record') {
      if (!request.academic) return false;
      setSelectedDate(request.date);
      setViewAllDates(false);
      setLocalSearch('');
      setSubjectFilter('');
      setStatusFilter('all');
      setEdit({ id: request.id, enterScore: false });
    }
    if (request.kind === 'add') openManualTest();
    if (request.kind === 'export') {
      setExportError('');
      setExportMenuOpen(true);
      setExportSearchCount((count) => count + 1);
      openSearchSection('test-export');
    }
    if (request.kind === 'section') {
      if (!request.academic) return false;
      openSearchSection(request.id);
    }
  });

  const subjects = ['', ...subjectOptions];
  const subjectFilter = subjectOptions.includes(selectedSubject) ? selectedSubject : '';

  const query = localSearch.trim().toLowerCase();

  const shiftDate = (delta: number) => {
    setSelectedDate(shiftIsoDate(selectedDate || today, delta));
    setViewAllDates(false);
  };

  const nearestTestDate = useMemo(() => {
    if (studentTests.length === 0) return null;
    const upcoming = studentTests.find((t) => t.date >= selectedDate);
    return upcoming?.date ?? studentTests[studentTests.length - 1].date;
  }, [studentTests, selectedDate]);

  const filteredTests = useMemo(() => {
    return studentTests.filter((t) => {
      if (!viewAllDates && selectedDate && t.date !== selectedDate) return false;
      if (subjectFilter && subjectKey(t.subject) !== subjectKey(subjectFilter)) return false;
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (query) {
        const hay = `${t.title} ${t.subject} ${t.date} ${t.notes ?? ''}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }, [studentTests, viewAllDates, selectedDate, subjectFilter, statusFilter, query]);

  const stats = useMemo(() => {
    const graded = studentTests.filter(
      (t) => t.status === 'graded' && t.marksObtained !== null && t.maxMarks
    );
    const pendingCount = studentTests.filter((t) => t.status === 'pending').length;
    const avg = calculateAveragePercentage(studentTests);
    const weakest = detectWeakestSubject(studentTests);
    return {
      total: studentTests.length,
      graded: graded.length,
      pending: pendingCount,
      averagePct: avg,
      weakest,
    };
  }, [studentTests]);

  const handleAddManualTest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mTitle.trim()) return;
    const hasMarks = mMarks.trim() !== '';
    const marksVal = hasMarks ? Number(mMarks) : null;
    const maxVal = hasMarks ? Number(mMaxMarks) : null;
    if (hasMarks && (marksVal === null || maxVal === null || !Number.isFinite(marksVal) || !Number.isFinite(maxVal) || maxVal <= 0 || marksVal < 0 || marksVal > maxVal)) {
      setManualError('Marks scored must be between 0 and total marks.');
      return;
    }
    setManualError('');
    addManualTest({
      title: mTitle,
      subject: mSubject.trim(),
      date: mDate,
      marksObtained: marksVal,
      maxMarks: maxVal,
      notes: mNotes,
      syllabusChapterIds: mChapters,
      revisionPlanId,
    });
    setMTitle('');
    setMMarks('');
    setMMaxMarks('50');
    setMNotes('');
    setMChapters([]);
    setRevisionPlanId('');
    setManualOpen(false);
  };


  return (
    <div className="touch-controls space-y-5">
      {/* Header & Actions */}
      <div id="test-export" tabIndex={-1} className="flex items-start justify-between gap-3 md:flex-wrap md:items-center md:gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#2B2D26] dark:text-text-primary">
            Test Score Tracker
          </h1>
          <p className="text-sm text-[#6B705C] dark:text-text-secondary mt-0.5">
            Record marks for scheduled assessments, log mock exams, and export reports.
          </p>
        </div>

        <QuickActions revealCount={exportSearchCount} onOpen={() => setExportMenuOpen(false)}>
          {/* Export Report Dropdown */}
          <div ref={exportMenuRef} className="relative">
            <Button data-keep-actions-open aria-expanded={exportMenuOpen}
              variant="outline"
              onClick={() => { setExportError(''); setExportMenuOpen((open) => !open); }}
            >
              <Download className="h-4 w-4" />
              Export Report
              <ChevronDown className="h-3.5 w-3.5" />
            </Button>

            {exportMenuOpen && (
              <div className="mt-1 rounded-xl border border-[#E5DEC9] bg-white p-1.5 dark:bg-bg-elevated dark:border-border-subtle">
                <button
                  type="button"
                  onClick={() => {
                    void exportReportExcel(activeStudent, studentStudyDays, studentAttendance, studentTests)
                      .catch(() => setExportError('Could not download the Excel report. Try again.'));
                    setExportMenuOpen(false);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-[#2B2D26] hover:bg-[#E9EDC9]/70 dark:text-text-primary"
                >
                  <FileSpreadsheet className="h-4 w-4 text-[#3A422E] dark:text-accent-secondary" />
                  <div>
                    <p>Download Excel (.xlsx)</p>
                    <p className="text-[10px] text-[#6B705C] font-normal dark:text-text-secondary">
                      Multi-sheet summary & scores
                    </p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    exportReportCsv(activeStudent, studentStudyDays, studentAttendance, studentTests);
                    setExportMenuOpen(false);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-[#2B2D26] hover:bg-[#FAEDCD]/70 dark:text-text-primary"
                >
                  <Download className="h-4 w-4 text-[#7D552D] dark:text-holiday-text" />
                  <div>
                    <p>Download CSV (.csv)</p>
                    <p className="text-[10px] text-[#6B705C] font-normal dark:text-text-secondary">
                      Attendance + test table
                    </p>
                  </div>
                </button>
              </div>
            )}
          </div>

          <Button variant="primary" onClick={openManualTest}>
            <Plus className="h-4 w-4" />
            Add Manual Test
          </Button>
        </QuickActions>
      </div>

      {exportError && <p role="alert" className="text-sm text-danger-text">{exportError}</p>}

      <MetricGrid>
        <MetricTile label="Total Tests" value={stats.total} icon={ClipboardList} />
        <MetricTile label="Pending Scores" value={stats.pending} icon={Clock} tone="attention" />
        <MetricTile label="Test Average" value={`${stats.averagePct}%`} icon={Award} tone="success" />
        <MetricTile label="Focus Subject" value={stats.weakest?.subject ?? 'All Strong'} icon={Target}
          detail={stats.weakest ? `${stats.weakest.averagePct}% average` : undefined} valueClassName="text-xl sm:text-2xl" />
      </MetricGrid>

      <FilterBar>
        <FilterDate value={selectedDate} onShift={shiftDate} onChange={(value) => {
          if (value) setSelectedDate(value);
          setViewAllDates(false);
        }} />
        <FilterSearch value={localSearch} onChange={setLocalSearch} placeholder="Title, subject, or feedback" />
        <FilterDropdown className="flex-[1_1_9rem]" label="Subject" value={subjectFilter} onChange={setSubjectFilter}
          options={subjects.map((subj) => ({ value: subj, label: subj || 'All subjects' }))} />
        <FilterDropdown className="flex-[1_1_9rem]" label="Status" value={statusFilter}
          onChange={setStatusFilter} options={statusOptions} />
        <FilterDropdown className="flex-[1_1_9rem]" label="Date range"
          value={viewAllDates ? 'all' : selectedDate === today ? 'today' : 'selected'}
          onChange={(value) => {
            if (value === 'today') setSelectedDate(today);
            setViewAllDates(value === 'all');
          }}
          options={[
            { value: 'selected', label: 'Selected date' }, { value: 'today', label: 'Today' }, { value: 'all', label: 'All dates' },
          ]} />
      </FilterBar>

      {/* Test Scorecard Table */}
      <Card className="tracker-panel min-w-0 overflow-hidden">
        <SectionHeading title="Scorecard" icon={ClipboardList}
          detail={`${filteredTests.length} ${filteredTests.length === 1 ? 'test' : 'tests'} shown`}
          className="border-b border-border-subtle px-4 py-3 sm:px-5" />
        <div className="min-w-0 overflow-x-auto">
          <table role="table" className="tracker-table w-full text-left text-sm">
            <thead role="rowgroup" className="bg-[#FAEDCD]/65 text-xs font-bold uppercase tracking-wider text-[#6B705C] border-b border-[#EDE6D0] dark:bg-bg-elevated dark:text-text-secondary dark:border-border-subtle">
              <tr role="row">
                <th scope="col" role="columnheader" className="px-4 py-3.5">Date</th>
                <th scope="col" role="columnheader" className="px-4 py-3.5">Subject</th>
                <th scope="col" role="columnheader" className="px-4 py-3.5">Test Title & Notes</th>
                <th scope="col" role="columnheader" className="px-4 py-3.5">Marks</th>
                <th scope="col" role="columnheader" className="px-4 py-3.5">Score & Grade</th>
                <th scope="col" role="columnheader" className="px-4 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody role="rowgroup" className="divide-y divide-[#EDE6D0] dark:divide-border-subtle">
              {filteredTests.length === 0 ? (
                <tr role="row">
                  <td role="cell" colSpan={6} className="px-6 py-12 text-center text-sm text-[#6B705C] dark:text-text-secondary">
                    <p>
                      {localSearch || subjectFilter || statusFilter !== 'all' ? 'No tests match these filters.' : !viewAllDates
                        ? `No tests scheduled for ${formatDisplayDate(selectedDate)}.`
                        : 'No tests found matching your filters.'}
                    </p>
                    <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                      {(localSearch || subjectFilter || statusFilter !== 'all') && <Button size="sm" type="button" variant="outline"
                        onClick={() => { setLocalSearch(''); setSubjectFilter(''); setStatusFilter('all'); }}>Clear filters</Button>}
                      {!viewAllDates && nearestTestDate && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => setSelectedDate(nearestTestDate)}
                        >
                          Jump to {formatDisplayDate(nearestTestDate)}
                        </Button>
                      )}
                      {!viewAllDates && (
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          onClick={() => setViewAllDates(true)}
                        >
                          Show All Dates
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                filteredTests.map((test) => {
                  const subjStyle = subjectStyle(test.subject);
                  const grade = calculateTestGrade(test.marksObtained, test.maxMarks);

                  return (
                    <tr role="row"
                      key={test.id}
                      onClick={() => setEdit({ id: test.id, enterScore: true })}
                      className="cursor-pointer bg-white hover:bg-[#FEFAE0]/75 dark:bg-bg-card dark:hover:bg-bg-elevated transition-colors"
                    >
                      <td role="cell" data-label="Date" className="px-4 py-3.5 whitespace-nowrap text-xs font-bold text-[#2B2D26] dark:text-text-primary">
                        {formatDisplayDate(test.date)}
                      </td>

                      <td role="cell" data-label="Subject" className="px-4 py-3.5 whitespace-nowrap">
                        <SubjectBadge subject={test.subject} badgeStyle={subjStyle} className="flex-wrap" />
                      </td>

                      <td role="cell" data-label="Test title & notes" className="px-4 py-3.5">
                        <span className="font-bold text-xs sm:text-sm text-[#2B2D26] dark:text-text-primary">
                          {test.title}
                        </span>
                        {syllabus.chapters.some(({ id }) => test.syllabusChapterIds?.includes(id)) &&
                          <p className="text-xs text-text-secondary">{syllabus.chapters.filter(({ id }) => test.syllabusChapterIds?.includes(id))
                            .map(({ title }) => title).join(' · ')}</p>}
                        {test.revisionPlanId && <RevisionTestReadiness planId={test.revisionPlanId} />}
                        {test.notes && (
                          <p className="text-xs text-[#6B705C] dark:text-text-secondary mt-0.5 line-clamp-1">
                            {test.notes}
                          </p>
                        )}
                      </td>

                      <td role="cell" data-label="Marks" className="px-4 py-3.5 whitespace-nowrap text-xs font-bold text-[#2B2D26] dark:text-text-primary">
                        {test.status === 'graded' && test.marksObtained !== null
                          ? `${test.marksObtained} / ${test.maxMarks}`
                          : '—'}
                      </td>

                      <td role="cell" data-label="Score & grade" className="px-4 py-3.5 whitespace-nowrap">
                        {test.status === 'not_conducted' ? (
                          <Badge tone="neutral">
                            <Ban className="h-3 w-3" />
                            Not Conducted
                          </Badge>
                        ) : test.status === 'missed' ? (
                          <Badge tone="terracotta">
                            <Ban className="h-3 w-3" />
                            Missed / Absent
                          </Badge>
                        ) : test.status === 'holiday' ? (
                          <Badge tone="bronze">
                            <Ban className="h-3 w-3" />
                            Holiday / Not Conducted
                          </Badge>
                        ) : grade ? (
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-extrabold text-[#2B2D26] dark:text-text-primary">
                              {grade.percentage}%
                            </span>
                            <Badge tone={grade.tone}>
                              <Award className="h-3 w-3" />
                              {grade.letter}
                            </Badge>
                          </div>
                        ) : (
                          <Badge tone="bronze">
                            <Clock className="h-3 w-3" />
                            Pending Score
                          </Badge>
                        )}
                      </td>

                      <td role="cell" data-wide
                        className="px-4 py-3.5 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setEdit({ id: test.id, enterScore: false })}
                            aria-label={`Edit ${test.title}`}
                            className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-full bg-[#E9EDC9] px-2.5 py-1 text-xs font-bold text-[#3A422E] hover:bg-[#CCD5AE] dark:text-accent-secondary dark:bg-success-bg dark:hover:bg-bg-elevated"
                          >
                            <Edit3 className="h-3 w-3" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteTest(test.id)}
                            className="rounded-lg p-1.5 text-[#6B705C] hover:bg-[#F8E2DA] hover:text-[#9C4228] dark:text-text-secondary"
                            aria-label="Delete test"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {editingTest && <TestEditor key={editingTest.id} item={editingTest} enterScore={edit?.enterScore} onClose={() => setEdit(undefined)} />}

      {/* Add Manual Test Modal */}
      <Modal
        open={manualOpen}
        onClose={() => setManualOpen(false)}
        title="Add Manual Test"
        subtitle="Log surprise tests, mock exams, or coaching assessments."
      >
        <form onSubmit={handleAddManualTest} className="space-y-4">
          <div>
            <label htmlFor="manual-test-title" className="block text-xs font-semibold text-[#2B2D26] mb-1.5 dark:text-text-primary">
              Test Title<RequiredMark />
            </label>
            <Input id="manual-test-title"
              required
              value={mTitle}
              onChange={(e) => setMTitle(e.target.value)}
              placeholder="e.g., Coaching Full Syllabus Mock #2"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#2B2D26] mb-1.5 dark:text-text-primary">
                Subject
              </label>
              <SubjectSelect
                value={mSubject}
                onChange={setMSubject}
              />
            </div>
            <div>
              <label htmlFor="manual-test-date" className="block text-xs font-semibold text-[#2B2D26] mb-1.5 dark:text-text-primary">
                Date<RequiredMark />
              </label>
              <Input
                id="manual-test-date"
                type="date"
                required
                value={mDate}
                onChange={(e) => setMDate(e.target.value)}
              />
            </div>
          </div>

          <SyllabusTestLinks value={mChapters} onChange={setMChapters} />
          <RevisionTestLink value={revisionPlanId} onChange={setRevisionPlanId} />

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#2B2D26] mb-1.5 dark:text-text-primary">
                Marks Scored (optional)
              </label>
              <Input
                type="number"
                step="0.5"
                min="0"
                max={mMaxMarks.trim() !== '' && Number(mMaxMarks) > 0 ? mMaxMarks : undefined}
                value={mMarks}
                onChange={(e) => { setMMarks(e.target.value); setManualError(''); }}
                placeholder="Leave blank if pending"
              />
            </div>
            <div>
              <label htmlFor="manual-test-total" className="block text-xs font-semibold text-[#2B2D26] mb-1.5 dark:text-text-primary">
                Total Marks{mMarks.trim() !== '' && <RequiredMark />}
              </label>
              <Input
                type="number"
                step="0.5"
                id="manual-test-total"
                min="1"
                required={mMarks.trim() !== ''}
                value={mMaxMarks}
                onChange={(e) => { setMMaxMarks(e.target.value); setManualError(''); }}
                placeholder="50"
              />
            </div>
          </div>

          {manualError && <p role="alert" className="text-sm text-danger-text">{manualError}</p>}

          <div>
            <label className="block text-xs font-semibold text-[#2B2D26] mb-1.5 dark:text-text-primary">
              Notes (Optional)
            </label>
            <Input
              value={mNotes}
              onChange={(e) => setMNotes(e.target.value)}
              placeholder="e.g., Coaching Sunday test"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setManualOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">
              <Plus className="h-4 w-4" />
              Save Test
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
