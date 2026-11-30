export function mailHeaders() {
  const token = typeof window !== 'undefined' ? localStorage.getItem('accessToken') : null;
  return { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) };
}
export async function mailApi(path: string, init?: RequestInit) {
  const response = await fetch(`/api/admin/${path}`, { ...init, headers: { ...mailHeaders(), ...init?.headers }, cache: 'no-store' });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || 'This request could not be completed.');
  return data;
}
