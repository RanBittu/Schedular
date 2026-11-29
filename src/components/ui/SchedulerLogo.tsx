import { useTheme } from '@/store/ThemeContext';

export function SchedulerLogo({ size }: { size: number }) {
  const { isDark } = useTheme();
  return <img src={isDark ? "/brand/scheduler-logo-dark.png" : "/brand/scheduler-logo.png"} alt="" width={size} height={size} className="shrink-0 rounded-md" />;
}
