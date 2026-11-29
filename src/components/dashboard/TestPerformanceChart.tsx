import { FilterDropdown } from '@/components/ui/FilterDropdown';
import { useId, useState } from 'react';
import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertTriangle, TrendingUp } from 'lucide-react';
import { useScheduler } from '@/store/SchedulerContext';
import { Button, Card } from '@/components/ui/Primitives';
import { detectWeakestSubject } from '@/utils/gradeUtils';
import { formatShortDate } from '@/utils/dateUtils';

import { subjectKey } from '@/services/subjectCategories';

export function TestPerformanceChart() {
  const { studentTests: allTests, activeStudent, setActiveView, subjectOptions } = useScheduler();
  const studentTests = allTests.filter((test) => test.kind !== 'review');
  const [selectedSubject, setSubject] = useState('');
  const gradient = useId();
  const target = activeStudent.targetScore ?? 85;
  const weakest = detectWeakestSubject(studentTests);
  const graded = studentTests.flatMap((test) => {
    const { status, marksObtained, maxMarks } = test;
    if (status !== 'graded' || typeof marksObtained !== 'number' || !Number.isFinite(marksObtained) ||
      maxMarks === null || !Number.isFinite(maxMarks) || maxMarks <= 0) return [];
    return [{
      title: test.title,
      subject: test.subject,
      date: formatShortDate(test.date),
      marksObtained,
      maxMarks,
      percent: Number((marksObtained / maxMarks * 100).toFixed(1)),
    }];
  });
  const scoredSubjects = new Set(graded.map((test) => subjectKey(test.subject)));
  const subject = subjectOptions.includes(selectedSubject) ? selectedSubject :
    subjectOptions.find((item) => scoredSubjects.has(subjectKey(item))) ?? subjectOptions[0] ?? '';
  const weakestSubject = subjectOptions.find((item) => weakest && subjectKey(item) === subjectKey(weakest.subject));
  const data = (subject ? graded.filter((test) => subjectKey(test.subject) === subjectKey(subject)) : graded).slice(-7);

  return (
    <Card className="flex h-full min-w-0 flex-1 flex-col gap-3 p-3.5 sm:gap-4 sm:p-5">
      <header className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-success-bg text-success-text">
              <TrendingUp className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-bold">Recent Test Performance</h2>
              <p className="text-xs text-text-secondary">Latest 7 graded tests</p>
            </div>
          </div>
          <Button size="sm" variant="outline" onClick={() => setActiveView('tests')}>Log Scores</Button>
        </div>
        {graded.length > 0 && subjectOptions.length > 0 && <>
          <FilterDropdown className="md:hidden" label="Subject"
            value={subject} onChange={setSubject}
            options={subjectOptions.map((item) => ({ value: item, label: item }))} />
          <div className="hidden flex-wrap gap-1.5 md:flex" aria-label="Filter test scores by subject" role="group">
            {subjectOptions.map((item) => (
              <Button key={item} size="sm" variant={item === subject ? 'primary' : 'outline'}
                aria-pressed={item === subject} onClick={() => setSubject(item)}>
                {item}
              </Button>
            ))}
          </div>
        </>}
      </header>
      {weakest && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-holiday-bg px-3 py-2 text-xs text-holiday-text">
          <p className="flex items-center gap-1.5">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span><strong>Revision priority</strong> · {weakest.subject} · {weakest.averagePct}% average</span>
          </p>
          {weakestSubject && <Button size="sm" variant="ghost" onClick={() => setSubject(weakestSubject)}>Filter {weakest.subject}</Button>}
        </div>
      )}
      {data.length === 0 ? (
        <p className="rounded-xl bg-bg-elevated px-3 py-4 text-sm text-text-secondary">
          {graded.length > 0 && subject ? `No graded tests for ${subject} yet.` : 'Log a test score to start tracking your progress.'}
        </p>
      ) : (
        <div role="group" className="min-w-0" aria-label={`Test performance chart. Target ${target}%`}>
          <ResponsiveContainer width="100%" height={184} minWidth={0} debounce={80}>
            <AreaChart data={data} accessibilityLayer margin={{ top: 9, right: 12, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id={gradient} x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="var(--accent-primary)" stopOpacity={0.38} />
                  <stop offset="100%" stopColor="var(--accent-primary)" stopOpacity={0.03} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="var(--border-subtle)" />
              <XAxis dataKey="date" interval="preserveStartEnd" minTickGap={14} stroke="var(--text-secondary)" fontSize={11} tickLine={false} axisLine={false} />
              <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} width={34} stroke="var(--text-secondary)" fontSize={11} tickFormatter={(value) => `${value}%`} tickLine={false} axisLine={false} />
              <Tooltip content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const test = payload[0].payload as (typeof data)[number];
                return (
                  <div className="max-w-64 rounded-xl border border-border-subtle bg-bg-card p-3 text-xs text-text-primary shadow-lg">
                    <p className="font-bold">{test.title}</p>
                    <p className="mt-1 text-text-secondary">{test.subject} · {test.date}</p>
                    <p className="mt-2 font-semibold">{test.percent}% · {test.marksObtained} / {test.maxMarks} marks</p>
                  </div>
                );
              }} />
              <ReferenceLine y={target} stroke="var(--text-secondary)" strokeDasharray="4 5" />
              <Area type="monotone" dataKey="percent" stroke="var(--accent-primary)" strokeWidth={2.5}
                fill={`url(#${gradient})`} dot={{ r: 3, fill: 'var(--accent-primary)' }} isAnimationActive={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
      {data.length > 0 && <p className="flex items-center gap-2 text-xs text-text-secondary"><span className="w-5 border-t border-dashed border-text-secondary" /> Target {target}%</p>}
    </Card>
  );
}
