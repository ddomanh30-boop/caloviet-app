import React, { useEffect, useState } from 'react';
import {
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AuthModalMode } from '../components/AuthModal';
import { CustomBlocksRenderer } from '../components/CustomBlocksRenderer';
import { useAppConfig } from '../context/AppConfigContext';
import { useAuth } from '../context/AuthContext';
import { formatExpiryVi, getPlanDisplayLabel } from '../services/authService';
import { HealthSyncPrefs, getHealthSyncAvailability } from '../services/healthSyncService';
import { SHADOW } from '../theme/colors';
import { ReminderSettings, TabKey, UserProfile } from '../types';
import { confirmAction, notify } from '../utils/dialog';
import {
  ACTIVITY_LABELS,
  PACE_LABELS,
  calculateUserPlan,
  getTodayDateKey,
} from '../utils/nutrition';

interface ProfileScreenProps {
  profile: UserProfile;
  reminders: ReminderSettings;
  healthPrefs: HealthSyncPrefs;
  onSyncHealth: () => Promise<void>;
  onNavigateTab?: (tab: TabKey) => void;
  onUpdateProfile: (next: UserProfile) => void;
  onLogWeight: (dateKey: string, weightKg: number) => void;
  onUpdateReminders: (next: ReminderSettings) => Promise<boolean>;
  onResetOnboarding: () => void;
  onOpenAuth: (mode: AuthModalMode) => void;
  onOpenUpgrade: () => void;
}

export function ProfileScreen({
  profile,
  reminders,
  healthPrefs,
  onSyncHealth,
  onNavigateTab,
  onUpdateProfile,
  onLogWeight,
  onUpdateReminders,
  onResetOnboarding,
  onOpenAuth,
  onOpenUpgrade,
}: ProfileScreenProps) {
  const { theme, content } = useAppConfig();
  const { user, isLoggedIn, isPro, logout } = useAuth();
  const [newWeightText, setNewWeightText] = useState(String(profile.currentWeightKg));
  const [reminderBusy, setReminderBusy] = useState(false);
  const [healthBusy, setHealthBusy] = useState(false);
  const healthAvail = getHealthSyncAvailability();

  useEffect(() => {
    setNewWeightText(String(profile.currentWeightKg));
  }, [profile.currentWeightKg]);

  const handleUpdateWeight = () => {
    const parsed = parseFloat(newWeightText.replace(',', '.'));
    if (!Number.isFinite(parsed) || parsed < 35 || parsed > 200) {
      notify('Cân nặng chưa hợp lệ', 'Vui lòng nhập số kg từ 35 đến 200.');
      return;
    }

    const rounded = Math.round(parsed * 10) / 10;
    const updated = calculateUserPlan({
      name: profile.name,
      gender: profile.gender,
      age: profile.age,
      heightCm: profile.heightCm,
      currentWeightKg: rounded,
      targetWeightKg: profile.targetWeightKg,
      activityLevel: profile.activityLevel,
      pace: profile.pace,
    });
    onUpdateProfile(updated);
    onLogWeight(getTodayDateKey(), rounded);
    notify(
      'Đã cập nhật cân nặng',
      `Ngân sách calo mới: ${updated.dailyCalorieTarget.toLocaleString('vi-VN')} kcal/ngày (${updated.proteinTargetG}g đạm). Đã lưu vào biểu đồ Tiến độ.`
    );
  };

  const handleToggleReminder = async (key: keyof ReminderSettings, value: boolean) => {
    if (Platform.OS === 'web') {
      notify(
        'Chỉ hỗ trợ trên điện thoại',
        'Thông báo nhắc nhở hằng ngày hoạt động trên ứng dụng iOS / Android (Expo Go).'
      );
      return;
    }

    setReminderBusy(true);
    const next = { ...reminders, [key]: value };
    try {
      const ok = await onUpdateReminders(next);
      if (!ok) {
        notify(
          'Chưa cấp quyền thông báo',
          'Vui lòng cho phép gửi thông báo trong Cài đặt điện thoại để bật nhắc nhở.'
        );
      }
    } finally {
      setReminderBusy(false);
    }
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.background }]}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {/* Consumer profile header */}
      <CustomBlocksRenderer screen="profile" position="top" onNavigateTab={onNavigateTab} />
      <View
        style={[
          styles.heroCard,
          SHADOW.card,
          {
            backgroundColor: theme.heroBg,
            borderColor: theme.border,
            borderRadius: theme.cardRadius,
          },
        ]}
      >
        <View style={[styles.avatarCircle, { backgroundColor: theme.primary }]}>
          <Text style={styles.avatarText}>
            {profile.name ? profile.name.slice(0, 1).toUpperCase() : 'C'}
          </Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.heroName, { color: theme.text }]}>
            {profile.name || 'Người dùng ' + content.appName}
          </Text>
          <Text style={[styles.heroSub, { color: theme.textSecondary }]}>
            {profile.gender === 'male' ? 'Nam' : 'Nữ'} · {profile.age} tuổi · {profile.heightCm} cm
          </Text>
        </View>
        <View style={[styles.goalChip, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <Text style={[styles.goalChipText, { color: theme.primaryDark }]}>
            {profile.currentWeightKg} → {profile.targetWeightKg} kg
          </Text>
        </View>
      </View>

      {/* Account & Membership Card (Free / Monthly / Yearly / Lifetime) */}
      <View
        style={[
          styles.card,
          SHADOW.card,
          {
            backgroundColor: theme.surface,
            borderColor: isPro ? theme.primary : theme.border,
            borderRadius: theme.cardRadius,
          },
        ]}
      >
        <View style={styles.cardHeader}>
          <View style={styles.cardTitleRow}>
            <Ionicons
              name={isLoggedIn ? 'person-circle-outline' : 'log-in-outline'}
              size={20}
              color={theme.primaryDark}
            />
            <Text style={[styles.cardTitle, { color: theme.text }]}>
              Tài khoản &amp; Gói thành viên
            </Text>
          </View>
          {isLoggedIn && user && (
            <View
              style={[
                styles.planBadge,
                {
                  backgroundColor: isPro ? theme.primary : theme.primarySoft,
                },
              ]}
            >
              <Text
                style={[
                  styles.planBadgeText,
                  { color: isPro ? '#FFFFFF' : theme.primaryDark },
                ]}
              >
                {getPlanDisplayLabel(user.subscription.plan, user.subscription.status)}
              </Text>
            </View>
          )}
        </View>

        {isLoggedIn && user ? (
          <>
            <View style={[styles.accountInfoBox, { backgroundColor: theme.background }]}>
              <Text style={[styles.accountName, { color: theme.text }]}>{user.name}</Text>
              <Text style={[styles.accountEmail, { color: theme.textSecondary }]}>
                {user.email}
              </Text>
              {isPro && (
                <Text style={[styles.accountMeta, { color: theme.primaryDark }]}>
                  {user.subscription.plan === 'lifetime'
                    ? '✓ Đã mở khóa trọn đời'
                    : user.subscription.expiresAt
                      ? `✓ Hiệu lực đến ${formatExpiryVi(user.subscription.expiresAt)}`
                      : '✓ Đang hoạt động'}
                </Text>
              )}
            </View>
            <View style={styles.accountActionsRow}>
              <TouchableOpacity
                style={[
                  styles.accountPrimaryBtn,
                  { backgroundColor: theme.primary, borderRadius: theme.buttonRadius },
                ]}
                onPress={onOpenUpgrade}
                activeOpacity={0.85}
              >
                <Ionicons name="sparkles" size={15} color="#FFFFFF" />
                <Text style={styles.accountPrimaryText}>
                  {isPro ? 'Xem gói Pro' : 'Nâng cấp Pro'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.accountSecondaryBtn,
                  {
                    backgroundColor: theme.background,
                    borderColor: theme.border,
                    borderRadius: theme.buttonRadius,
                  },
                ]}
                onPress={() =>
                  confirmAction({
                    title: 'Đăng xuất tài khoản?',
                    message: 'Dữ liệu bữa ăn trên máy vẫn được giữ nguyên. Bạn có thể đăng nhập lại bất cứ lúc nào.',
                    confirmText: 'Đăng xuất',
                    destructive: true,
                    onConfirm: () => {
                      logout();
                    },
                  })
                }
              >
                <Text style={[styles.accountSecondaryText, { color: theme.textSecondary }]}>
                  Đăng xuất
                </Text>
              </TouchableOpacity>
            </View>
          </>
        ) : (
          <>
            <Text style={[styles.accountGuestDesc, { color: theme.textSecondary }]}>
              Đăng nhập hoặc tạo tài khoản miễn phí để lưu gói thành viên (Tháng · Năm · Trọn đời) trên mọi thiết bị.
            </Text>
            <View style={styles.accountActionsRow}>
              <TouchableOpacity
                style={[
                  styles.accountPrimaryBtn,
                  { backgroundColor: theme.primary, borderRadius: theme.buttonRadius },
                ]}
                onPress={() => onOpenAuth('login')}
                activeOpacity={0.85}
              >
                <Text style={styles.accountPrimaryText}>Đăng nhập</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.accountSecondaryBtn,
                  {
                    backgroundColor: theme.primarySoft,
                    borderColor: theme.primaryBorder,
                    borderRadius: theme.buttonRadius,
                  },
                ]}
                onPress={() => onOpenAuth('register')}
                activeOpacity={0.85}
              >
                <Text style={[styles.accountSecondaryText, { color: theme.primaryDark }]}>
                  Tạo tài khoản
                </Text>
              </TouchableOpacity>
            </View>
            <TouchableOpacity style={styles.previewProLink} onPress={onOpenUpgrade}>
              <Text style={[styles.previewProText, { color: theme.primaryDark }]}>
                Xem các gói Pro (Tháng · Năm · Trọn đời) →
              </Text>
            </TouchableOpacity>
          </>
        )}
      </View>

      {/* Weight-loss plan card */}
      <View
        style={[
          styles.card,
          SHADOW.card,
          {
            backgroundColor: theme.surface,
            borderColor: theme.border,
            borderRadius: theme.cardRadius,
          },
        ]}
      >
        <View style={styles.cardHeader}>
          <View style={styles.cardTitleRow}>
            <Ionicons name="fitness-outline" size={18} color={theme.primaryDark} />
            <Text style={[styles.cardTitle, { color: theme.text }]}>
              {content.sectionTexts.profilePlanTitle}
            </Text>
          </View>
        </View>

        <View
          style={[
            styles.planGrid,
            { backgroundColor: theme.background, borderRadius: theme.buttonRadius },
          ]}
        >
          <View style={styles.planCell}>
            <Text style={[styles.planVal, { color: theme.text }]}>
              {profile.dailyCalorieTarget.toLocaleString('vi-VN')}
            </Text>
            <Text style={[styles.planLabel, { color: theme.textSecondary }]}>
              kcal / ngày
            </Text>
          </View>
          <View style={styles.planCell}>
            <Text style={[styles.planVal, { color: theme.protein }]}>
              {profile.proteinTargetG}g
            </Text>
            <Text style={[styles.planLabel, { color: theme.textSecondary }]}>
              Đạm mục tiêu
            </Text>
          </View>
          <View style={styles.planCell}>
            <Text style={[styles.planVal, { color: theme.text }]}>
              {profile.targetWeightKg} kg
            </Text>
            <Text style={[styles.planLabel, { color: theme.textSecondary }]}>
              Mục tiêu
            </Text>
          </View>
        </View>

        <View style={[styles.detailRow, { borderBottomColor: theme.divider }]}>
          <Text style={[styles.detailLabel, { color: theme.textSecondary }]}>
            BMR / TDEE
          </Text>
          <Text style={[styles.detailVal, { color: theme.text }]}>
            {profile.bmr} / {profile.tdee} kcal
          </Text>
        </View>
        <View style={[styles.detailRow, { borderBottomColor: theme.divider }]}>
          <Text style={[styles.detailLabel, { color: theme.textSecondary }]}>
            Vận động
          </Text>
          <Text style={[styles.detailVal, { color: theme.text }]}>
            {ACTIVITY_LABELS[profile.activityLevel].title}
          </Text>
        </View>
        <View style={[styles.detailRow, { borderBottomColor: theme.divider }]}>
          <Text style={[styles.detailLabel, { color: theme.textSecondary }]}>
            Tốc độ
          </Text>
          <Text style={[styles.detailVal, { color: theme.text }]}>
            {PACE_LABELS[profile.pace].title}
          </Text>
        </View>

        <Text style={[styles.label, { color: theme.textSecondary, marginTop: 14 }]}>
          Cập nhật cân nặng hiện tại (kg)
        </Text>
        <View style={styles.weightRow}>
          <TextInput
            style={[
              styles.weightInput,
              {
                backgroundColor: theme.background,
                borderColor: theme.border,
                color: theme.text,
                borderRadius: theme.buttonRadius,
              },
            ]}
            value={newWeightText}
            onChangeText={setNewWeightText}
            keyboardType="decimal-pad"
            placeholder="65"
            placeholderTextColor={theme.textMuted}
          />
          <TouchableOpacity
            style={[
              styles.updateWeightBtn,
              { backgroundColor: theme.primary, borderRadius: theme.buttonRadius },
            ]}
            onPress={handleUpdateWeight}
          >
            <Text style={styles.updateWeightText}>{content.buttons.profileUpdateWeight}</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={styles.resetBtn} onPress={onResetOnboarding}>
          <Ionicons name="refresh-outline" size={16} color={theme.textSecondary} />
          <Text style={[styles.resetBtnText, { color: theme.textSecondary }]}>
            {content.buttons.profileResetPlan}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Health Connect sync card */}
      <View
        style={[
          styles.card,
          SHADOW.card,
          {
            backgroundColor: theme.surface,
            borderColor: theme.border,
            borderRadius: theme.cardRadius,
          },
        ]}
      >
        <View style={styles.cardHeader}>
          <View style={styles.cardTitleRow}>
            <Ionicons name="heart-outline" size={18} color={theme.primaryDark} />
            <Text style={[styles.cardTitle, { color: theme.text }]}>
              Kết nối ứng dụng Sức khỏe
            </Text>
          </View>
          <View
            style={[
              styles.modeBadge,
              { backgroundColor: healthPrefs.connected ? theme.primarySoft : theme.surfaceAlt },
            ]}
          >
            <Text
              style={[
                styles.modeBadgeText,
                { color: healthPrefs.connected ? theme.primaryDark : theme.textSecondary },
              ]}
            >
              {healthPrefs.connected ? 'Đã kết nối' : 'Health Connect'}
            </Text>
          </View>
        </View>
        <Text style={[styles.switchSub, { color: theme.textSecondary, marginBottom: 10 }]}>
          Tự động đồng bộ 2 chiều bước chân, calo vận động, cân nặng &amp; bữa ăn với Samsung Health, Xiaomi (Mi Fitness / Zepp), Garmin, Fitbit, Strava thông qua Google Health Connect.
        </Text>
        {healthPrefs.connected && (
          <View
            style={[
              styles.planGrid,
              { backgroundColor: theme.background, borderRadius: theme.buttonRadius, marginBottom: 10 },
            ]}
          >
            <View style={styles.planCell}>
              <Text style={[styles.planVal, { color: theme.text }]}>
                {healthPrefs.todaySteps.toLocaleString('vi-VN')}
              </Text>
              <Text style={[styles.planLabel, { color: theme.textSecondary }]}>Bước hôm nay</Text>
            </View>
            <View style={styles.planCell}>
              <Text style={[styles.planVal, { color: theme.primaryDark }]}>
                {healthPrefs.todayActiveCalories}
              </Text>
              <Text style={[styles.planLabel, { color: theme.textSecondary }]}>kcal vận động</Text>
            </View>
            <View style={styles.planCell}>
              <Text style={[styles.planVal, { color: theme.text }]}>
                {healthPrefs.latestWeightKg ? `${healthPrefs.latestWeightKg} kg` : '--'}
              </Text>
              <Text style={[styles.planLabel, { color: theme.textSecondary }]}>Cân nặng gần nhất</Text>
            </View>
          </View>
        )}
        <TouchableOpacity
          style={[
            styles.updateWeightBtn,
            {
              backgroundColor: healthAvail.supported ? theme.primary : theme.surfaceAlt,
              borderRadius: theme.buttonRadius,
              alignItems: 'center',
              justifyContent: 'center',
            },
          ]}
          disabled={healthBusy}
          onPress={async () => {
            if (!healthAvail.supported) {
              notify('Thông tin Health Connect', healthAvail.reason || 'Chỉ hỗ trợ trên bản Android (.apk / CH Play).');
              return;
            }
            setHealthBusy(true);
            try {
              await onSyncHealth();
            } finally {
              setHealthBusy(false);
            }
          }}
        >
          <Text
            style={[
              styles.updateWeightText,
              { color: healthAvail.supported ? '#FFFFFF' : theme.textSecondary },
            ]}
          >
            {healthBusy
              ? 'Đang đồng bộ...'
              : healthPrefs.connected
                ? 'Đồng bộ lại ngay'
                : 'Kết nối & Đồng bộ Health Connect'}
          </Text>
        </TouchableOpacity>
        {!healthAvail.supported && (
          <Text style={[styles.switchSub, { color: theme.textMuted, marginTop: 6 }]}>
            {healthAvail.reason}
          </Text>
        )}
      </View>

      {/* Reminders card */}
      <View
        style={[
          styles.card,
          SHADOW.card,
          {
            backgroundColor: theme.surface,
            borderColor: theme.border,
            borderRadius: theme.cardRadius,
          },
        ]}
      >
        <View style={styles.cardHeader}>
          <View style={styles.cardTitleRow}>
            <Ionicons name="notifications-outline" size={18} color={theme.primaryDark} />
            <Text style={[styles.cardTitle, { color: theme.text }]}>
              {content.sectionTexts.profileRemindersTitle}
            </Text>
          </View>
          {Platform.OS === 'web' && (
            <View style={[styles.modeBadge, { backgroundColor: theme.surfaceAlt }]}>
              <Text style={[styles.modeBadgeText, { color: theme.textSecondary }]}>
                Chỉ mobile
              </Text>
            </View>
          )}
        </View>

        <View style={[styles.switchRow, { borderBottomColor: theme.divider }]}>
          <View style={styles.switchTextWrap}>
            <Text style={[styles.switchTitle, { color: theme.text }]}>
              Nhắc ghi bữa ăn
            </Text>
            <Text style={[styles.switchSub, { color: theme.textSecondary }]}>
              7:30 sáng · 12:00 trưa · 18:30 tối
            </Text>
          </View>
          <Switch
            value={reminders.meals}
            disabled={reminderBusy}
            onValueChange={(v) => handleToggleReminder('meals', v)}
            trackColor={{ false: theme.border, true: theme.primaryBorder }}
            thumbColor={reminders.meals ? theme.primary : '#FFFFFF'}
          />
        </View>

        <View style={[styles.switchRow, { borderBottomColor: theme.divider }]}>
          <View style={styles.switchTextWrap}>
            <Text style={[styles.switchTitle, { color: theme.text }]}>
              Nhắc uống nước
            </Text>
            <Text style={[styles.switchSub, { color: theme.textSecondary }]}>
              9:00 · 11:00 · 14:00 · 16:00 · 20:00
            </Text>
          </View>
          <Switch
            value={reminders.water}
            disabled={reminderBusy}
            onValueChange={(v) => handleToggleReminder('water', v)}
            trackColor={{ false: theme.border, true: theme.primaryBorder }}
            thumbColor={reminders.water ? theme.primary : '#FFFFFF'}
          />
        </View>

        <View style={[styles.switchRow, { borderBottomWidth: 0 }]}>
          <View style={styles.switchTextWrap}>
            <Text style={[styles.switchTitle, { color: theme.text }]}>
              Nhắc cân nặng buổi sáng
            </Text>
            <Text style={[styles.switchSub, { color: theme.textSecondary }]}>
              7:00 mỗi sáng để theo dõi xu hướng chuẩn
            </Text>
          </View>
          <Switch
            value={reminders.weighIn}
            disabled={reminderBusy}
            onValueChange={(v) => handleToggleReminder('weighIn', v)}
            trackColor={{ false: theme.border, true: theme.primaryBorder }}
            thumbColor={reminders.weighIn ? theme.primary : '#FFFFFF'}
          />
        </View>
      </View>

      {/* Transparency Note */}
      <View
        style={[
          styles.noteCard,
          {
            backgroundColor: theme.surface,
            borderColor: theme.border,
            borderRadius: theme.cardRadius,
          },
        ]}
      >
        <Text style={[styles.noteTitle, { color: theme.text }]}>
          {content.sectionTexts.profileTransparencyTitle}
        </Text>
        <Text style={[styles.noteText, { color: theme.textSecondary }]}>
          {content.transparencyNote}
        </Text>
      </View>
      <CustomBlocksRenderer screen="profile" position="bottom" onNavigateTab={onNavigateTab} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    padding: 16,
    paddingBottom: 34,
  },
  heroCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    padding: 16,
    marginBottom: 14,
  },
  avatarCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 20,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  heroName: {
    fontSize: 17,
    fontWeight: '800',
  },
  heroSub: {
    fontSize: 12.5,
    marginTop: 2,
    fontWeight: '500',
  },
  goalChip: {
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  goalChipText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  card: {
    borderWidth: 1,
    padding: 16,
    marginBottom: 14,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 10,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flex: 1,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  modeBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  modeBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 6,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: 10,
  },
  switchTextWrap: {
    flex: 1,
  },
  switchTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  switchSub: {
    fontSize: 11.5,
    marginTop: 2,
  },
  planGrid: {
    flexDirection: 'row',
    paddingVertical: 12,
    marginBottom: 12,
  },
  planCell: {
    flex: 1,
    alignItems: 'center',
  },
  planVal: {
    fontSize: 18,
    fontWeight: '800',
  },
  planLabel: {
    fontSize: 11,
    marginTop: 2,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 7,
    borderBottomWidth: 1,
  },
  detailLabel: {
    fontSize: 13,
  },
  detailVal: {
    fontSize: 13,
    fontWeight: '700',
  },
  weightRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  weightInput: {
    width: 90,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
  },
  updateWeightBtn: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
  },
  updateWeightText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 14,
    paddingVertical: 8,
  },
  resetBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
  noteCard: {
    padding: 15,
    borderWidth: 1,
    marginBottom: 10,
  },
  noteTitle: {
    fontSize: 14,
    fontWeight: '800',
    marginBottom: 6,
  },
  noteText: {
    fontSize: 12.5,
    lineHeight: 19,
  },
  planBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  planBadgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  accountInfoBox: {
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  accountName: {
    fontSize: 15,
    fontWeight: '800',
  },
  accountEmail: {
    fontSize: 12.5,
    marginTop: 2,
  },
  accountMeta: {
    fontSize: 12,
    fontWeight: '700',
    marginTop: 5,
  },
  accountGuestDesc: {
    fontSize: 12.5,
    lineHeight: 18,
    marginBottom: 12,
  },
  accountActionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  accountPrimaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
  },
  accountPrimaryText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
  accountSecondaryBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 11,
    borderWidth: 1,
  },
  accountSecondaryText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  previewProLink: {
    alignItems: 'center',
    paddingTop: 10,
  },
  previewProText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
});
