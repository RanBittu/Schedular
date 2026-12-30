import { useEffect, useState } from 'react';
import type { FocusLockMode } from '@/types/scheduler';
import { plainText } from '@/utils/plainText';

export const DEFAULT_DISTRACTION_TAGS = [
  'YouTube',
  'Instagram',
  'Reels / Shorts',
  'WhatsApp',
  'Games',
] as const;

export const STRICT_GRACE_SECONDS = 10;
export const GIVE_UP_HOLD_MS = 3000;
export const GIVE_UP_REASONS = [
  'Urgent break',
  'Opened another app',
  'Finished early',
] as const;

const CUSTOM_TAGS_KEY = 'scheduler_focus_lock_custom_tags_v1';
export const MAX_CUSTOM_TAGS = 12;

/**
 * Returns true when running inside an installed PWA standalone window.
 */
export function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  return window.matchMedia('(display-mode: standalone)').matches || nav.standalone === true;
}

/**
 * Returns true on mobile/touch devices (coarse pointer with mobile viewport, or mobile UA fallback).
 */
export function isMobileFocusDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const coarsePointer = window.matchMedia('(pointer: coarse)').matches;
  const mobileViewport = window.innerWidth < 1024;
  const mobileUa = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
  const desktopUaIPad = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  return (coarsePointer && mobileViewport) || mobileUa || desktopUaIPad;
}

/**
 * Focus Lock is scoped exclusively to installed Mobile PWAs.
 */
export function isMobileInstalledPwa(): boolean {
  return isStandalonePwa() && isMobileFocusDevice();
}

/**
 * Subscribes to display-mode, pointer, and viewport changes to detect Mobile PWA status reactively.
 */
export function useIsMobilePwa(): boolean {
  const [mobilePwa, setMobilePwa] = useState(isMobileInstalledPwa);

  useEffect(() => {
    const update = () => setMobilePwa(isMobileInstalledPwa());
    const standaloneQuery = window.matchMedia('(display-mode: standalone)');
    const coarseQuery = window.matchMedia('(pointer: coarse)');
    const viewportQuery = window.matchMedia('(max-width: 1023px)');
    standaloneQuery.addEventListener('change', update);
    coarseQuery.addEventListener('change', update);
    viewportQuery.addEventListener('change', update);
    window.addEventListener('resize', update);
    update();
    return () => {
      standaloneQuery.removeEventListener('change', update);
      coarseQuery.removeEventListener('change', update);
      viewportQuery.removeEventListener('change', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  return mobilePwa;
}

/**
 * Loads user-saved custom distraction tags from browser storage.
 */
export function loadCustomDistractionTags(): string[] {
  try {
    const raw = localStorage.getItem(CUSTOM_TAGS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const defaults = new Set(DEFAULT_DISTRACTION_TAGS.map((tag) => tag.toLowerCase()));
    const seen = new Set<string>();
    const result: string[] = [];
    for (const item of parsed) {
      if (typeof item !== 'string') continue;
      const clean = plainText(item).slice(0, 28);
      const key = clean.toLowerCase();
      if (!clean || defaults.has(key) || seen.has(key)) continue;
      seen.add(key);
      result.push(clean);
      if (result.length >= MAX_CUSTOM_TAGS) break;
    }
    return result;
  } catch {
    return [];
  }
}

/**
 * Persists custom distraction tags locally in browser storage.
 */
export function saveCustomDistractionTags(tags: string[]): void {
  try {
    localStorage.setItem(CUSTOM_TAGS_KEY, JSON.stringify(tags.slice(0, MAX_CUSTOM_TAGS)));
  } catch {
    // Ignore storage quota or private browsing errors.
  }
}

/**
 * Builds the immediate return-nudge notification message when the PWA moves to the background.
 */
export function buildFocusLockNudge(
  avoidedDistractions: string[],
  mode: FocusLockMode,
  graceSeconds = STRICT_GRACE_SECONDS,
): string {
  const list = avoidedDistractions.length ? avoidedDistractions.slice(0, 3).join(', ') : 'distractions';
  return mode === 'strict'
    ? `Return within ${graceSeconds}s and stick to your pledge to avoid ${list}.`
    : `Return to Scheduler.ai and stick to your pledge to avoid ${list}.`;
}

export const graceOptions = [5, 10, 20, 30] as const;
export type GraceSeconds = typeof graceOptions[number];
export function validGrace(value: unknown): value is GraceSeconds {
  return graceOptions.some((seconds) => seconds === value);
}

export function pulse(milliseconds: number) {
  try { navigator.vibrate?.(milliseconds); } catch { /* Optional device feedback. */ }
}
