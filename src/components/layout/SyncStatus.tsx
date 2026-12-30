import { Check, CloudOff, HardDrive, RefreshCw, TriangleAlert } from 'lucide-react';
import { useScheduler } from '@/store/SchedulerContext';

const states = {
  synced: { label: 'Synced', Icon: Check },
  saving: { label: 'Saving', Icon: RefreshCw },
  offline: { label: 'Offline', Icon: CloudOff },
  error: { label: 'Sync error', Icon: TriangleAlert },
  local: { label: 'Saved locally', Icon: HardDrive },
};

export function SyncStatus() {
  const { cloudSyncState, cloudStatus, retryCloudSync } = useScheduler();
  const { label, Icon } = states[cloudSyncState ?? 'local'];
  const retry = retryCloudSync && (cloudSyncState === 'error' || cloudSyncState === 'offline');
  const content = <><Icon size={16} aria-hidden="true" /><span className="sr-only xl:not-sr-only">{label}</span></>;
  const classes = 'inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-xl px-1.5 text-xs font-semibold text-text-secondary';
  return retry
    ? <button type="button" title={cloudStatus} aria-label={label + '. ' + (cloudStatus ?? '') + ' Retry sync'} onClick={retryCloudSync}
      className={classes + ' text-danger-text hover:bg-bg-elevated'}><span role="status" className="inline-flex items-center gap-1.5">{content}<span className="hidden sm:inline">Retry</span></span></button>
    : <span role="status" title={cloudStatus ?? label} className={classes}>{content}</span>;
}
