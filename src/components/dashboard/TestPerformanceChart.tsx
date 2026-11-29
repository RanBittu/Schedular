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
  const subjects = subjectOptions;
  const subject = subjects.includes(selectedSubject) ? selectedSubject : '';
  const weakest = detectWeakestSubject(studentTests);
  const data = studentTests.flatMap((test) => {
    const { status, marksObtained, maxMarks } = test;
    if (status !== 'graded' || typeof marksObtained !== 'number' || !Number.isFinite(marksObtained) || !maxMarks || maxMarks < 0 ||
      (subject && subjectKey(test.subject) !== subjectKey(subject))) return [];
    return [{
      title: test.title,
      subject: test.subject,
      date: formatShortDate(test.date),
      marksObtained,
      maxMarks,
      percent: Number((marksObtained / maxMarks * 100).toFixed(1)),
    }];
  }).slice(-7);

  return (
    <Card className="flex h-full min-w-0 flex-1 flex-col gap-4 p-5">
      <header className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-success-bg text-success-text">
              <TrendingUp className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-bold">Recent Test Performance</h2>
              <p className="text-xs text-text-secondary">Latest seven graded tests</p>
            </div>
          </div>
          <Button size="sm" variant="outline" onClick={() => setActiveView('tests')}>Log Scores</Button>
        </div>
        <div className="flex flex-wrap gap-1.5" aria-label="Filter test scores by subject" role="group">
          {['', ...subjects].map((item) => (
            <Button key={item} size="sm" variant={item === subject ? 'primary' : 'outline'}
              aria-pressed={item === subject} onClick={() => setSubject(item)}>
              {item || 'All'}
            </Button>
          ))}
        </div>
      </header>
      {weakest && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-holiday-bg px-3 py-2 text-xs text-holiday-text">
          <p className="flex items-center gap-1.5">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span><strong>Revision priority</strong> · {weakest.subject} · {weakest.averagePct}% average</span>
          </p>
          <Button size="sm" variant="ghost" onClick={() => setSubject(subjects.find((item) => subjectKey(item) === subjectKey(weakest.subject)) ?? '')} disabled={!subjects.some((item) => subjectKey(item) === subjectKey(weakest.subject))}>Filter {weakest.subject}</Button>
        </div>
      )}
      <div className="flex min-h-[205px] flex-1 flex-col" aria-label={`Test performance chart. Target ${target}%`}>
        {data.length === 0 ? (
          <p className="grid min-h-[205px] flex-1 place-items-center rounded-xl border border-dashed border-border-subtle bg-bg-elevated p-4 text-center text-sm text-text-secondary">
            No graded tests {subject ? `for ${subject}` : ''} yet.
          </p>
        ) : (
          <ResponsiveContainer width="100%" height={205} minWidth={0} debounce={80}>
            <AreaChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 4 }}>
              <defs>
                <linearGradient id={gradient} x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="var(--accent-primary)" stopOpacity={0.38} />
                  <stop offset="100%" stopColor="var(--accent-primary)" stopOpacity={0.03} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="var(--border-subtle)" />
              <XAxis dataKey="date" stroke="var(--text-secondary)" fontSize={11} tickLine={false} axisLine={false} />
              <YAxis domain={[0, 100]} width={42} stroke="var(--text-secondary)" fontSize={11} tickFormatter={(value) => `${value}%`} tickLine={false} axisLine={false} />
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
        )}
      </div>
      <p className="flex items-center gap-2 text-xs text-text-secondary"><span className="w-5 border-t border-dashed border-text-secondary" /> Target {target}%</p>
    </Card>
  );
}
