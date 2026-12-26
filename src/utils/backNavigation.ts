type BackHandler = () => void;

type BackEntry = {
  id: string;
  handler: BackHandler;
};

const entries: BackEntry[] = [];
let listening = false;
let patched = false;
let internalHistoryWrite = false;
let lastPushedState: Record<string, unknown> | null = null;
let routeBackHandler: ((event: PopStateEvent) => void) | null = null;

function installHistoryTracking() {
  if (patched || typeof window === 'undefined') return;
  patched = true;
  const nativePushState = window.history.pushState.bind(window.history);
  const nativeReplaceState = window.history.replaceState.bind(window.history);

  window.history.pushState = ((state: unknown, unused: string, url?: string | URL | null) => {
    let nextState = state;
    if (!internalHistoryWrite && state && typeof state === 'object') {
      const clean = { ...(state as Record<string, unknown>) };
      delete clean.__mmbBackEntry;
      nextState = clean;
    }
    nativePushState(nextState, unused, url);
    lastPushedState = nextState as Record<string, unknown> | null;
  }) as History['pushState'];

  window.history.replaceState = ((state: unknown, unused: string, url?: string | URL | null) => {
    let nextState = state;
    if (!internalHistoryWrite && state && typeof state === 'object') {
      const clean = { ...(state as Record<string, unknown>) };
      delete clean.__mmbBackEntry;
      nextState = clean;
    }
    nativeReplaceState(nextState, unused, url);
    lastPushedState = nextState as Record<string, unknown> | null;
  }) as History['replaceState'];

  lastPushedState = window.history.state as Record<string, unknown> | null;
}

function handlePopState(event: PopStateEvent) {
  const poppedState = lastPushedState;
  lastPushedState = event.state as Record<string, unknown> | null;
  const id = poppedState?.__mmbBackEntry;
  if (typeof id !== 'string') {
    routeBackHandler?.(event);
    return;
  }

  const index = entries.map((entry) => entry.id).lastIndexOf(id);
  if (index < 0) {
    routeBackHandler?.(event);
    return;
  }
  const [entry] = entries.splice(index, 1);
  entry.handler();
  event.stopImmediatePropagation();
}

function ensureListener() {
  if (listening || typeof window === 'undefined') return;
  installHistoryTracking();
  window.addEventListener('popstate', handlePopState, true);
  listening = true;
}

/** Central owner for transient UI history entries. */
export function pushBackEntry(id: string, handler: BackHandler): void {
  if (typeof window === 'undefined') return;
  ensureListener();
  if (entries.some((entry) => entry.id === id)) return;
  entries.push({ id, handler });
  internalHistoryWrite = true;
  try {
    window.history.pushState(
      { ...(window.history.state || {}), __mmbBackEntry: id },
      '',
      window.location.href
    );
  } finally {
    internalHistoryWrite = false;
  }
}

export function closeBackEntry(id: string, fallback?: BackHandler): void {
  if (typeof window === 'undefined') {
    fallback?.();
    return;
  }
  const top = entries[entries.length - 1];
  if (top?.id === id && (lastPushedState as Record<string, unknown> | null)?.__mmbBackEntry === id) {
    window.history.back();
    return;
  }
  const index = entries.map((entry) => entry.id).lastIndexOf(id);
  if (index >= 0) entries.splice(index, 1);
  fallback?.();
}

export function removeBackEntry(id: string): void {
  const index = entries.map((entry) => entry.id).lastIndexOf(id);
  if (index >= 0) entries.splice(index, 1);
}

/** Register the app's route-level fallback with the same central popstate owner. */
export function setRouteBackHandler(handler: ((event: PopStateEvent) => void) | null): void {
  routeBackHandler = handler;
  if (typeof window !== 'undefined') ensureListener();
}

/** Change the purpose of the current top entry without adding another history step. */
export function replaceBackEntry(currentId: string, nextId: string, handler: BackHandler): void {
  if (typeof window === 'undefined') return;
  ensureListener();
  const top = entries[entries.length - 1];
  if (top?.id !== currentId || lastPushedState?.__mmbBackEntry !== currentId) {
    pushBackEntry(nextId, handler);
    return;
  }
  entries[entries.length - 1] = { id: nextId, handler };
  internalHistoryWrite = true;
  try {
    window.history.replaceState(
      { ...(window.history.state || {}), __mmbBackEntry: nextId },
      '',
      window.location.href
    );
  } finally {
    internalHistoryWrite = false;
  }
}

/** Request a single Back step through the shared navigation owner. */
export function goBack(): void {
  if (typeof window !== 'undefined') window.history.back();
}
