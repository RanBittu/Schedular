export interface GitHubCommit {
  sha: string;
  message: string;
  date: string;
}

export async function fetchGitHubCommits(owner: string, repo: string, signal: AbortSignal, token?: string): Promise<GitHubCommit[]> {
  const response = await fetch(
    `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/commits?per_page=30`,
    {
      headers: {
        Accept: 'application/vnd.github+json',
        ...(token ? { Authorization: 'Bearer ' + token } : {}),
      },
      signal,
    },
  );
  if (response.status === 429 || (response.status === 403 &&
      (response.headers.get('X-RateLimit-Remaining') === '0' || response.headers.has('Retry-After')))) {
    throw new Error('GitHub has temporarily limited requests.');
  }
  if (!response.ok) throw new Error('GitHub commit history is unavailable.');
  const entries: {
    sha: string;
    commit: { message: string; committer: { date: string } };
  }[] = await response.json();
  return entries.map(({ sha, commit }) => ({ sha, message: commit.message, date: commit.committer.date }));
}
