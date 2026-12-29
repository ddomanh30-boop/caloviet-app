export type Gender = 'male' | 'female';

export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active';

export type WeightLossPace = 'gentle' | 'standard' | 'fast';

export type MealSlot = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export type OilLevel = 'low' | 'normal' | 'high';

export type PortionPreset = 0.75 | 1 | 1.3;

export type GeminiModelId = 'gemini-4-hydrogen' | 'gemini-3.5-flash-lite';

export type FoodCategory =
  | 'rice_noodle'
  | 'diet_protein'
  | 'western'
  | 'drink'
  | 'snack_fruit'
  | 'side_veg'
  | 'custom';

export type ItemSource = 'gemini' | 'demo' | 'database' | 'barcode';

export type TabKey = 'home' | 'progress' | 'scan' | 'formCheck' | 'profile';

export type ScanMode = 'photo' | 'barcode' | 'text';

export interface UserProfile {
  name: string;
  gender: Gender;
  age: number;
  heightCm: number;
  currentWeightKg: number;
  targetWeightKg: number;
  activityLevel: ActivityLevel;
  pace: WeightLossPace;
  dailyCalorieTarget: number;
  proteinTargetG: number;
  carbTargetG: number;
  fatTargetG: number;
  bmr: number;
  tdee: number;
  estimatedWeeks: number;
  onboardingDone: boolean;
}

export interface VietnameseFoodItem {
  id: string;
  name: string;
  aliases: string[];
  category: FoodCategory;
  unitLabel: string;
  defaultGrams: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  oilSensitive: boolean;
  emoji: string;
  description: string;
}

export interface AnalyzedDishItem {
  id: string;
  name: string;
  baseGrams: number;
  baseCalories: number;
  baseProtein: number;
  baseCarbs: number;
  baseFat: number;
  portionMultiplier: number;
  oilLevel: OilLevel;
  oilSensitive: boolean;
  cookingMethod: string;
  source: ItemSource;
}

export interface MealAnalysisResult {
  dishTitle: string;
  items: AnalyzedDishItem[];
  mealTip: string;
  confidenceNote: string;
  transcript?: string;
  imageUri?: string;
  isDemoMode: boolean;
}

export interface MealEntry {
  id: string;
  dateKey: string; // YYYY-MM-DD
  createdAt: string; // ISO string
  slot: MealSlot;
  dishTitle: string;
  imageUri?: string;
  items: AnalyzedDishItem[];
  totalCalories: number;
  totalProtein: number;
  totalCarbs: number;
  totalFat: number;
  isFavorite?: boolean;
  sourceNote?: string;
}

export interface AppSettings {
  geminiApiKey: string;
  geminiModel: GeminiModelId;
}

export interface ComputedMacros {
  grams: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface WeightEntry {
  dateKey: string; // YYYY-MM-DD
  weightKg: number;
}

export type WaterLog = Record<string, number>; // dateKey -> ml

export interface ExerciseActivity {
  id: string;
  name: string;
  emoji: string;
  met: number;
}

export interface ExerciseEntry {
  id: string;
  dateKey: string; // YYYY-MM-DD
  activityId: string;
  name: string;
  minutes: number;
  caloriesBurned: number;
}

export interface ReminderSettings {
  meals: boolean;
  water: boolean;
  weighIn: boolean;
}

export interface BackupPayload {
  app: 'caloviet';
  version: 1;
  exportedAt: string;
  profile: UserProfile | null;
  meals: MealEntry[];
  weights: WeightEntry[];
  water: WaterLog;
  exercises: ExerciseEntry[];
  customFoods: VietnameseFoodItem[];
  favoriteFoodIds: string[];
}

export type FormExerciseId = 'squat' | 'pushup' | 'deadlift' | 'bicep_curl' | 'upper_body';

export type FormSeverity = 'good' | 'warn' | 'bad';

export interface PoseLandmark {
  x: number;
  y: number;
  z?: number;
  visibility?: number;
}

export interface FramePoseSample {
  timeSec: number;
  landmarks: PoseLandmark[];
  primaryAngle: number | null;
  secondaryAngle: number | null;
  status: FormSeverity;
  activeFaults: string[];
  side: 'left' | 'right';
  valid: boolean;
}

export interface RepAnalysis {
  repNumber: number;
  startSec: number;
  bottomSec: number;
  endSec: number;
  bottomAngle: number;
  secondaryPeak: number;
  status: FormSeverity;
  faults: string[];
}

export interface FormFaultGuide {
  id: string;
  severity: FormSeverity;
  title: string;
  detail: string;
  fixSteps: string[];
  count: number;
}

export interface FormCheckReport {
  exerciseId: FormExerciseId;
  sufficientData: boolean;
  insufficientReasons: string[];
  filmingTips: string[];
  totalFrames: number;
  validFrames: number;
  validRatio: number;
  durationSec: number;
  repCount: number;
  overallStatus: FormSeverity;
  overallScore: number;
  primaryAngleLabel: string;
  secondaryAngleLabel: string;
  targetAngleRange: [number, number];
  minPrimaryAngle: number;
  maxPrimaryAngle: number;
  reps: RepAnalysis[];
  guides: FormFaultGuide[];
  frames: FramePoseSample[];
  isDemo: boolean;
}

export type DensityMode = 'compact' | 'comfortable' | 'airy';

export interface ThemeTokens {
  primary: string;
  primaryDark: string;
  primarySoft: string;
  primaryBorder: string;
  background: string;
  surface: string;
  surfaceAlt: string;
  heroBg: string;
  border: string;
  divider: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  protein: string;
  proteinSoft: string;
  carb: string;
  carbSoft: string;
  fat: string;
  fatSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  info: string;
  infoSoft: string;
  cardRadius: number;
  buttonRadius: number;
  fontScale: number;
  density: DensityMode;
}

export interface ButtonLabelsConfig {
  quickPhotoTitle: string;
  quickPhotoSub: string;
  quickBarcodeTitle: string;
  quickBarcodeSub: string;
  quickVoiceTitle: string;
  quickVoiceSub: string;
  waterMinus: string;
  waterPlus: string;
  addExercise: string;
  suggestSelect: string;
  scanLibraryTitle: string;
  scanLibrarySub: string;
  scanCapturePhoto: string;
  scanPickLibrary: string;
  formCheckUpload: string;
  profileUpdateWeight: string;
  profileResetPlan: string;
  onboardingNext: string;
  onboardingStart: string;
}

export type CmsScreenKey =
  | 'home'
  | 'progress'
  | 'scan'
  | 'formCheck'
  | 'profile'
  | 'onboarding';

export type CustomBlockType = 'banner' | 'image' | 'card' | 'cta';

export interface CustomCmsBlock {
  id: string;
  screen: CmsScreenKey;
  position: 'top' | 'bottom';
  type: CustomBlockType;
  enabled: boolean;
  icon?: string;
  title?: string;
  body?: string;
  imageUrl?: string;
  imageHeight?: number;
  ctaText?: string;
  ctaAction?: 'none' | 'home' | 'progress' | 'scan' | 'formCheck' | 'profile' | 'url';
  ctaUrl?: string;
  bgColor?: string;
  textColor?: string;
}

export interface IconOverridesConfig {
  tabIcons: Record<TabKey, string>;
  quickPhotoIcon: string;
  quickBarcodeIcon: string;
  quickVoiceIcon: string;
}

export interface SectionTextsConfig {
  exerciseTitle: string;
  waterTitle: string;
  scanHeaderTitle: string;
  profilePlanTitle: string;
  profileRemindersTitle: string;
  profileTransparencyTitle: string;
  formCheckAdvice: string;
  formCheckRefLine: string;
}

export interface AiLoadingTextsConfig {
  scanLoadingPhoto: string;
  scanLoadingText: string;
  scanLoadingAudio: string;
  scanLoadingSub: string;
  scanAnalyzeBtn: string;
  scanHeroTitle: string;
  scanHeroDesc: string;
  formUploading: string;
  formLoadingModel: string;
  formScanning: string;
  coachLoading: string;
  coachBtnLabel: string;
  coachResultLabel: string;
}

export interface ContentConfig {
  appName: string;
  greetingPrefix: string;
  heroTagline: string;
  dailyQuote: string;
  dailyQuoteAuthor: string;
  onboardingTitle: string;
  onboardingSubtitle: string;
  formCheckTitle: string;
  formCheckSubtitle: string;
  transparencyNote: string;
  tabLabels: Record<TabKey, string>;
  buttons: ButtonLabelsConfig;
  icons: IconOverridesConfig;
  sectionTexts: SectionTextsConfig;
  aiTexts: AiLoadingTextsConfig;
}

export type HomeSectionId =
  | 'nudge'
  | 'dateStrip'
  | 'dashboard'
  | 'quickActions'
  | 'suggestions'
  | 'water'
  | 'exercise'
  | 'favorites'
  | 'journal'
  | 'quote';

export type ProgressSectionId =
  | 'overallChart'
  | 'kpiGrid'
  | 'muscleFocus'
  | 'achievements'
  | 'weightLogger'
  | 'adaptiveTdee'
  | 'weeklyInsights'
  | 'formCheckBanner';

export interface SectionConfig<T extends string = string> {
  id: T;
  enabled: boolean;
  label: string;
}

export interface AchievementItem {
  id: string;
  icon: string;
  title: string;
  subtitle: string;
  metric: 'streak' | 'calories_burned' | 'workouts' | 'protein_days';
  target: number;
}

export interface AiConfig {
  geminiApiKey: string;
  geminiModel: GeminiModelId;
  openrouterApiKey?: string;
  hasServerKey?: boolean;
}

export interface RemoteAppConfig {
  version: number;
  updatedAt: string;
  presetId: string;
  theme: ThemeTokens;
  content: ContentConfig;
  ux: {
    homeSections: SectionConfig<HomeSectionId>[];
    progressSections: SectionConfig<ProgressSectionId>[];
    showBarcodeTab: boolean;
    showAiCoach: boolean;
  };
  ai?: AiConfig;
  customBlocks?: CustomCmsBlock[];
  managedFoods: VietnameseFoodItem[];
  achievements: AchievementItem[];
}

export type SubscriptionPlan = 'free' | 'monthly' | 'yearly' | 'lifetime';

export type SubscriptionStatus = 'active' | 'expired' | 'cancelled';

export interface UserSubscription {
  plan: SubscriptionPlan;
  status: SubscriptionStatus;
  startedAt: string | null;
  expiresAt: string | null;
  source: string;
  note?: string;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  createdAt: string;
  lastLoginAt: string;
  subscription: UserSubscription;
}
