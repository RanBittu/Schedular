import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import { Button, Modal } from '@/components/ui/Primitives';
import { commitChangeCategory, groupCommitChanges } from '@/services/commitChanges';
import { fetchGitHubCommits, type GitHubCommit } from '@/services/githubCommits';
import './appChangesLog.css';

const owner = import.meta.env.VITE_GITHUB_OWNER;
const repo = import.meta.env.VITE_GITHUB_REPO;
const repository = `https://github.com/${owner}/${repo}`;
const cacheKey = `scheduler:changelog:${owner}/${repo}`;
const refreshInterval = 2 * 60 * 1000;
const timestampFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

function readCommits(): GitHubCommit[] {
  try {
    const cached = JSON.parse(localStorage.getItem(cacheKey) ?? 'null');
    if (Array.isArray(cached) && cached.length && cached.every((entry) =>
      typeof entry?.sha === 'string' && /^[a-f0-9]{40}$/i.test(entry.sha) &&
      typeof entry.message === 'string' && Number.isFinite(Date.parse(entry.date)))) {
      const snapshot = __SCHEDULER_COMMIT_SNAPSHOT__;
      if (!snapshot.length || Date.parse(cached[0].date) >= Date.parse(snapshot[0].date)) return cached;
    }
  } catch { /* Use the build snapshot if browser storage is unavailable. */ }
  return __SCHEDULER_COMMIT_SNAPSHOT__;
}

export default function AppChangesLog({ onClose }: { onClose: () => void }) {
  const [commits, setCommits] = useState(readCommits);
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const timelineId = useId();
  const detailsId = useId();
  const scrollRef = useRef<HTMLDivElement>(null);
  const detailsHeadingRef = useRef<HTMLHeadingElement>(null);
  const [selectedSha, setSelectedSha] = useState<string>();
  const selectionIndexRef = useRef(0);

  useEffect(() => {
    let active = true;
    let request: AbortController | undefined;
    let retryTimer: number | undefined;
    let nextRefreshAt = 0;

    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible' && Date.now() >= nextRefreshAt) void loadCommits();
    };

    async function loadCommits() {
      if (request) return;
      window.clearTimeout(retryTimer);
      const controller = new AbortController();
      request = controller;
      const timeout = window.setTimeout(() => controller.abort(), 8000);
      setLoading(true);

      try {
        const latest = await fetchGitHubCommits(owner, repo, controller.signal);
        if (!active) return;
        setCommits(latest);
        setError('');
        try { localStorage.setItem(cacheKey, JSON.stringify(latest)); } catch { /* Caching is optional. */ }
      } catch (cause) {
        if (!active) return;
        setError(controller.signal.aborted ? 'The GitHub request timed out.'
          : cause instanceof TypeError ? 'GitHub could not be reached.'
            : cause instanceof Error ? cause.message : 'GitHub commit history is unavailable.');
      } finally {
        window.clearTimeout(timeout);
        request = undefined;
        if (active) {
          setLoading(false);
          nextRefreshAt = Date.now() + refreshInterval;
          retryTimer = window.setTimeout(() => {
            if (document.visibilityState === 'visible') void loadCommits();
          }, refreshInterval);
        }
      }
    }

    void loadCommits();
    document.addEventListener('visibilitychange', refreshWhenVisible);
    return () => {
      active = false;
      window.clearTimeout(retryTimer);
      request?.abort();
      document.removeEventListener('visibilitychange', refreshWhenVisible);
    };
  }, [refresh]);

  const timeline = useMemo(() =>
    [...commits].sort((a, b) => Date.parse(b.date) - Date.parse(a.date)), [commits]);
  const lastIndex = timeline.length - 1;
  const selectedIndex = Math.max(0, timeline.findIndex(({ sha }) => sha === selectedSha));
  const selectedCommit = timeline[selectedIndex];
  const changeGroups = useMemo(() => {
    if (!selectedCommit) return [];
    const [title, ...lines] = selectedCommit.message.split(/\r?\n/);
    return groupCommitChanges(title, lines.join('\n'));
  }, [selectedCommit]);

  useLayoutEffect(() => {
    selectionIndexRef.current = selectedIndex;
  }, [selectedIndex]);

  useLayoutEffect(() => {
    const scroller = scrollRef.current;
    if (!scroller) return;

    const alignSelection = () => {
      const distance = scroller.scrollWidth - scroller.clientWidth;
      if (lastIndex > 0 && distance > lastIndex) {
        scroller.scrollTo({ left: distance * selectionIndexRef.current / lastIndex, behavior: 'instant' });
      }
    };
    const updateSelection = () => {
      const distance = scroller.scrollWidth - scroller.clientWidth;
      if (distance <= lastIndex) return;
      // Spread selection across the scroll range so the last visible card is reachable at the end.
      const progress = Math.max(0, Math.min(1, scroller.scrollLeft / distance));
      const index = Math.round(progress * lastIndex);
      if (index === selectionIndexRef.current) return;
      selectionIndexRef.current = index;
      setSelectedSha(timeline[index].sha);
    };

    alignSelection();
    const observer = new ResizeObserver(alignSelection);
    observer.observe(scroller);
    scroller.addEventListener('scroll', updateSelection, { passive: true });
    return () => {
      observer.disconnect();
      scroller.removeEventListener('scroll', updateSelection);
    };
  }, [timeline, lastIndex]);

  function selectCommit(index: number, revealDetails = false) {
    const scroller = scrollRef.current;
    const commit = timeline[index];
    if (!scroller || !commit) return;
    selectionIndexRef.current = index;
    setSelectedSha(commit.sha);
    const distance = scroller.scrollWidth - scroller.clientWidth;
    if (lastIndex > 0 && distance > lastIndex) {
      scroller.scrollTo({ left: distance * index / lastIndex, behavior: 'instant' });
    }
    if (revealDetails) detailsHeadingRef.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  return <Modal open title="App Changes Log" subtitle={`v${__SCHEDULER_VERSION__} · ${owner}/${repo}`} maxWidthClass="max-w-5xl" onClose={onClose}>
    <div className="mb-4 flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
      <a href={repository} target="_blank" rel="noreferrer" className="text-sm font-semibold underline underline-offset-4">Repository</a>
      <div className="ml-auto flex items-center gap-2">
        <Button size="sm" variant="outline" disabled={loading} onClick={() => { setLoading(true); setError(''); setRefresh((count) => count + 1); }}>
          <RefreshCw size={15} className={loading ? 'motion-safe:animate-spin' : undefined} /> Refresh
        </Button>
        {lastIndex > 0 && <div role="group" aria-label="Timeline navigation" className="flex">
          <Button size="sm" variant="ghost" disabled={selectedIndex === 0} aria-label="Newer commits"
            aria-controls={timelineId} onClick={() => selectCommit(selectedIndex - 1)}>
            <ChevronLeft size={19} aria-hidden="true" />
          </Button>
          <Button size="sm" variant="ghost" disabled={selectedIndex >= lastIndex} aria-label="Older commits"
            aria-controls={timelineId} onClick={() => selectCommit(selectedIndex + 1)}>
            <ChevronRight size={19} aria-hidden="true" />
          </Button>
        </div>}
      </div>
    </div>
    {loading && <p className="mb-2 text-xs text-text-secondary" role="status">Checking GitHub for updates…</p>}
    {error && <p className="mb-4 rounded-xl border border-border-subtle bg-holiday-bg p-3 text-sm text-holiday-text" role="status">
      {error} {commits.length > 0 && 'Showing saved commits.'}
    </p>}
    {loading && !commits.length && <div className="changes-timeline changes-timeline-placeholder" aria-hidden="true">
      {[1, 2, 3, 4].map((card) => <div key={card} className="changes-timeline-card motion-safe:animate-pulse" />)}
    </div>}
    {!loading && !commits.length && <p className="rounded-xl border border-dashed border-border-subtle p-4 text-sm text-text-secondary">No commits to show. Try refreshing when GitHub is reachable.</p>}
    {timeline.length > 0 && <div ref={scrollRef} id={timelineId} className="changes-timeline-scroll"
      role="region" aria-label="Commit timeline" tabIndex={0}>
      <ol className="changes-timeline" role="list" aria-label="Updates, newest first">
        {timeline.map(({ sha, message, date }, index) => {
          const [title] = message.split(/\r?\n/, 1);
          const category = commitChangeCategory(title);
          const shortSha = sha.slice(0, 7);
          const selected = index === selectedIndex;

          return <li key={sha} className="changes-timeline-entry" data-selected={selected}>
            <button type="button" className="changes-timeline-card" data-category={category}
              aria-current={selected ? 'step' : undefined} aria-controls={detailsId}
              onClick={() => selectCommit(index, true)}>
              <span className="changes-timeline-category">{category}</span>
              <span className="block text-sm font-bold [overflow-wrap:anywhere]">{title}</span>
            </button>
            <div className="changes-timeline-marker">
              <button type="button" className="changes-timeline-node" aria-label={`Details for ${title} (${shortSha})`}
                aria-current={selected ? 'step' : undefined} aria-controls={detailsId}
                onClick={() => selectCommit(index, true)} />
            </div>
            <div className="changes-timeline-meta">
              <time dateTime={date}>{timestampFormat.format(new Date(date))}</time>
              <a href={repository + '/commit/' + sha} target="_blank" rel="noreferrer"
                aria-label={`View commit ${shortSha} on GitHub`} className="changes-timeline-commit">{shortSha}</a>
            </div>
          </li>;
        })}
      </ol>
    </div>}
    {selectedCommit && <section id={detailsId} className="changes-details" aria-labelledby={detailsId + '-title'}>
        <div className="changes-details-header">
          <h4 id={detailsId + '-title'} ref={detailsHeadingRef} className="text-base font-bold">Commit details</h4>
          <a href={repository + '/commit/' + selectedCommit.sha} target="_blank" rel="noreferrer"
            aria-label={`View commit ${selectedCommit.sha.slice(0, 7)} on GitHub`}
            className="changes-timeline-commit">{selectedCommit.sha.slice(0, 7)}</a>
        </div>
        <div className="changes-details-groups">
          {changeGroups.map(({ category, items }) => <div key={category} className="changes-details-group"
            data-category={category}>
            <h5 className="changes-timeline-category">{category}</h5>
            <ul className="changes-details-list">
              {items.map((item, index) => <li key={index}>{item}</li>)}
            </ul>
          </div>)}
        </div>
    </section>}
  </Modal>;
}
