import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  AppSettings,
  ExerciseEntry,
  MealEntry,
  ReminderSettings,
  UserProfile,
  VietnameseFoodItem,
  WaterLog,
  WeightEntry,
} from '../types';

const KEYS = {
  PROFILE: '@caloviet/profile_v1',
  MEALS: '@caloviet/meals_v1',
  SETTINGS: '@caloviet/settings_v1',
  FAVORITE_FOOD_IDS: '@caloviet/favorite_food_ids_v1',
  WEIGHTS: '@caloviet/weights_v1',
  WATER: '@caloviet/water_v1',
  EXERCISES: '@caloviet/exercises_v1',
  CUSTOM_FOODS: '@caloviet/custom_foods_v1',
  REMINDERS: '@caloviet/reminders_v1',
} as const;

export const DEFAULT_SETTINGS: AppSettings = {
  geminiApiKey: '',
  geminiModel: 'gemini-4-hydrogen',
};

export const DEFAULT_REMINDERS: ReminderSettings = {
  meals: false,
  water: false,
  weighIn: false,
};

export async function loadJSON<T>(key: string, fallback: T): Promise<T> {
  const raw = await AsyncStorage.getItem(key);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function saveJSON<T>(key: string, value: T): Promise<void> {
  await AsyncStorage.setItem(key, JSON.stringify(value));
}

export async function loadProfile(): Promise<UserProfile | null> {
  return loadJSON<UserProfile | null>(KEYS.PROFILE, null);
}

export async function saveProfile(profile: UserProfile): Promise<void> {
  return saveJSON(KEYS.PROFILE, profile);
}

export async function loadMeals(): Promise<MealEntry[]> {
  const parsed = await loadJSON<unknown>(KEYS.MEALS, []);
  return Array.isArray(parsed) ? (parsed as MealEntry[]) : [];
}

export async function saveMeals(meals: MealEntry[]): Promise<void> {
  return saveJSON(KEYS.MEALS, meals);
}

export async function loadSettings(): Promise<AppSettings> {
  const parsed = await loadJSON<Partial<AppSettings>>(KEYS.SETTINGS, DEFAULT_SETTINGS);
  return {
    geminiApiKey: typeof parsed?.geminiApiKey === 'string' ? parsed.geminiApiKey : '',
    geminiModel:
      parsed?.geminiModel === 'gemini-3.5-flash-lite'
        ? 'gemini-3.5-flash-lite'
        : 'gemini-4-hydrogen',
  };
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  return saveJSON(KEYS.SETTINGS, settings);
}

export async function loadFavoriteFoodIds(): Promise<string[]> {
  const raw = await AsyncStorage.getItem(KEYS.FAVORITE_FOOD_IDS);
  if (!raw) return ['pho-bo-tai', 'uc-ga-ap-chao', 'tra-sua-30', 'trung-luoc'];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as string[]) : [];
  } catch {
    return [];
  }
}

export async function saveFavoriteFoodIds(ids: string[]): Promise<void> {
  return saveJSON(KEYS.FAVORITE_FOOD_IDS, ids);
}

export async function loadWeights(): Promise<WeightEntry[]> {
  const parsed = await loadJSON<unknown>(KEYS.WEIGHTS, []);
  return Array.isArray(parsed) ? (parsed as WeightEntry[]) : [];
}

export async function saveWeights(weights: WeightEntry[]): Promise<void> {
  return saveJSON(KEYS.WEIGHTS, weights);
}

export async function loadWater(): Promise<WaterLog> {
  const parsed = await loadJSON<unknown>(KEYS.WATER, {});
  return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
    ? (parsed as WaterLog)
    : {};
}

export async function saveWater(water: WaterLog): Promise<void> {
  return saveJSON(KEYS.WATER, water);
}

export async function loadExercises(): Promise<ExerciseEntry[]> {
  const parsed = await loadJSON<unknown>(KEYS.EXERCISES, []);
  return Array.isArray(parsed) ? (parsed as ExerciseEntry[]) : [];
}

export async function saveExercises(exercises: ExerciseEntry[]): Promise<void> {
  return saveJSON(KEYS.EXERCISES, exercises);
}

export async function loadCustomFoods(): Promise<VietnameseFoodItem[]> {
  const parsed = await loadJSON<unknown>(KEYS.CUSTOM_FOODS, []);
  return Array.isArray(parsed) ? (parsed as VietnameseFoodItem[]) : [];
}

export async function saveCustomFoods(foods: VietnameseFoodItem[]): Promise<void> {
  return saveJSON(KEYS.CUSTOM_FOODS, foods);
}

export async function loadReminders(): Promise<ReminderSettings> {
  const parsed = await loadJSON<Partial<ReminderSettings>>(
    KEYS.REMINDERS,
    DEFAULT_REMINDERS
  );
  return {
    meals: Boolean(parsed?.meals),
    water: Boolean(parsed?.water),
    weighIn: Boolean(parsed?.weighIn),
  };
}

export async function saveReminders(reminders: ReminderSettings): Promise<void> {
  return saveJSON(KEYS.REMINDERS, reminders);
}

/**
 * Xóa toàn bộ dữ liệu người dùng trừ cấu hình API Key / model Gemini.
 */
export async function clearAllUserData(): Promise<void> {
  await AsyncStorage.multiRemove([
    KEYS.PROFILE,
    KEYS.MEALS,
    KEYS.FAVORITE_FOOD_IDS,
    KEYS.WEIGHTS,
    KEYS.WATER,
    KEYS.EXERCISES,
    KEYS.CUSTOM_FOODS,
    KEYS.REMINDERS,
  ]);
}
