import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { AuthModal, AuthModalMode } from './src/components/AuthModal';
import { ExerciseModal } from './src/components/ExerciseModal';
import { MealReviewModal } from './src/components/MealReviewModal';
import { UpgradeModal } from './src/components/UpgradeModal';
import { AppConfigProvider, useAppConfig } from './src/context/AppConfigContext';
import { AuthProvider } from './src/context/AuthContext';
import { VIETNAMESE_FOODS } from './src/data/vietnameseFoods';
import { FoodLibraryScreen } from './src/screens/FoodLibraryScreen';
import { FormCheckScreen } from './src/screens/FormCheckScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { OnboardingScreen } from './src/screens/OnboardingScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { ProgressScreen } from './src/screens/ProgressScreen';
import { ScanScreen } from './src/screens/ScanScreen';
import { applyReminderSchedule, configureNotifications } from './src/services/notifications';
import {
  DEFAULT_HEALTH_PREFS,
  HealthSyncPrefs,
  connectAndSyncHealthConnect,
  loadHealthSyncPrefs,
  writeExerciseToHealth,
  writeMealToHealth,
  writeWaterToHealth,
  writeWeightToHealth,
} from './src/services/healthSyncService';
import {
  DEFAULT_REMINDERS,
  DEFAULT_SETTINGS,
  loadCustomFoods,
  loadExercises,
  loadFavoriteFoodIds,
  loadMeals,
  loadProfile,
  loadReminders,
  loadSettings,
  loadWater,
  loadWeights,
  saveCustomFoods,
  saveExercises,
  saveFavoriteFoodIds,
  saveMeals,
  saveProfile,
  saveReminders,
  saveWater,
  saveWeights,
} from './src/services/storage';
import { COLORS, SHADOW } from './src/theme/colors';
import {
  AppSettings,
  ExerciseEntry,
  MealAnalysisResult,
  MealEntry,
  MealSlot,
  ReminderSettings,
  ScanMode,
  TabKey,
  UserProfile,
  VietnameseFoodItem,
  WaterLog,
  WeightEntry,
} from './src/types';
import { notify } from './src/utils/dialog';
import { hapticLight, hapticSuccess } from './src/utils/haptics';
import {
  addDaysToKey,
  applyCalorieTarget,
  createId,
  exerciseCalories,
  foodToAnalyzedItem,
  getDefaultMealSlotByHour,
  getTodayDateKey,
} from './src/utils/nutrition';
import { findNewFoodsFromScan } from './src/utils/autoLearnFoods';
import { computeStreak } from './src/utils/progress';
import { MealSuggestion } from './src/utils/suggestions';

const TABS: Array<{
  key: TabKey;
  icon: keyof typeof Ionicons.glyphMap;
  activeIcon: keyof typeof Ionicons.glyphMap;
}> = [
  { key: 'home', icon: 'home-outline', activeIcon: 'home' },
  { key: 'progress', icon: 'stats-chart-outline', activeIcon: 'stats-chart' },
  { key: 'scan', icon: 'scan-outline', activeIcon: 'scan' },
  { key: 'formCheck', icon: 'body-outline', activeIcon: 'body' },
  { key: 'profile', icon: 'person-outline', activeIcon: 'person' },
];

function CaloVietMain() {
  const insets = useSafeAreaInsets();
  const { config, theme, content, backendUrl } = useAppConfig();
  const [hydrated, setHydrated] = useState(false);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [showOnboardingOverride, setShowOnboardingOverride] = useState(false);
  const [meals, setMeals] = useState<MealEntry[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [favoriteFoodIds, setFavoriteFoodIds] = useState<string[]>([]);
  const [weights, setWeights] = useState<WeightEntry[]>([]);
  const [water, setWater] = useState<WaterLog>({});
  const [exercises, setExercises] = useState<ExerciseEntry[]>([]);
  const [customFoods, setCustomFoods] = useState<VietnameseFoodItem[]>([]);
  const [reminders, setReminders] = useState<ReminderSettings>(DEFAULT_REMINDERS);
  const [healthPrefs, setHealthPrefs] = useState<HealthSyncPrefs>(DEFAULT_HEALTH_PREFS);

  const [activeTab, setActiveTab] = useState<TabKey>('home');
  const [scanMode, setScanMode] = useState<ScanMode>('photo');
  const [selectedDateKey, setSelectedDateKey] = useState<string>(getTodayDateKey());

  // Shared modals
  const [modalVisible, setModalVisible] = useState(false);
  const [pendingResult, setPendingResult] = useState<MealAnalysisResult | null>(null);
  const [editingEntry, setEditingEntry] = useState<MealEntry | null>(null);
  const [exerciseModalOpen, setExerciseModalOpen] = useState(false);
  const [libraryModalOpen, setLibraryModalOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode>('login');
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);

  const openAuthModal = (mode: AuthModalMode = 'login') => {
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  };

  const effectiveSettings: AppSettings = useMemo(
    () => ({
      geminiApiKey: config.ai?.geminiApiKey?.trim() || settings.geminiApiKey,
      geminiModel: config.ai?.geminiModel || settings.geminiModel,
    }),
    [config.ai, settings]
  );

  const todayKey = getTodayDateKey();
  const streak = useMemo(() => computeStreak(meals, todayKey), [meals, todayKey]);

  useEffect(() => {
    configureNotifications();
    (async () => {
      const [
        loadedProfile,
        loadedMeals,
        loadedSettings,
        loadedFavs,
        loadedWeights,
        loadedWater,
        loadedExercises,
        loadedCustomFoods,
        loadedReminders,
      ] = await Promise.all([
        loadProfile(),
        loadMeals(),
        loadSettings(),
        loadFavoriteFoodIds(),
        loadWeights(),
        loadWater(),
        loadExercises(),
        loadCustomFoods(),
        loadReminders(),
      ]);

      setProfile(loadedProfile);
      setMeals(loadedMeals);
      setSettings(loadedSettings);
      setFavoriteFoodIds(loadedFavs);
      setWeights(loadedWeights);
      setWater(loadedWater);
      setExercises(loadedExercises);
      setCustomFoods(loadedCustomFoods);
      setReminders(loadedReminders);
      setHydrated(true);
      loadHealthSyncPrefs().then(setHealthPrefs).catch(() => {});
    })();
  }, []);

  const handleSaveProfile = (next: UserProfile) => {
    setProfile(next);
    setShowOnboardingOverride(false);
    saveProfile(next).catch(() => {});
  };

  const persistMeals = (nextMeals: MealEntry[]) => {
    setMeals(nextMeals);
    saveMeals(nextMeals).catch(() => {});
  };

  const handleOpenAnalysis = (
    result: MealAnalysisResult,
    options?: { skipAutoLearn?: boolean }
  ) => {
    let finalResult = result;

    if (!options?.skipAutoLearn) {
      const existing = [...VIETNAMESE_FOODS, ...customFoods, ...config.managedFoods];
      const newFoods = findNewFoodsFromScan(result, existing);
      if (newFoods.length > 0) {
        const nextCustom = [...newFoods, ...customFoods];
        setCustomFoods(nextCustom);
        saveCustomFoods(nextCustom).catch(() => {});

        const base = backendUrl.replace(/\/+$/, '');
        if (base) {
          fetch(`${base}/api/foods/auto-add`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ foods: newFoods }),
          }).catch(() => {});
        }

        const names = newFoods.map((f) => f.name).join(', ');
        const note = `✨ Đã tự động thêm ${newFoods.length} món mới (${names}) vào kho món ăn.`;
        finalResult = {
          ...result,
          confidenceNote: result.confidenceNote
            ? `${result.confidenceNote}\n${note}`
            : note,
        };
      }
    }

    setLibraryModalOpen(false);
    setEditingEntry(null);
    setPendingResult(finalResult);
    setModalVisible(true);
  };

  const handleEditMeal = (entry: MealEntry) => {
    setPendingResult(null);
    setEditingEntry(entry);
    setModalVisible(true);
  };

  const handleSelectFoodFromLibrary = (food: VietnameseFoodItem) => {
    const result: MealAnalysisResult = {
      dishTitle: food.name,
      items: [foodToAnalyzedItem(food)],
      mealTip: food.description,
      confidenceNote:
        food.category === 'custom'
          ? 'Dữ liệu từ Món của tôi.'
          : 'Giá trị tham chiếu từ kho dữ liệu món Việt & Âu (Viện Dinh dưỡng / USDA).',
      isDemoMode: false,
    };
    handleOpenAnalysis(result, { skipAutoLearn: true });
  };

  const handleSelectSuggestion = (suggestion: MealSuggestion) => {
    const result: MealAnalysisResult = {
      dishTitle: suggestion.title,
      items: suggestion.items.map((f) => foodToAnalyzedItem(f)),
      mealTip: 'Gợi ý vừa ngân sách calo còn lại và ưu tiên giàu đạm giúp no lâu.',
      confidenceNote: 'Giá trị tham chiếu từ kho món Việt & Âu — bạn có thể chỉnh lại khẩu phần.',
      isDemoMode: false,
    };
    handleOpenAnalysis(result, { skipAutoLearn: true });
  };

  const handleSaveMealFromModal = (entry: MealEntry, isUpdate: boolean) => {
    if (isUpdate) {
      persistMeals(meals.map((m) => (m.id === entry.id ? entry : m)));
    } else {
      persistMeals([entry, ...meals]);
      setSelectedDateKey(entry.dateKey);
      setActiveTab('home');
      writeMealToHealth(entry, healthPrefs.connected).catch(() => {});
    }
    hapticSuccess();
    setModalVisible(false);
    setPendingResult(null);
    setEditingEntry(null);
  };

  const handleDeleteMeal = (id: string) => {
    persistMeals(meals.filter((m) => m.id !== id));
  };

  const handleToggleFavoriteMeal = (id: string) => {
    hapticLight();
    persistMeals(
      meals.map((m) => (m.id === id ? { ...m, isFavorite: !m.isFavorite } : m))
    );
  };

  const handleQuickRelogFavorite = (entry: MealEntry) => {
    const copy: MealEntry = {
      ...entry,
      id: createId('meal'),
      dateKey: selectedDateKey,
      createdAt: new Date().toISOString(),
      slot: getDefaultMealSlotByHour(),
      items: entry.items.map((item) => ({ ...item, id: createId('item') })),
    };
    persistMeals([copy, ...meals]);
    hapticSuccess();
    notify(
      'Đã thêm lại bữa ăn',
      `${copy.dishTitle} (+${copy.totalCalories} kcal) đã được thêm vào nhật ký.`
    );
  };

  const handleCopyYesterdaySlot = (slot: MealSlot) => {
    const yesterdayKey = addDaysToKey(selectedDateKey, -1);
    const yMeals = meals.filter(
      (m) => m.dateKey === yesterdayKey && m.slot === slot
    );
    if (yMeals.length === 0) return;

    const copies: MealEntry[] = yMeals.map((m) => ({
      ...m,
      id: createId('meal'),
      dateKey: selectedDateKey,
      createdAt: new Date().toISOString(),
      items: m.items.map((it) => ({ ...it, id: createId('item') })),
    }));
    persistMeals([...copies, ...meals]);
    hapticSuccess();
  };

  const handleToggleFavoriteFood = (foodId: string) => {
    const next = favoriteFoodIds.includes(foodId)
      ? favoriteFoodIds.filter((id) => id !== foodId)
      : [foodId, ...favoriteFoodIds];
    setFavoriteFoodIds(next);
    saveFavoriteFoodIds(next).catch(() => {});
  };

  const handleAddCustomFood = (food: VietnameseFoodItem) => {
    const next = [food, ...customFoods];
    setCustomFoods(next);
    saveCustomFoods(next).catch(() => {});
    hapticSuccess();
  };

  const handleDeleteCustomFood = (foodId: string) => {
    const next = customFoods.filter((f) => f.id !== foodId);
    setCustomFoods(next);
    saveCustomFoods(next).catch(() => {});
  };

  const handleLogWeight = (dateKey: string, weightKg: number) => {
    const exists = weights.some((w) => w.dateKey === dateKey);
    const nextWeights = exists
      ? weights.map((w) => (w.dateKey === dateKey ? { ...w, weightKg } : w))
      : [...weights, { dateKey, weightKg }].sort((a, b) =>
          a.dateKey.localeCompare(b.dateKey)
        );
    setWeights(nextWeights);
    saveWeights(nextWeights).catch(() => {});
    writeWeightToHealth(weightKg, healthPrefs.connected).catch(() => {});

    // Cập nhật cân nặng hiện tại & ước tính tuần (không tự đổi target)
    if (profile) {
      const isLosing = profile.targetWeightKg < weightKg;
      const deficit = Math.max(0, profile.tdee - profile.dailyCalorieTarget);
      const estimatedWeeks =
        isLosing && deficit > 0
          ? Math.max(1, Math.ceil(((weightKg - profile.targetWeightKg) * 7700) / (deficit * 7)))
          : 0;
      const nextProfile: UserProfile = {
        ...profile,
        currentWeightKg: weightKg,
        estimatedWeeks,
      };
      setProfile(nextProfile);
      saveProfile(nextProfile).catch(() => {});
    }
    writeWeightToHealth(weightKg, healthPrefs.connected).catch(() => {});
    hapticSuccess();
  };

  const handleDeleteWeight = (dateKey: string) => {
    const nextWeights = weights.filter((w) => w.dateKey !== dateKey);
    setWeights(nextWeights);
    saveWeights(nextWeights).catch(() => {});
  };

  const handleAddWater = (deltaMl: number) => {
    const current = water[selectedDateKey] ?? 0;
    const nextVal = Math.max(0, current + deltaMl);
    const nextWater: WaterLog = { ...water, [selectedDateKey]: nextVal };
    setWater(nextWater);
    saveWater(nextWater).catch(() => {});
    writeWaterToHealth(deltaMl, healthPrefs.connected).catch(() => {});
    hapticLight();
  };

  const handleAddExercise = (entry: ExerciseEntry) => {
    const next = [entry, ...exercises];
    setExercises(next);
    saveExercises(next).catch(() => {});
    writeExerciseToHealth(entry, healthPrefs.connected).catch(() => {});
    hapticSuccess();
  };

  const handleDeleteExercise = (id: string) => {
    const next = exercises.filter((e) => e.id !== id);
    setExercises(next);
    saveExercises(next).catch(() => {});
  };

  const handleSyncHealth = async () => {
    const res = await connectAndSyncHealthConnect(healthPrefs);
    setHealthPrefs(res.prefs);
    if (res.ok) {
      const todayKey = getTodayDateKey();
      if (res.latestWeightKg) {
        handleLogWeight(todayKey, res.latestWeightKg);
      }
      if (res.todayActiveCalories >= 20) {
        const syncId = `hc-${todayKey}`;
        const syncEx: ExerciseEntry = {
          id: syncId,
          dateKey: todayKey,
          activityId: 'walking',
          name: `Health Connect (${res.todaySteps.toLocaleString('vi-VN')} bước)`,
          minutes: Math.max(10, Math.round(res.todaySteps / 100)),
          caloriesBurned: res.todayActiveCalories,
        };
        const withoutOld = exercises.filter((e) => e.id !== syncId);
        const nextEx = [syncEx, ...withoutOld];
        setExercises(nextEx);
        saveExercises(nextEx).catch(() => {});
      }
    }
    notify(res.ok ? 'Đồng bộ thành công' : 'Chưa thể đồng bộ', res.message);
  };

  const handleApplyAdaptiveTarget = (newTarget: number) => {
    if (!profile) return;
    const updated = applyCalorieTarget(profile, newTarget);
    handleSaveProfile(updated);
    hapticSuccess();
    notify(
      'Đã áp dụng mục tiêu mới',
      `Ngân sách calo hiện tại: ${updated.dailyCalorieTarget.toLocaleString('vi-VN')} kcal/ngày (${updated.proteinTargetG}g đạm).`
    );
  };

  const handleUpdateReminders = async (next: ReminderSettings): Promise<boolean> => {
    const ok = await applyReminderSchedule(next);
    if (ok) {
      setReminders(next);
      saveReminders(next).catch(() => {});
    }
    return ok;
  };

  const handleOpenScan = (mode: ScanMode) => {
    setScanMode(mode);
    setActiveTab('scan');
  };

  if (!hydrated) {
    return (
      <View style={[styles.loadingWrap, { backgroundColor: theme.background }]}>
        <StatusBar style="dark" />
        <ActivityIndicator size="large" color={theme.primary} />
        <Text style={[styles.loadingLabel, { color: theme.textSecondary }]}>
          Đang khởi động {content.appName}...
        </Text>
      </View>
    );
  }

  if (!profile?.onboardingDone || showOnboardingOverride) {
    return (
      <>
        <StatusBar style="dark" />
        <OnboardingScreen
          initialProfile={profile}
          onComplete={handleSaveProfile}
          onCancel={
            profile?.onboardingDone ? () => setShowOnboardingOverride(false) : undefined
          }
          onOpenAuth={() => openAuthModal('login')}
        />
        <AuthModal
          visible={authModalOpen}
          initialMode={authModalMode}
          onClose={() => setAuthModalOpen(false)}
          onSuccess={(authedUser) => {
            if (profile && !profile.name && authedUser.name) {
              handleSaveProfile({ ...profile, name: authedUser.name });
            }
          }}
        />
      </>
    );
  }

  return (
    <View style={[styles.appContainer, { paddingTop: insets.top, backgroundColor: theme.background }]}>
      <StatusBar style="dark" />

      <View style={styles.screenArea}>
        {activeTab === 'home' && (
          <HomeScreen
            profile={profile}
            meals={meals}
            weights={weights}
            waterMl={water[selectedDateKey] ?? 0}
            exercises={exercises}
            streak={streak}
            selectedDateKey={selectedDateKey}
            onSelectDate={setSelectedDateKey}
            onOpenScan={handleOpenScan}
            onOpenProgress={() => setActiveTab('progress')}
            onOpenExerciseModal={() => setExerciseModalOpen(true)}
            onOpenFormCheck={() => setActiveTab('formCheck')}
            onAddWater={handleAddWater}
            onDeleteExercise={handleDeleteExercise}
            onEditMeal={handleEditMeal}
            onDeleteMeal={handleDeleteMeal}
            onToggleFavoriteMeal={handleToggleFavoriteMeal}
            onQuickRelogFavorite={handleQuickRelogFavorite}
            onCopyYesterdaySlot={handleCopyYesterdaySlot}
            onSelectSuggestion={handleSelectSuggestion}
          />
        )}

        {activeTab === 'progress' && (
          <ProgressScreen
            profile={profile}
            settings={effectiveSettings}
            meals={meals}
            weights={weights}
            exercises={exercises}
            onLogWeight={handleLogWeight}
            onDeleteWeight={handleDeleteWeight}
            onApplyAdaptiveTarget={handleApplyAdaptiveTarget}
            onOpenProfile={() => setActiveTab('profile')}
            onOpenFormCheck={() => setActiveTab('formCheck')}
          />
        )}

        {activeTab === 'scan' && (
          <ScanScreen
            initialMode={scanMode}
            settings={effectiveSettings}
            extraFoods={[...customFoods, ...config.managedFoods]}
            onAnalysisReady={handleOpenAnalysis}
            onOpenProfile={() => setActiveTab('profile')}
            onOpenLibrary={() => setLibraryModalOpen(true)}
          />
        )}

        {activeTab === 'formCheck' && (
          <FormCheckScreen
            onLogWorkout={(exerciseName, minutes) => {
              const burned = exerciseCalories(5.0, profile.currentWeightKg, minutes);
              handleAddExercise({
                id: createId('ex'),
                dateKey: selectedDateKey,
                activityId: 'gym',
                name: exerciseName,
                minutes,
                caloriesBurned: burned,
              });
            }}
          />
        )}

        {activeTab === 'profile' && (
          <ProfileScreen
            profile={profile}
            reminders={reminders}
            healthPrefs={healthPrefs}
            onSyncHealth={handleSyncHealth}
            onNavigateTab={setActiveTab}
            onUpdateProfile={handleSaveProfile}
            onLogWeight={handleLogWeight}
            onUpdateReminders={handleUpdateReminders}
            onResetOnboarding={() => setShowOnboardingOverride(true)}
            onOpenAuth={openAuthModal}
            onOpenUpgrade={() => setUpgradeModalOpen(true)}
          />
        )}
      </View>

      {/* Bottom Tab Bar (5 tabs, synced live with Admin Studio) */}
      <View
        style={[
          styles.tabBar,
          SHADOW.floating,
          {
            backgroundColor: theme.surface,
            borderTopColor: theme.border,
            paddingBottom: Math.max(10, insets.bottom),
          },
        ]}
      >
        {TABS.map((tab) => {
          const active = activeTab === tab.key;
          return (
            <TouchableOpacity
              key={tab.key}
              style={styles.tabItem}
              onPress={() => setActiveTab(tab.key)}
              activeOpacity={0.75}
            >
              <View
                style={[
                  styles.tabIconWrap,
                  active && { backgroundColor: theme.primarySoft },
                ]}
              >
                <Ionicons
                  name={(content.icons?.tabIcons?.[tab.key] || (active ? tab.activeIcon : tab.icon)) as keyof typeof Ionicons.glyphMap}
                  size={21}
                  color={active ? theme.primaryDark : theme.textMuted}
                />
              </View>
              <Text
                style={[
                  styles.tabLabel,
                  { color: active ? theme.primaryDark : theme.textMuted },
                  active && styles.tabLabelActive,
                ]}
                numberOfLines={1}
              >
                {content.tabLabels[tab.key]}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <MealReviewModal
        visible={modalVisible}
        initialResult={pendingResult}
        editingEntry={editingEntry}
        defaultDateKey={selectedDateKey}
        onClose={() => {
          setModalVisible(false);
          setPendingResult(null);
          setEditingEntry(null);
        }}
        onSave={handleSaveMealFromModal}
      />

      <ExerciseModal
        visible={exerciseModalOpen}
        dateKey={selectedDateKey}
        weightKg={profile.currentWeightKg}
        onClose={() => setExerciseModalOpen(false)}
        onSave={handleAddExercise}
      />

      <Modal visible={libraryModalOpen} animationType="slide" presentationStyle="fullScreen">
        <View style={[styles.appContainer, { paddingTop: insets.top, backgroundColor: theme.background }]}>
          <View
            style={[
              styles.modalTopBar,
              { backgroundColor: theme.surface, borderBottomColor: theme.border },
            ]}
          >
            <TouchableOpacity
              onPress={() => setLibraryModalOpen(false)}
              style={styles.modalBackBtn}
              hitSlop={10}
            >
              <Ionicons name="arrow-back" size={22} color={theme.text} />
            </TouchableOpacity>
            <Text style={[styles.modalTopTitle, { color: theme.text }]}>
              Kho {VIETNAMESE_FOODS.length + customFoods.length + config.managedFoods.length} món Việt &amp; Âu
            </Text>
            <View style={styles.modalBackBtn} />
          </View>
          <FoodLibraryScreen
            favoriteFoodIds={favoriteFoodIds}
            customFoods={customFoods}
            managedFoods={config.managedFoods}
            onToggleFavoriteFood={handleToggleFavoriteFood}
            onSelectFood={handleSelectFoodFromLibrary}
            onAddCustomFood={handleAddCustomFood}
            onDeleteCustomFood={handleDeleteCustomFood}
          />
        </View>
      </Modal>
      <AuthModal
        visible={authModalOpen}
        initialMode={authModalMode}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={(authedUser) => {
          if (profile && !profile.name && authedUser.name) {
            handleSaveProfile({ ...profile, name: authedUser.name });
          }
        }}
      />

      <UpgradeModal
        visible={upgradeModalOpen}
        onClose={() => setUpgradeModalOpen(false)}
        onRequireAuth={() => openAuthModal('register')}
      />
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AppConfigProvider>
        <AuthProvider>
          <CaloVietMain />
        </AuthProvider>
      </AppConfigProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.background,
    gap: 10,
  },
  loadingLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  appContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  screenArea: {
    flex: 1,
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 7,
    paddingHorizontal: 4,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  tabIconWrap: {
    paddingHorizontal: 11,
    paddingVertical: 3,
    borderRadius: 999,
  },
  tabIconWrapActive: {
    backgroundColor: COLORS.primarySoft,
  },
  tabLabel: {
    fontSize: 10.5,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  tabLabelActive: {
    color: COLORS.primaryDark,
    fontWeight: '700',
  },
  modalTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  modalBackBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTopTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
});
