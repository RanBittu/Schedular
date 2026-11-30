import { TestEditor } from '@/components/ui/EntryEditors';
import { FilterDropdown } from '@/components/ui/FilterDropdown';
import { MetricGrid, MetricTile } from '@/components/ui/MetricGrid';
import { QuickActions } from '@/components/ui/QuickActions';
import React, { useMemo, useState } from 'react';
import {
  Award,
  Ban,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Edit3,
  FileSpreadsheet,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useScheduler } from '@/store/SchedulerContext';
import { Badge, Button, Card, Input, Modal } from '@/components/ui/Primitives';
import { SubjectSelect } from '@/components/ui/SubjectSelect';
import { addDays, formatDisplayDate, toIsoDate } from '@/utils/dateUtils';
import { calculateTestGrade, detectWeakestSubject } from '@/utils/gradeUtils';
import { exportReportCsv, exportReportExcel } from '@/utils/exportReport';
import { subjectKey } from '@/services/subjectCategories';
import { cn } from '@/utils/cn';

export function TestTrackerView() {
  const {
    activeStudent,
    studentStudyDays, subjectOptions, subjectStyle,
    studentAttendance,
    studentTests: allTests,
    globalSearch,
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
  const [exportError, setExportError] = useState('');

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

  const subjects = ['', ...subjectOptions];
  const subjectFilter = subjectOptions.includes(selectedSubject) ? selectedSubject : '';

  const query = (localSearch || globalSearch).trim().toLowerCase();

  const shiftDate = (delta: number) => {
    const base = selectedDate ? new Date(`${selectedDate}T00:00:00`) : new Date();
    setSelectedDate(toIsoDate(addDays(base, delta)));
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
    const avg =
      graded.length > 0
        ? Math.round(
            graded.reduce(
              (acc, t) => acc + ((t.marksObtained ?? 0) / (t.maxMarks ?? 1)) * 100,
              0
            ) / graded.length
          )
        : 0;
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
    const hasMarks = mMarks.trim() !== '' && mMaxMarks.trim() !== '';
    addManualTest({
      title: mTitle,
      subject: mSubject.trim(),
      date: mDate,
      marksObtained: hasMarks ? Number(mMarks) : null,
      maxMarks: hasMarks ? Number(mMaxMarks) : null,
      notes: mNotes,
    });
    setMTitle('');
    setMMarks('');
    setMMaxMarks('50');
    setMNotes('');
    setManualOpen(false);
  };


  return (
    <div className="touch-controls space-y-5">
      {/* Header & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#2B2D26] dark:text-text-primary">
            Test Score Tracker
          </h1>
          <p className="text-sm text-[#6B705C] dark:text-text-secondary mt-0.5">
            Record marks for PDF-synced assessments, log mock exams, and export reports.
          </p>
        </div>

        <QuickActions>
          {/* Export Report Dropdown */}
          <div className="relative max-md:col-span-2">
            <Button data-keep-actions-open
              variant="outline"
              onClick={() => { setExportError(''); setExportMenuOpen((open) => !open); }}
            >
              <Download className="h-4 w-4" />
              Export Report
              <ChevronDown className="h-3.5 w-3.5" />
            </Button>

            {exportMenuOpen && (
              <div className="right-0 mt-2 w-full md:absolute md:w-56 rounded-2xl border border-[#E5DEC9] bg-white p-1.5 shadow-xl z-20 dark:bg-bg-elevated dark:border-border-subtle">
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

          <Button variant="primary" onClick={() => { setMSubject(subjectOptions[0] ?? ''); setManualOpen(true); }}>
            <Plus className="h-4 w-4" />
            Add Manual Test
          </Button>
        </QuickActions>
      </div>

      {exportError && <p role="alert" className="text-sm text-danger-text">{exportError}</p>}

      <MetricGrid>
        <MetricTile label="Total Tests" value={stats.total}
          onClick={() => { setViewAllDates(true); setStatusFilter('all'); setSubjectFilter(''); }} />
        <MetricTile label="Pending Scores" value={stats.pending} valueClassName="text-danger-text"
          onClick={() => { setViewAllDates(true); setStatusFilter('pending'); setSubjectFilter(''); }} />
        <MetricTile label="Test Average" value={`${stats.averagePct}%`} valueClassName="text-success-text"
          onClick={() => { setViewAllDates(true); setStatusFilter('graded'); setSubjectFilter(''); }} />
        <MetricTile label="Focus Subject" value={stats.weakest?.subject ?? 'All Strong'} valueClassName="text-xl sm:text-2xl"
          detail={stats.weakest ? `${stats.weakest.averagePct}% average` : undefined}
          onClick={() => {
            setViewAllDates(true);
            setStatusFilter(stats.weakest ? 'all' : 'graded');
            setSubjectFilter(stats.weakest?.subject ?? '');
          }} />
      </MetricGrid>

      {/* Filters */}
      <Card className="p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Search Bar + Day-Wise Navigation Controls Directly Beside It */}
          <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-0 basis-full sm:basis-72">
            <div className="relative flex-1 min-w-0 basis-48 max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B705C] dark:text-text-secondary" />
              <Input
                value={localSearch}
                onChange={(e) => setLocalSearch(e.target.value)}
                placeholder="Search tests by title, subject, or feedback..."
                className="pl-9 rounded-full"
              />
            </div>

            <div className="flex max-w-full flex-wrap items-center gap-1 rounded-2xl border border-[#E5DEC9] bg-[#FEFAE0]/60 px-2 py-1 dark:border-border-subtle dark:bg-bg-main sm:rounded-full">
              <button
                type="button"
                onClick={() => shiftDate(-1)}
                title="Previous Day"
                aria-label="Previous Day"
                className="flex h-7 w-7 items-center justify-center rounded-full text-[#6B705C] hover:bg-[#FAEDCD] hover:text-[#2B2D26] dark:text-text-secondary dark:hover:bg-bg-elevated dark:hover:text-text-primary transition-colors"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <input
                type="date"
                aria-label="Select test date"
                value={selectedDate}
                onChange={(e) => {
                  setSelectedDate(e.target.value);
                  setViewAllDates(false);
                }}
                className="min-h-11 min-w-0 bg-transparent px-1 text-xs font-bold text-[#2B2D26] focus:outline-none dark:text-text-primary"
              />
              <button
                type="button"
                onClick={() => shiftDate(1)}
                title="Next Day"
                aria-label="Next Day"
                className="flex h-7 w-7 items-center justify-center rounded-full text-[#6B705C] hover:bg-[#FAEDCD] hover:text-[#2B2D26] dark:text-text-secondary dark:hover:bg-bg-elevated dark:hover:text-text-primary transition-colors"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedDate(toIsoDate(new Date()));
                  setViewAllDates(false);
                }}
                className={cn(
                  'rounded-full px-2.5 py-1 text-[11px] font-bold transition-colors',
                  !viewAllDates && selectedDate === toIsoDate(new Date())
                    ? 'bg-[#D4A373] text-[#2B2D26] dark:bg-accent-secondary dark:text-bg-main'
                    : 'text-[#6B705C] hover:bg-[#FAEDCD] dark:text-text-secondary dark:hover:bg-bg-elevated'
                )}
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => setViewAllDates((v) => !v)}
                className={cn(
                  'hidden rounded-full px-2.5 py-1 text-[11px] font-bold transition-colors md:inline-flex',
                  viewAllDates
                    ? 'bg-[#3A422E] text-[#FEFAE0] dark:bg-accent-primary dark:text-bg-main'
                    : 'text-[#6B705C] hover:bg-[#FAEDCD] dark:text-text-secondary dark:hover:bg-bg-elevated'
                )}
              >
                All Dates
              </button>
            </div>
          </div>

          <FilterDropdown className="w-full md:hidden" label="Dates" value={viewAllDates ? 'all' : 'selected'}
            onChange={(value) => setViewAllDates(value === 'all')}
            options={[{ value: 'selected', label: 'Selected date' }, { value: 'all', label: 'All dates' }]} />
          <FilterDropdown className="w-full md:hidden" label="Status" value={statusFilter}
            onChange={setStatusFilter} options={statusOptions} />
          <div className="hidden flex-wrap md:flex items-center gap-1.5">
            {statusOptions.map((pill) => (
              <button
                key={pill.value}
                type="button"
                aria-pressed={statusFilter === pill.value}
                onClick={() => setStatusFilter(pill.value)}
                className={cn(
                  'rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors',
                  statusFilter === pill.value
                    ? 'bg-[#3A422E] text-[#FEFAE0] dark:bg-accent-primary dark:text-bg-main'
                    : 'bg-[#FEFAE0] border border-[#E5DEC9] text-[#6B705C] hover:bg-[#FAEDCD] dark:bg-bg-elevated dark:border-border-subtle dark:text-text-secondary dark:hover:bg-border-subtle'
                )}
              >
                {pill.label}
              </button>
            ))}
          </div>
        </div>

        <FilterDropdown className="md:hidden" label="Subject" value={subjectFilter} onChange={setSubjectFilter}
          options={subjects.map((subj) => ({ value: subj, label: subj || 'All subjects' }))} />
        <div className="hidden flex-wrap items-center gap-1.5 md:flex border-t border-[#EDE6D0] dark:border-border-subtle pt-3">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#6B705C] dark:text-text-secondary mr-1">
            Subject:
          </span>
          {subjects.map((subj) => (
            <button
              key={subj}
              aria-pressed={subjectFilter === subj}
              type="button"
              onClick={() => setSubjectFilter(subj)}
              className={cn(
                'rounded-full px-3 py-1 text-xs font-semibold transition-colors',
                subjectFilter === subj
                  ? 'bg-[#D4A373] text-[#2B2D26] dark:bg-accent-secondary dark:text-bg-main'
                  : 'bg-[#F6F1DF] text-[#6B705C] hover:bg-[#E9EDC9] dark:bg-bg-elevated dark:text-text-secondary dark:hover:bg-border-subtle'
              )}
            >
              {subj || 'All'}
            </button>
          ))}
        </div>
      </Card>

      {/* Test Scorecard Table */}
      <Card className="overflow-hidden">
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
                      {!viewAllDates
                        ? `No tests scheduled for ${formatDisplayDate(selectedDate)}.`
                        : 'No tests found matching your filters.'}
                    </p>
                    <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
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
                        <span
                          className={cn(
                            'inline-flex flex-wrap items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold',
                            subjStyle.bg,
                            subjStyle.text
                          )}
                        >
                          <span
                            className="h-1.5 w-1.5 rounded-full"
                            style={{ backgroundColor: subjStyle.dot }}
                          />
                          {test.subject || 'Uncategorized'}
                        </span>
                      </td>

                      <td role="cell" data-label="Test title & notes" className="px-4 py-3.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-xs sm:text-sm text-[#2B2D26] dark:text-text-primary">
                            {test.title}
                          </span>
                          <Badge tone="neutral" className="text-[10px]">
                            {test.source === 'pdf' ? 'Synced' : 'Manual'}
                          </Badge>
                        </div>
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

                      <td role="cell" data-label="Actions"
                        className="px-4 py-3.5 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setEdit({ id: test.id, enterScore: false })}
                            className="inline-flex items-center gap-1 rounded-full bg-[#E9EDC9] px-2.5 py-1 text-xs font-bold text-[#3A422E] hover:bg-[#CCD5AE] dark:text-accent-secondary dark:bg-success-bg dark:hover:bg-bg-elevated"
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
            <label className="block text-xs font-semibold text-[#2B2D26] mb-1.5 dark:text-text-primary">
              Test Title
            </label>
            <Input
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
              <label className="block text-xs font-semibold text-[#2B2D26] mb-1.5 dark:text-text-primary">
                Date
              </label>
              <Input
                type="date"
                required
                value={mDate}
                onChange={(e) => setMDate(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#2B2D26] mb-1.5 dark:text-text-primary">
                Marks Scored (optional)
              </label>
              <Input
                type="number"
                step="0.5"
                min="0"
                value={mMarks}
                onChange={(e) => setMMarks(e.target.value)}
                placeholder="Leave blank if pending"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#2B2D26] mb-1.5 dark:text-text-primary">
                Total Marks
              </label>
              <Input
                type="number"
                step="0.5"
                min="1"
                value={mMaxMarks}
                onChange={(e) => setMMaxMarks(e.target.value)}
                placeholder="50"
              />
            </div>
          </div>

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
