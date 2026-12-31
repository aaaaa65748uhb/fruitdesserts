import { keepPreviousData, QueryClient, useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useRef, useState } from 'react';
import type { Me } from '../../shared/types.ts';
import { toast } from './toast.tsx';

export class ApiError extends Error {
  code: string;
  status: number;
  data: any;
  constructor(status: number, data: any) {
    super(data?.message ?? 'משהו השתבש. אפשר לנסות שוב.');
    this.status = status;
    this.code = data?.error ?? 'error';
    this.data = data;
  }
}

const OFFLINE = 'אין חיבור לשרת. כדאי לבדוק את האינטרנט ולנסות שוב.';

export async function api<T = any>(method: string, url: string, body?: unknown): Promise<T> {
  // Written out, so the ordinary build leaves the phone's engine out.
  if (import.meta.env.MODE === 'phone') {
    const { handle } = await import('./phone/local.ts');
    const r = await handle(method, url, body);
    if (r.status !== 200) throw new ApiError(r.status, r.data);
    return r.data as T;
  }
  let res: Response;
  try {
    res = await fetch(url, {
      method,
      headers: { 'x-lessonly': '1', ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  } catch {
    throw new ApiError(0, { error: 'offline', message: OFFLINE });
  }
  const data = await res.json().catch(() => null);
  if (res.status === 401 && data?.error === 'signed_out') client.setQueryData(['/api/me'], null);
  if (!res.ok) throw new ApiError(res.status, data ?? { message: OFFLINE });
  return data as T;
}

export const client = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: ({ queryKey }) => api('GET', queryKey[0] as string),
      staleTime: 10_000,
      // The phone edition has nothing to wait for when there is no internet.
      networkMode: import.meta.env.MODE === 'phone' ? 'always' : 'online',
      retry: (n, e) => n < 2 && !(e instanceof ApiError && e.status >= 400 && e.status < 500),
    },
  },
});

/** Reads from the server. The previous result stays on screen while filters change. */
export const useApi = <T,>(url: string | null, keep = false) =>
  useQuery<T, ApiError>({ queryKey: [url], enabled: url !== null, placeholderData: keep ? (keepPreviousData as any) : undefined });

export const MeContext = createContext<Me>(null!);
export const useMe = () => useContext(MeContext);

/** Runs one change: blocks double presses, refreshes every screen, reports failures. */
export function useSave() {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const run = useCallback(async <T = any>(method: string, url: string, body?: unknown, onError?: (e: ApiError) => boolean): Promise<T | null> => {
    if (lock.current) return null;
    lock.current = true;
    setBusy(true);
    try {
      const out = await api<T>(method, url, body ?? (method === 'GET' || method === 'DELETE' ? undefined : {}));
      const fresh = qc.invalidateQueries({ predicate: (q) => q.queryKey[0] !== '/api/me' || url.startsWith('/api/me') });
      // After deleting, the open form has nothing left to load; let it close at once.
      if (method !== 'DELETE') await fresh;
      return out ?? ({} as T);
    } catch (e) {
      const err = e instanceof ApiError ? e : new ApiError(0, null);
      if (!onError?.(err)) toast(err.message, { bad: true });
      return null;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }, [qc]);
  return [run, busy] as const;
}

/** crypto.randomUUID is missing on plain-http addresses. */
export const newRef = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
