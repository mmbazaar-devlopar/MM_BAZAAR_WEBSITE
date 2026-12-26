type BackHandler = () => void;

type BackEntry = {
  id: string;
  handler: BackHandler;
};

const entries: BackEntry[] = [];
let listening = false;

function handlePopState(event: PopStateEvent) {
  const entry = entries.pop();
  if (!entry) return;
  entry.handler();
  event.stopImmediatePropagation();
}

function ensureListener() {
  if (listening || typeof window === 'undefined') return;
  window.addEventListener('popstate', handlePopState, true);
  listening = true;
}

/**
 * The single browser/device Back stack used by transient UI layers.
 * Each pushed entry has one owner and one close callback. The owning UI
 * must unregister on unmount; browser Back consumes exactly one top entry.
 */
export function pushBackEntry(id: string, handler: BackHandler): void {
  if (typeof window === 'undefined') return;
  ensureListener();
  const existing = entries.findIndex((entry) => entry.id === id);
  if (existing >= 0) entries.splice(existing, 1);
  entries.push({ id, handler });
  window.history.pushState(
    { ...(window.history.state || {}), __mmbBackEntry: id },
    '',
    window.location.href
  );
}

export function closeBackEntry(id: string, fallback?: BackHandler): void {
  if (typeof window === 'undefined') {
    fallback?.();
    return;
  }
  const top = entries[entries.length - 1];
  if (top?.id === id) {
    window.history.back();
    return;
  }
  const index = entries.findIndex((entry) => entry.id === id);
  if (index >= 0) entries.splice(index, 1);
  fallback?.();
}

export function removeBackEntry(id: string): void {
  const index = entries.findIndex((entry) => entry.id === id);
  if (index >= 0) entries.splice(index, 1);
}

export function hasBackEntry(id: string): boolean {
  return entries.some((entry) => entry.id === id);
}
