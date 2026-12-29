import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { ExerciseEntry, MealEntry } from '../types';

const HEALTH_PREFS_KEY = '@caloviet/health_sync_prefs_v1';

export interface HealthSyncPrefs {
  connected: boolean;
  lastSyncedAt: string | null;
  todaySteps: number;
  todayActiveCalories: number;
  latestWeightKg: number | null;
}

export const DEFAULT_HEALTH_PREFS: HealthSyncPrefs = {
  connected: false,
  lastSyncedAt: null,
  todaySteps: 0,
  todayActiveCalories: 0,
  latestWeightKg: null,
};

export interface HealthAvailability {
  supported: boolean;
  reason?: string;
}

function getHealthConnectModule(): any | null {
  if (Platform.OS !== 'android') return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('react-native-health-connect');
  } catch {
    return null;
  }
}

export async function loadHealthSyncPrefs(): Promise<HealthSyncPrefs> {
  try {
    const raw = await AsyncStorage.getItem(HEALTH_PREFS_KEY);
    if (!raw) return DEFAULT_HEALTH_PREFS;
    return { ...DEFAULT_HEALTH_PREFS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_HEALTH_PREFS;
  }
}

export async function saveHealthSyncPrefs(prefs: HealthSyncPrefs): Promise<void> {
  try {
    await AsyncStorage.setItem(HEALTH_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage errors
  }
}

export function getHealthSyncAvailability(): HealthAvailability {
  if (Platform.OS === 'web') {
    return {
      supported: false,
      reason: 'Đồng bộ sức khỏe (Health Connect) chạy trên ứng dụng Android. Apple Health sẽ có ở bản iOS trên App Store.',
    };
  }
  if (Platform.OS === 'ios') {
    return {
      supported: false,
      reason: 'Phiên bản hiện tại hỗ trợ Google Health Connect (Android). Apple HealthKit sẽ được bổ sung ở bản iOS tiếp theo.',
    };
  }
  const mod = getHealthConnectModule();
  if (!mod || typeof mod.initialize !== 'function') {
    return {
      supported: false,
      reason: 'Tính năng Health Connect yêu cầu cài bản .apk / CH Play native (không chạy trong Expo Go).',
    };
  }
  return { supported: true };
}

export interface HealthSyncResult {
  ok: boolean;
  message: string;
  prefs: HealthSyncPrefs;
  todaySteps: number;
  todayActiveCalories: number;
  latestWeightKg: number | null;
}

export async function connectAndSyncHealthConnect(
  currentPrefs: HealthSyncPrefs
): Promise<HealthSyncResult> {
  const avail = getHealthSyncAvailability();
  if (!avail.supported) {
    return {
      ok: false,
      message: avail.reason || 'Thiết bị hiện tại chưa hỗ trợ Health Connect.',
      prefs: currentPrefs,
      todaySteps: currentPrefs.todaySteps,
      todayActiveCalories: currentPrefs.todayActiveCalories,
      latestWeightKg: currentPrefs.latestWeightKg,
    };
  }

  const HC = getHealthConnectModule();
  try {
    const initialized = await HC.initialize();
    if (!initialized) {
      return {
        ok: false,
        message: 'Hãy cài hoặc bật ứng dụng "Health Connect" từ CH Play trên điện thoại Android của bạn.',
        prefs: currentPrefs,
        todaySteps: currentPrefs.todaySteps,
        todayActiveCalories: currentPrefs.todayActiveCalories,
        latestWeightKg: currentPrefs.latestWeightKg,
      };
    }

    await HC.requestPermission([
      { accessType: 'read', recordType: 'Steps' },
      { accessType: 'read', recordType: 'ActiveCaloriesBurned' },
      { accessType: 'read', recordType: 'Weight' },
      { accessType: 'write', recordType: 'Weight' },
      { accessType: 'read', recordType: 'ExerciseSession' },
      { accessType: 'write', recordType: 'ExerciseSession' },
      { accessType: 'write', recordType: 'Nutrition' },
      { accessType: 'write', recordType: 'Hydration' },
    ]);

    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
    const weekAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);
    const dayRange = {
      operator: 'between',
      startTime: startOfDay.toISOString(),
      endTime: now.toISOString(),
    };

    let todaySteps = 0;
    try {
      const stepsRes = await HC.readRecords('Steps', { timeRangeFilter: dayRange });
      const list = Array.isArray(stepsRes?.records) ? stepsRes.records : [];
      todaySteps = Math.round(list.reduce((s: number, r: any) => s + (Number(r.count) || 0), 0));
    } catch {
      // ignore individual permission denial
    }

    let todayActiveCalories = 0;
    try {
      const calRes = await HC.readRecords('ActiveCaloriesBurned', { timeRangeFilter: dayRange });
      const list = Array.isArray(calRes?.records) ? calRes.records : [];
      todayActiveCalories = Math.round(
        list.reduce(
          (s: number, r: any) => s + (Number(r?.energy?.inKilocalories) || 0),
          0
        )
      );
    } catch {
      // ignore
    }

    let latestWeightKg: number | null = null;
    try {
      const wRes = await HC.readRecords('Weight', {
        timeRangeFilter: {
          operator: 'between',
          startTime: weekAgo.toISOString(),
          endTime: now.toISOString(),
        },
      });
      const list = Array.isArray(wRes?.records) ? wRes.records : [];
      if (list.length > 0) {
        const sorted = [...list].sort(
          (a: any, b: any) =>
            new Date(b.time || 0).getTime() - new Date(a.time || 0).getTime()
        );
        const kg = Number(sorted[0]?.weight?.inKilograms);
        if (Number.isFinite(kg) && kg >= 30 && kg <= 250) {
          latestWeightKg = Math.round(kg * 10) / 10;
        }
      }
    } catch {
      // ignore
    }

    const nextPrefs: HealthSyncPrefs = {
      connected: true,
      lastSyncedAt: now.toISOString(),
      todaySteps,
      todayActiveCalories,
      latestWeightKg,
    };
    await saveHealthSyncPrefs(nextPrefs);

    return {
      ok: true,
      message: `Đã đồng bộ: ${todaySteps.toLocaleString('vi-VN')} bước · ${todayActiveCalories} kcal vận động${
        latestWeightKg ? ` · ${latestWeightKg} kg` : ''
      }.`,
      prefs: nextPrefs,
      todaySteps,
      todayActiveCalories,
      latestWeightKg,
    };
  } catch (err) {
    return {
      ok: false,
      message:
        err instanceof Error
          ? err.message
          : 'Không thể kết nối Health Connect. Hãy kiểm tra quyền ứng dụng.',
      prefs: currentPrefs,
      todaySteps: currentPrefs.todaySteps,
      todayActiveCalories: currentPrefs.todayActiveCalories,
      latestWeightKg: currentPrefs.latestWeightKg,
    };
  }
}

export async function writeMealToHealth(entry: MealEntry, connected: boolean): Promise<void> {
  if (!connected) return;
  const HC = getHealthConnectModule();
  if (!HC) return;
  try {
    const start = new Date(entry.createdAt || Date.now());
    const end = new Date(start.getTime() + 15 * 60 * 1000);
    await HC.insertRecords([
      {
        recordType: 'Nutrition',
        startTime: start.toISOString(),
        endTime: end.toISOString(),
        name: entry.dishTitle,
        energy: { value: Math.max(0, entry.totalCalories), unit: 'kilocalories' },
        protein: { value: Math.max(0, entry.totalProtein), unit: 'grams' },
        totalCarbohydrate: { value: Math.max(0, entry.totalCarbs), unit: 'grams' },
        totalFat: { value: Math.max(0, entry.totalFat), unit: 'grams' },
      },
    ]);
  } catch {
    // non-blocking best-effort write
  }
}

export async function writeWaterToHealth(deltaMl: number, connected: boolean): Promise<void> {
  if (!connected || deltaMl <= 0) return;
  const HC = getHealthConnectModule();
  if (!HC) return;
  try {
    const now = new Date();
    const end = new Date(now.getTime() + 60 * 1000);
    await HC.insertRecords([
      {
        recordType: 'Hydration',
        startTime: now.toISOString(),
        endTime: end.toISOString(),
        volume: { value: deltaMl / 1000, unit: 'liters' },
      },
    ]);
  } catch {
    // non-blocking
  }
}

export async function writeWeightToHealth(weightKg: number, connected: boolean): Promise<void> {
  if (!connected || weightKg < 30 || weightKg > 250) return;
  const HC = getHealthConnectModule();
  if (!HC) return;
  try {
    await HC.insertRecords([
      {
        recordType: 'Weight',
        time: new Date().toISOString(),
        weight: { value: weightKg, unit: 'kilograms' },
      },
    ]);
  } catch {
    // non-blocking
  }
}

export async function writeExerciseToHealth(
  entry: ExerciseEntry,
  connected: boolean
): Promise<void> {
  if (!connected) return;
  const HC = getHealthConnectModule();
  if (!HC) return;
  try {
    const end = new Date();
    const start = new Date(end.getTime() - Math.max(5, entry.minutes) * 60 * 1000);
    await HC.insertRecords([
      {
        recordType: 'ExerciseSession',
        startTime: start.toISOString(),
        endTime: end.toISOString(),
        title: entry.name,
        exerciseType: 0,
      },
    ]);
  } catch {
    // non-blocking
  }
}
