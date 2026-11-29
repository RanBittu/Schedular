import { useScheduler } from '@/store/SchedulerContext';
import { Card } from '@/components/ui/Primitives';

export function SyllabusGaugeCard() {
  const { studentStudyDays, useCase } = useScheduler();

  const completed = studentStudyDays.filter((d) => d.status === 'completed').length;
  const incomplete = studentStudyDays.filter((d) => d.status === 'incomplete').length;
  const pending = studentStudyDays.filter((d) => d.status === 'pending').length;
  const holidays = studentStudyDays.filter((d) => d.status === 'holiday').length;
  const total = completed + incomplete + pending;

  const pct = total > 0 ? Math.round((completed / total) * 100) : 0;

  // Semi-circle SVG math (radius 86, strokeWidth 22)
  const radius = 84;
  const circumference = Math.PI * radius; // Half circle arc length
  const filledLength = (pct / 100) * circumference;

  return (
    <Card className="p-5 flex flex-col justify-between h-full">
      <div>
        <h2 className="text-base font-bold text-[#2B2D26] dark:text-text-primary">
          {useCase === 'study' ? 'Syllabus Progress' : useCase === 'work' ? 'Deliverable Progress' : 'Schedule Progress'}
        </h2>
        <p className="text-xs text-[#6B705C] dark:text-text-secondary">
          Scheduled topics marked Completed (excluding holidays)
        </p>
      </div>

      {/* Semi-circle Gauge inspired by Donezo Project Progress */}
      <div className="relative mx-auto mt-3 flex w-full max-w-[240px] flex-col items-center">
        <svg viewBox="0 0 220 125" className="w-full overflow-visible">
          <defs>
            <pattern
              id="gaugePendingStripes"
              width="8"
              height="8"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)"
            >
              <rect width="8" height="8" fill={'var(--bg-main)'} />
              <line
                x1="0"
                y1="0"
                x2="0"
                y2="8"
                stroke={'var(--border-subtle)'}
                strokeWidth="3.5"
              />
            </pattern>
          </defs>

          {/* Striped Pending Arc */}
          <path
            d="M 26 110 A 84 84 0 0 1 194 110"
            fill="none"
            stroke="url(#gaugePendingStripes)"
            strokeWidth="22"
            strokeLinecap="round"
          />

          {/* Subtle Track Border */}
          <path
            d="M 26 110 A 84 84 0 0 1 194 110"
            fill="none"
            stroke={'var(--border-subtle)'}
            strokeWidth="22"
            strokeLinecap="round"
            strokeOpacity="0.35"
          />

          {/* Filled Sage / Forest Progress Arc */}
          <path
            d="M 26 110 A 84 84 0 0 1 194 110"
            fill="none"
            stroke={'var(--success-text)'}
            strokeWidth="22"
            strokeLinecap="round"
            strokeDasharray={`${filledLength} ${circumference}`}
            className="transition-all duration-700 ease-out"
          />
        </svg>

        <div className="-mt-14 text-center">
          <p className="text-4xl font-extrabold tracking-tight text-[#2B2D26] dark:text-text-primary">
            {pct}%
          </p>
          <p className="text-xs font-semibold text-[#6B705C] dark:text-text-secondary">
            {completed} of {total} Topics Covered
          </p>
        </div>
      </div>

      {/* Legend */}
      <div className="mt-5 flex flex-wrap items-center justify-center gap-4 text-xs font-medium text-[#6B705C] dark:text-text-secondary">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#5F6B4E] dark:bg-success-text" />
          Completed ({completed})
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#D4A373] dark:bg-danger-text" />
          Incomplete ({incomplete})
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full border border-[#C9C1A7] dark:border-border-subtle bg-sage-stripes" />
          Upcoming ({pending})
        </span>
        {holidays > 0 && (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#FAEDCD] border border-[#D4A373] dark:bg-holiday-bg dark:border-holiday-text" />
            Holiday ({holidays})
          </span>
        )}
      </div>
    </Card>
  );
}
