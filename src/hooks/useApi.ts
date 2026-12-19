import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../services/api';

type Query = Record<string, string | number | boolean | undefined | null>;

/** Fetch JSON from the backend with loading / error state and manual refetch. */
export function useApi<T>(path: string | null, query?: Query) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(!!path);
  const key = path ? path + JSON.stringify(query || {}) : null;
  const ctrl = useRef<AbortController | null>(null);
  const queryRef = useRef(query);
  queryRef.current = query;

  const load = useCallback(async (silent = false) => {
    if (!path) return;
    ctrl.current?.abort();
    const c = new AbortController();
    ctrl.current = c;
    if (!silent) setLoading(true);
    try {
      const res = await api<T>(path, { query: queryRef.current, signal: c.signal });
      setData(res);
      setError(null);
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setError((e as Error).message);
    } finally {
      if (!c.signal.aborted) setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => { load(); return () => ctrl.current?.abort(); }, [load]);
  return { data, error, loading, refetch: load, setData };
}

/** Re-render every `ms` (used for "x seconds ago" and offline timers). */
export function useNow(ms = 1000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), ms); return () => clearInterval(id); }, [ms]);
  return now;
}
