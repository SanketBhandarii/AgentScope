export async function api<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(
    '/api/backend/' + path,
    body === undefined
      ? { cache: 'no-store' }
      : {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        },
  );
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) {
    const detail = data?.detail;
    throw new Error(
      typeof detail === 'string'
        ? detail
        : detail
          ? JSON.stringify(detail)
          : 'Backend unavailable. Check the API and retry.',
    );
  }
  return data;
}

export const message = (e: unknown) => (e instanceof Error ? e.message : 'Request failed');
export const duration = (n: number | null) =>
  n == null ? 'Unknown' : n < 1000 ? n + ' ms' : (n / 1000).toFixed(2) + ' s';
export const money = (n: number | null) => (n == null ? 'Unknown' : '$' + Number(n.toPrecision(5)));
export const label = (s: string) => s.replaceAll('_', ' ');
export type Inspect = (id: string, step?: string) => void;
