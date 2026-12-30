import { useState, type KeyboardEvent } from 'react';
import { Bell, Lock, Plus, ShieldAlert, X } from 'lucide-react';
import { Button, Input } from '@/components/ui/Primitives';
import {
  DEFAULT_DISTRACTION_TAGS,
  loadCustomDistractionTags,
  MAX_CUSTOM_TAGS,
  saveCustomDistractionTags,
} from '@/services/pwaFocusLock';
import type { FocusLockMode } from '@/types/scheduler';
import { plainText } from '@/utils/plainText';
import { cn } from '@/utils/cn';

interface FocusLockSetupProps {
  grace: number;
  noPause: boolean;
  enabled: boolean;
  onEnabledChange: (enabled: boolean) => void;
  lockMode: FocusLockMode;
  onLockModeChange: (mode: FocusLockMode) => void;
  selectedDistractions: string[];
  onSelectedDistractionsChange: (tags: string[]) => void;
  disabled: boolean;
}

const modeOptions: Array<{
  id: FocusLockMode;
  label: string;
  description: string;
}> = [
  {
    id: 'accountability',
    label: 'Accountability',
    description: 'Counts app switches and away time, and warns when you return.',
  },
  {
    id: 'strict',
    label: 'Strict',
    description: 'Longer departures are logged as Interrupted without credit.',
  },
];

/**
 * Mobile-PWA-only setup panel for Strict Focus Lock mode and distraction pledges.
 */
export function FocusLockSetup({
  grace, noPause, enabled,
  onEnabledChange,
  lockMode,
  onLockModeChange,
  selectedDistractions,
  onSelectedDistractionsChange,
  disabled,
}: FocusLockSetupProps) {
  const [customTags, setCustomTags] = useState<string[]>(loadCustomDistractionTags);
  const [draftTag, setDraftTag] = useState('');
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    typeof Notification === 'undefined' ? 'unsupported' : Notification.permission,
  );

  const allTags = [...DEFAULT_DISTRACTION_TAGS, ...customTags];
  const customTagLimitReached = customTags.length >= MAX_CUSTOM_TAGS;
  const defaultSet = new Set<string>(DEFAULT_DISTRACTION_TAGS);

  const toggleTag = (tag: string) => {
    if (disabled) return;
    if (selectedDistractions.includes(tag)) {
      onSelectedDistractionsChange(selectedDistractions.filter((item) => item !== tag));
    } else {
      onSelectedDistractionsChange([...selectedDistractions, tag]);
    }
  };

  const addCustomTag = () => {
    if (disabled) return;
    const clean = plainText(draftTag).slice(0, 28);
    if (!clean) return;
    const existing = allTags.find((tag) => tag.toLowerCase() === clean.toLowerCase());
    if (existing) {
      if (!selectedDistractions.includes(existing)) {
        onSelectedDistractionsChange([...selectedDistractions, existing]);
      }
      setDraftTag('');
      return;
    }
    if (customTagLimitReached) return;
    const nextCustom = [...customTags, clean];
    setCustomTags(nextCustom);
    saveCustomDistractionTags(nextCustom);
    onSelectedDistractionsChange([...selectedDistractions, clean]);
    setDraftTag('');
  };

  const removeCustomTag = (tag: string) => {
    if (disabled) return;
    const nextCustom = customTags.filter((item) => item !== tag);
    setCustomTags(nextCustom);
    saveCustomDistractionTags(nextCustom);
    onSelectedDistractionsChange(selectedDistractions.filter((item) => item !== tag));
  };

  const handleTagKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    addCustomTag();
  };

  const requestNudgeAlerts = async () => {
    if (typeof Notification === 'undefined') return;
    try {
      const result = await Notification.requestPermission();
      setPermission(result);
    } catch {
      setPermission('denied');
    }
  };

  return (
    <div className="space-y-3 rounded-2xl border border-border-subtle bg-bg-elevated/70 p-3.5 text-left">
      <label className={cn('flex items-center justify-between gap-3', disabled ? 'cursor-not-allowed opacity-70' : 'cursor-pointer')}>
        <span className="flex min-w-0 items-start gap-2.5">
          <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-xl bg-success-bg text-success-text">
            <Lock size={15} aria-hidden="true" />
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-bold text-text-primary">Strict Focus Lock</span>
            <span className="block text-xs text-text-secondary">
              Detect leaving Scheduler.ai and get return reminders. Other apps stay accessible.
            </span>
          </span>
        </span>
        <input
          type="checkbox"
          role="switch"
          aria-label="Strict Focus Lock"
          disabled={disabled}
          checked={enabled}
          onChange={(event) => onEnabledChange(event.target.checked)}
          className="h-6 w-11 shrink-0 cursor-pointer accent-accent-primary disabled:cursor-not-allowed"
        />
      </label>

      {enabled && (
        <div className="space-y-3 border-t border-border-subtle pt-3">
          <fieldset>
            <legend className="text-xs font-bold text-text-primary">Focus Lock strictness</legend>
            <div className="mt-1.5 grid gap-2">
              {modeOptions.map((option) => {
                const active = lockMode === option.id;
                return (
                  <label
                    key={option.id}
                    className={cn(
                      'flex items-center gap-2 rounded-xl border px-3 py-2 transition-colors',
                      disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer',
                      active
                        ? 'border-accent-primary bg-success-bg/70 text-text-primary'
                        : 'border-border-subtle bg-bg-card text-text-secondary hover:text-text-primary',
                    )}
                  >
                    <input type="radio" name="focus-lock-mode" checked={active} disabled={disabled}
                      onChange={() => onLockModeChange(option.id)} className="accent-accent-primary" />
                    <span>
                      <span className="block text-xs font-bold text-text-primary">{option.label}</span>
                      <span className="mt-0.5 block text-[11px] leading-snug text-text-secondary">{option.id === 'strict' && `Return within ${grace}s. ${noPause ? 'Pausing is disabled. ' : ''}`}{option.description}</span>
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <div>
            <p className="text-xs font-bold text-text-primary">Distractions to avoid (optional pledge)</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5" role="group" aria-label="Distractions to avoid">
              {allTags.map((tag) => {
                const selected = selectedDistractions.includes(tag);
                const isCustom = !defaultSet.has(tag);
                return (
                  <span key={tag} className="inline-flex min-w-0 max-w-full items-center">
                    <button
                      type="button"
                      disabled={disabled}
                      aria-pressed={selected}
                      onClick={() => toggleTag(tag)}
                      className={cn(
                        'min-h-11 min-w-11 break-all border px-2.5 py-1 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60',
                        isCustom ? 'rounded-l-full border-r-0' : 'rounded-full',
                        selected
                          ? 'border-accent-primary bg-accent-primary text-bg-main dark:text-bg-main'
                          : 'border-border-subtle bg-bg-card text-text-secondary hover:text-text-primary',
                      )}
                    >
                      {tag}
                    </button>
                    {isCustom && (
                      <button
                        type="button"
                        disabled={disabled}
                        aria-label={`Remove ${tag}`}
                        onClick={() => removeCustomTag(tag)}
                        className={cn(
                          'grid min-h-11 w-11 shrink-0 place-items-center rounded-r-full border text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-60',
                          selected
                            ? 'border-accent-primary bg-accent-primary/90 text-bg-main'
                            : 'border-border-subtle bg-bg-card text-text-secondary hover:text-danger-text',
                        )}
                      >
                        <X size={12} aria-hidden="true" />
                      </button>
                    )}
                  </span>
                );
              })}
            </div>
            {!disabled && !customTagLimitReached && (
              <div className="mt-2 flex items-center gap-2">
                <Input
                  value={draftTag}
                  maxLength={28}
                  aria-label="Add custom distraction to avoid"
                  placeholder="Add app or site (e.g. Discord)"
                  onChange={(event) => setDraftTag(event.target.value)}
                  onKeyDown={handleTagKeyDown}
                  className="min-h-11 py-1 text-xs"
                />
                <Button type="button" size="sm" variant="outline" disabled={!draftTag.trim()} onClick={addCustomTag} className="min-h-11 shrink-0 rounded-xl">
                  <Plus size={14} aria-hidden="true" />
                  Add
                </Button>
              </div>
            )}
            {!disabled && customTagLimitReached && (
              <p className="mt-2 text-xs text-text-secondary">Remove a custom tag to add another.</p>
            )}
          </div>

          {permission === 'default' && !disabled && (
            <button
              type="button"
              onClick={() => void requestNudgeAlerts()}
              className="inline-flex min-h-11 items-center gap-1.5 text-xs font-semibold text-success-text underline"
            >
              <Bell size={13} aria-hidden="true" />
              Enable return nudge notifications
            </button>
          )}
          {permission === 'denied' && (
            <p className="flex items-start gap-1.5 text-[11px] text-text-secondary">
              <ShieldAlert size={13} className="mt-0.5 shrink-0 text-holiday-text" aria-hidden="true" />
              Notifications are blocked in browser settings — switch detection still works, without background alerts.
            </p>
          )}
          <p className="text-[11px] leading-snug text-text-secondary">
            Browser PWAs detect leaving this app; OS-level blocking of external apps requires a native Play Store / App Store build.
          </p>
        </div>
      )}
    </div>
  );
}
