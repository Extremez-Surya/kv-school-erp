import AsyncStorage from "@react-native-async-storage/async-storage";
import type { AuthUserSummary } from "@kv/shared";

// Uses EXPO_PUBLIC_API_URL if set; defaults to your local LAN API for Expo Go
const API_BASE =
  process.env.EXPO_PUBLIC_API_URL ?? "http://192.168.1.7:4000/api/v1";

const SESSION_KEY = "kv_mobile_session";
const OFFLINE_QUEUE_KEY = "kv_mobile_offline_attendance";

export interface MobileSession {
  accessToken: string;
  refreshToken: string;
  user: AuthUserSummary;
}

export interface OfflineAttendancePayload {
  sectionId: string;
  date: string;
  records: {
    studentEnrollmentId: string;
    status: "PRESENT" | "ABSENT" | "LATE" | "HALF_DAY";
  }[];
  queuedAt: string;
}

export async function saveMobileSession(session: MobileSession): Promise<void> {
  await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export async function getMobileSession(): Promise<MobileSession | null> {
  const raw = await AsyncStorage.getItem(SESSION_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as MobileSession;
  } catch {
    return null;
  }
}

export async function clearMobileSession(): Promise<void> {
  await AsyncStorage.removeItem(SESSION_KEY);
}

export async function mobileApiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const session = await getMobileSession();
  const headers: Record<string, string> = {
    ...(options.body ? { "Content-Type": "application/json" } : {}),
    ...(options.headers as Record<string, string> | undefined),
  };

  if (session?.accessToken) {
    headers.Authorization = `Bearer ${session.accessToken}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.message || body.error || `HTTP ${res.status}`);
  }

  return (await res.json()) as T;
}

export async function queueOfflineAttendance(
  payload: OfflineAttendancePayload
): Promise<void> {
  const raw = await AsyncStorage.getItem(OFFLINE_QUEUE_KEY);
  const existing: OfflineAttendancePayload[] = raw ? JSON.parse(raw) : [];
  existing.push(payload);
  await AsyncStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(existing));
}

export async function syncOfflineAttendance(): Promise<number> {
  const raw = await AsyncStorage.getItem(OFFLINE_QUEUE_KEY);
  if (!raw) return 0;

  const queue: OfflineAttendancePayload[] = JSON.parse(raw);
  if (queue.length === 0) return 0;

  const remaining: OfflineAttendancePayload[] = [];
  let synced = 0;

  for (const item of queue) {
    try {
      await mobileApiFetch("/attendance/mark", {
        method: "POST",
        body: JSON.stringify({
          sectionId: item.sectionId,
          date: item.date,
          records: item.records,
        }),
      });
      synced++;
    } catch {
      remaining.push(item);
    }
  }

  await AsyncStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(remaining));
  return synced;
}
