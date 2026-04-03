import { env } from '../env';

const API_URL = env.NEXT_PUBLIC_API_URL;

interface ApiFetchOptions extends Omit<RequestInit, 'body'> {
  token?: string;
  body?: string;
}

export async function apiFetch<T>(
  path: string,
  options: ApiFetchOptions = {}
): Promise<T> {
  const { token, ...fetchOptions } = options;

  const res = await fetch(`${API_URL}${path}`, {
    ...fetchOptions,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...fetchOptions.headers,
    },
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({ message: res.statusText }));
    throw new Error((error as { message?: string }).message ?? `API error: ${res.status}`);
  }

  return res.json() as Promise<T>;
}
