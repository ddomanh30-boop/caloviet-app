import AsyncStorage from '@react-native-async-storage/async-storage';
import { AuthUser, SubscriptionPlan } from '../types';

const AUTH_STORAGE_KEY = '@caloviet/auth_v1';

export interface StoredAuthSession {
  token: string;
  user: AuthUser;
}

export async function loadStoredAuth(): Promise<StoredAuthSession | null> {
  try {
    const raw = await AsyncStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.token && parsed?.user?.id) {
      return parsed as StoredAuthSession;
    }
    return null;
  } catch {
    return null;
  }
}

export async function saveStoredAuth(session: StoredAuthSession | null): Promise<void> {
  try {
    if (!session) {
      await AsyncStorage.removeItem(AUTH_STORAGE_KEY);
    } else {
      await AsyncStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));
    }
  } catch {
    // ignore storage errors
  }
}

function cleanBaseUrl(url: string): string {
  return String(url || '').trim().replace(/\/+$/, '');
}

async function authFetch<T>(
  baseUrl: string,
  endpoint: string,
  options: { method?: string; body?: Record<string, unknown>; token?: string } = {}
): Promise<{ ok: boolean; data?: T; error?: string; status?: number }> {
  const base = cleanBaseUrl(baseUrl);
  if (!base) {
    return { ok: false, error: 'Chưa kết nối được máy chủ. Vui lòng thử lại sau.' };
  }
  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (options.token) {
      headers.Authorization = `Bearer ${options.token}`;
    }
    const resp = await fetch(`${base}${endpoint}`, {
      method: options.method || 'GET',
      headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
    const json = await resp.json().catch(() => ({}));
    if (!resp.ok || json?.ok === false) {
      return {
        ok: false,
        status: resp.status,
        error: json?.error || `Lỗi máy chủ (${resp.status}).`,
      };
    }
    return { ok: true, status: resp.status, data: json as T };
  } catch {
    return {
      ok: false,
      error: 'Không thể kết nối máy chủ. Kiểm tra mạng internet rồi thử lại nhé.',
    };
  }
}

export async function apiRegister(
  baseUrl: string,
  payload: { name: string; email: string; password: string }
) {
  return authFetch<{ ok: true; token: string; user: AuthUser }>(
    baseUrl,
    '/api/auth/register',
    { method: 'POST', body: payload }
  );
}

export async function apiLogin(
  baseUrl: string,
  payload: { email: string; password: string }
) {
  return authFetch<{ ok: true; token: string; user: AuthUser }>(
    baseUrl,
    '/api/auth/login',
    { method: 'POST', body: payload }
  );
}

export async function apiFetchMe(baseUrl: string, token: string) {
  return authFetch<{ ok: true; user: AuthUser }>(baseUrl, '/api/auth/me', {
    method: 'GET',
    token,
  });
}

export function isUserPro(user: AuthUser | null): boolean {
  if (!user?.subscription) return false;
  return user.subscription.plan !== 'free' && user.subscription.status === 'active';
}

export function getPlanDisplayLabel(plan: SubscriptionPlan, status?: string): string {
  if (status === 'expired' && plan !== 'free') return 'Hết hạn Pro';
  switch (plan) {
    case 'monthly':
      return 'Pro · Gói Tháng';
    case 'yearly':
      return 'Pro · Gói Năm';
    case 'lifetime':
      return 'Pro · Trọn đời';
    default:
      return 'Gói Miễn phí';
  }
}

export function formatExpiryVi(iso: string | null): string {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleDateString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}
