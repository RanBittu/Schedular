import type { TestRecord } from '@/types/scheduler';
import { formatDisplayDate, shiftIsoDate } from '@/utils/dateUtils';

export async function notifyWorkspace(title: string, options?: NotificationOptions) {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return false;
  try {
    const registration = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : undefined;
    if (registration?.active) await registration.showNotification(title, options);
    else new Notification(title, options);
    return true;
  } catch {
    return false;
  }
}

const sentReminders = new Set<string>();

export async function notifyUpcoming(tests: TestRecord[], today: string) {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  const tomorrow = shiftIsoDate(today, 1);
  for (const test of tests) {
    if (test.status !== 'pending' || (test.date !== today && test.date !== tomorrow)) continue;
    const tag = `scheduler-reminder:${test.studentId}:${test.id}:${test.date}:${today}`;
    if (sentReminders.has(tag)) continue;
    sentReminders.add(tag);
    const key = `scheduler-reminders:${test.studentId}`;
    let days: Record<string, string[]> = {};
    try { days = JSON.parse(localStorage.getItem(key) ?? '{}'); } catch { /* Use in-memory tracking. */ }
    if (Array.isArray(days?.[today]) && days[today].includes(tag)) continue;
    const sent = await notifyWorkspace(test.kind === 'review' ? 'Upcoming deadline or review' : 'Upcoming test', {
      body: `${test.title} · ${formatDisplayDate(test.date)}`, tag,
    });
    if (sent) {
      try {
        const latest = JSON.parse(localStorage.getItem(key) ?? '{}') as Record<string, string[]>;
        const tags = Array.isArray(latest?.[today]) ? latest[today] : [];
        localStorage.setItem(key, JSON.stringify({ [today]: [...new Set([...tags, tag])] }));
      } catch { /* Use in-memory tracking. */ }
    } else {
      sentReminders.delete(tag);
    }
  }
}
