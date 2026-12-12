const categoryWords = {
  Added: ['feat', 'feature', 'features', 'add', 'added', 'introduce', 'enable', 'new'],
  Updated: ['update', 'updated', 'change', 'changed', 'changes', 'enhancements', 'improvements',
    'improved', 'ui', 'ux', 'style', 'perf', 'improve', 'simplify', 'polish', 'optimize',
    'speed', 'refine', 'rename', 'move', 'align', 'highlight', 'show'],
  Fixed: ['fix', 'fixed', 'fixes', 'bug fixes', 'repair', 'resolve', 'restore', 'correct'],
  Removed: ['remove', 'removed', 'removals', 'delete', 'drop'],
  Deprecated: ['deprecate', 'deprecated', 'deprecations'],
  Security: ['security', 'harden'],
  Documentation: ['docs', 'document', 'documentation'],
  Maintenance: ['maintenance', 'refactor', 'chore', 'build', 'ci', 'test'],
} as const;

type ChangeCategory = keyof typeof categoryWords;

const categories = Object.keys(categoryWords) as ChangeCategory[];
const categoryByWord = new Map<string, ChangeCategory>(categories.flatMap((category) =>
  categoryWords[category].map((word) => [word, category] as const)));
const prefixPattern = /^([a-z]+(?: [a-z]+)?)(?:\([^)]+\))?!?:\s*/i;
const listMarker = /^(?:[-*+•]|\d+[.)])\s+(?:\[[ xX]\]\s+)?/;
const trailer = /^(?:co-authored-by|signed-off-by|reviewed-by|acked-by|tested-by):\s/i;

function categoryForLabel(label: string) {
  return categoryByWord.get(label.toLowerCase());
}

function categoryForAction(text: string) {
  return categoryForLabel(/^[a-z]+\b/i.exec(text)?.[0] ?? '');
}

function categoryForPrefix(text: string) {
  const prefix = prefixPattern.exec(text);
  return prefix && categoryForLabel(prefix[1]) ? prefix : null;
}

export function commitChangeCategory(title: string): ChangeCategory {
  const prefix = categoryForPrefix(title);
  return (prefix ? categoryForLabel(prefix[1]) : categoryForAction(title)) ?? 'Updated';
}

export function groupCommitChanges(title: string, body: string) {
  const groups = new Map<ChangeCategory, string[]>();
  const defaultCategory = commitChangeCategory(title);
  let section: ChangeCategory | undefined;
  let entry: { category: ChangeCategory; lines: string[] } | undefined;

  function saveEntry() {
    if (!entry) return;
    const { category, lines } = entry;
    const items = groups.get(category) ?? [];
    items.push(lines.join('\n'));
    groups.set(category, items);
    entry = undefined;
  }

  for (const rawLine of body.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || trailer.test(line)) {
      saveEntry();
      continue;
    }

    const marker = listMarker.exec(line);
    const content = line.slice(marker?.[0].length ?? 0);
    const headingLabel = content.replace(/^#{1,6}\s+/, '').replace(/[*_]/g, '').replace(/:$/, '').trim();
    const heading = !marker && categoryForLabel(headingLabel);
    if (heading) {
      saveEntry();
      section = heading;
      continue;
    }

    const prefix = categoryForPrefix(content);
    const action = categoryForAction(content);
    if (marker || prefix || !entry || (action && !section && !/^\s/.test(rawLine))) {
      saveEntry();
      entry = {
        category: (prefix ? categoryForLabel(prefix[1]) : section ?? action) ?? defaultCategory,
        lines: [prefix ? content.slice(prefix[0].length) || content : content],
      };
    } else {
      entry.lines.push(content);
    }
  }
  saveEntry();

  if (groups.size === 0) {
    const prefix = categoryForPrefix(title);
    groups.set(defaultCategory, [prefix ? title.slice(prefix[0].length) || title : title]);
  }

  return categories.flatMap((category) => {
    const items = groups.get(category);
    return items ? [{ category, items }] : [];
  });
}
