import { useEffect, useState } from 'react';
import { useScheduler } from '@/store/SchedulerContext';
import { Input, Select } from '@/components/ui/Primitives';
import { pomodoroPreferences } from '@/services/focusTime';
import { STRICT_GRACE_SECONDS, useIsMobilePwa } from '@/services/pwaFocusLock';
import type { FocusLockMode } from '@/types/scheduler';

const breakFields = [
  { name: 'shortBreakMinutes', label: 'Short break (minutes)', max: 60 },
  { name: 'longBreakMinutes', label: 'Long break (minutes)', max: 120 },
  { name: 'sessionsPerLongBreak', label: 'Work sessions before a long break', max: 12 },
] as const;

function BreakSetting({ name, label, max }: typeof breakFields[number]) {
  const { db, updateSettings } = useScheduler();
  const saved = pomodoroPreferences(db.settings)[name];
  const [value, setValue] = useState(String(saved));
  useEffect(() => { setValue(String(saved)); }, [saved]);
  return <label className="min-w-0 text-sm font-semibold">{label}
    <Input className="mt-1" value={value} type="number" min={1} max={max} step={1}
      onBlur={() => setValue(String(saved))} onChange={(event) => {
        const { value, valueAsNumber, validity } = event.currentTarget;
        setValue(value);
        if (value && validity.valid && valueAsNumber !== saved) updateSettings({ [name]: valueAsNumber });
      }} />
  </label>;
}

export function FocusPreferences() {
  const { db, updateSettings } = useScheduler();
  const isMobilePwa = useIsMobilePwa();
  const [notice, setNotice] = useState('');
  const [requesting, setRequesting] = useState(false);

  const enableNotifications = async () => {
    if (typeof Notification === 'undefined') {
      setNotice('Browser notifications are unavailable here.');
      return;
    }
    setRequesting(true);
    try {
      const permission = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
      if (permission === 'granted') {
        updateSettings({ browserNotifications: true });
        setNotice('');
      } else setNotice('Allow notifications in this browser’s site settings, then try again.');
    } catch {
      setNotice('Browser notifications are unavailable here.');
    } finally {
      setRequesting(false);
    }
  };

  return <>
    <label className="settings-row settings-feature">
      <span><strong>Pomodoro Cycle mode</strong><span className="settings-detail">Automatically alternate work and breaks when you start Timer.</span></span>
      <input type="checkbox" role="switch" aria-label="Pomodoro Cycle mode" checked={db.settings.pomodoroCycle === true}
        onChange={(event) => updateSettings({ pomodoroCycle: event.target.checked })} />
    </label>
    {db.settings.pomodoroCycle && <div className="settings-row">
      <div className="grid w-full gap-4 sm:grid-cols-3">
        {breakFields.map((field) => <BreakSetting key={field.name} {...field} />)}
      </div>
    </div>}
    <div className="settings-row">
      <label className="settings-feature flex w-full items-center justify-between gap-3">
        <span><strong>Browser notifications</strong><span className="settings-detail">Notify me when a timer or break ends and for pending tests and deadlines due today or tomorrow.</span></span>
        <input type="checkbox" role="switch" aria-label="Browser notifications" checked={db.settings.browserNotifications === true}
          disabled={requesting} onChange={(event) => {
            if (event.target.checked) void enableNotifications();
            else {
              updateSettings({ browserNotifications: false });
              setNotice('');
            }
          }} />
      </label>
      {db.settings.browserNotifications && (typeof Notification === 'undefined' || Notification.permission !== 'granted') &&
        <button type="button" className="mt-2 text-sm font-semibold text-success-text underline" onClick={() => void enableNotifications()}>
          Allow notifications in this browser
        </button>}
      {notice && <p className="mt-2 text-sm text-text-secondary" role="status">{notice}</p>}
    </div>
    {isMobilePwa && (
      <div className="settings-row block">
        <label className="settings-feature flex items-center justify-between gap-3">
          <span>
            <strong>Default to Strict Focus Lock</strong>
            <span className="settings-detail">Pre-enable Focus Lock on this Mobile PWA whenever you open countdown Timer.</span>
          </span>
          <input
            type="checkbox"
            role="switch"
            aria-label="Default to Strict Focus Lock"
            checked={db.settings.focusLockDefaultEnabled === true}
            onChange={(event) => updateSettings({ focusLockDefaultEnabled: event.target.checked })}
          />
        </label>
        <label className="mt-3 block text-sm font-semibold">
          Default Focus Lock mode
          <Select
            className="mt-1"
            aria-label="Default Focus Lock mode"
            value={db.settings.focusLockDefaultMode === 'strict' ? 'strict' : 'accountability'}
            onChange={(event) => updateSettings({ focusLockDefaultMode: event.target.value as FocusLockMode })}
          >
            <option value="accountability">Accountability (counts switches and warns on return)</option>
            <option value="strict">Strict Regain ({STRICT_GRACE_SECONDS}s return grace, else Interrupted)</option>
          </Select>
        </label>
      </div>
    )}
  </>;
}
