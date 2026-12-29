import React, { useState } from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppConfig } from '../context/AppConfigContext';
import { useAuth } from '../context/AuthContext';
import { formatExpiryVi, getPlanDisplayLabel } from '../services/authService';
import { SHADOW } from '../theme/colors';
import { SubscriptionPlan } from '../types';
import { notify } from '../utils/dialog';

interface PlanOption {
  id: Exclude<SubscriptionPlan, 'free'>;
  name: string;
  price: string;
  period: string;
  badge?: string;
  desc: string;
}

const PAID_PLANS: PlanOption[] = [
  {
    id: 'monthly',
    name: 'Gói Tháng',
    price: '49.000đ',
    period: '/ tháng',
    desc: 'Linh hoạt từng tháng, phù hợp bắt đầu giảm cân.',
  },
  {
    id: 'yearly',
    name: 'Gói Năm',
    price: '399.000đ',
    period: '/ năm',
    badge: 'Phổ biến nhất · Tiết kiệm 32%',
    desc: 'Chỉ ~33.000đ/tháng · Đồng hành trọn vẹn cả năm.',
  },
  {
    id: 'lifetime',
    name: 'Gói Trọn Đời',
    price: '899.000đ',
    period: '1 lần duy nhất',
    badge: 'Dùng mãi mãi',
    desc: 'Thanh toán một lần, mở khóa trọn đời không cần gia hạn.',
  },
];

const PRO_BENEFITS = [
  'Quét ảnh món ăn & tách thành phần không giới hạn',
  'Chấm kỹ thuật tập luyện & biểu đồ góc khớp chuyên sâu',
  'Đồng bộ gói thành viên trên iPhone, Android & Web',
  'Trải nghiệm mượt mà, không quảng cáo & ưu tiên tính năng mới',
];

interface UpgradeModalProps {
  visible: boolean;
  onClose: () => void;
  onRequireAuth: () => void;
}

export function UpgradeModal({ visible, onClose, onRequireAuth }: UpgradeModalProps) {
  const { theme, content } = useAppConfig();
  const { user, isLoggedIn, isPro, refreshMe } = useAuth();
  const [selectedPlan, setSelectedPlan] = useState<Exclude<SubscriptionPlan, 'free'>>('yearly');

  const activePlan = PAID_PLANS.find((p) => p.id === selectedPlan) || PAID_PLANS[1];

  const handleContinue = () => {
    if (!isLoggedIn || !user) {
      onClose();
      onRequireAuth();
      return;
    }
    notify(
      `Đăng ký ${activePlan.name} (${activePlan.price})`,
      `Tài khoản: ${user.email}\n\nCổng thanh toán tự động (VietQR / App Store / CH Play) đang chuẩn bị mở. Bạn có thể gửi email "${user.email}" cho quản trị viên để kích hoạt ngay ${activePlan.name} trên hệ thống.`
    );
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, SHADOW.floating, { backgroundColor: theme.surface }]}>
          <View style={styles.headerRow}>
            <View style={[styles.proPill, { backgroundColor: theme.primarySoft }]}>
              <Ionicons name="sparkles" size={14} color={theme.primaryDark} />
              <Text style={[styles.proPillText, { color: theme.primaryDark }]}>
                {content.appName} PRO
              </Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={[styles.closeBtn, { backgroundColor: theme.background }]}
            >
              <Ionicons name="close" size={20} color={theme.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollBody}>
            <Text style={[styles.title, { color: theme.text }]}>
              Nâng cấp gói thành viên
            </Text>
            <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
              Chọn gói Tháng, Năm hoặc Trọn đời phù hợp với mục tiêu của bạn.
            </Text>

            {isPro && user && (
              <View
                style={[
                  styles.activeProBox,
                  { backgroundColor: theme.primarySoft, borderColor: theme.primaryBorder },
                ]}
              >
                <Ionicons name="checkmark-circle" size={22} color={theme.primaryDark} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.activeProTitle, { color: theme.primaryDark }]}>
                    Bạn đang dùng {getPlanDisplayLabel(user.subscription.plan, user.subscription.status)}
                  </Text>
                  <Text style={[styles.activeProSub, { color: theme.textSecondary }]}>
                    {user.subscription.plan === 'lifetime'
                      ? 'Quyền lợi trọn đời không giới hạn thời gian.'
                      : user.subscription.expiresAt
                        ? `Hiệu lực đến ${formatExpiryVi(user.subscription.expiresAt)}`
                        : 'Đang hoạt động'}
                  </Text>
                </View>
              </View>
            )}

            <View style={styles.planList}>
              {PAID_PLANS.map((plan) => {
                const selected = selectedPlan === plan.id;
                return (
                  <TouchableOpacity
                    key={plan.id}
                    style={[
                      styles.planCard,
                      {
                        backgroundColor: selected ? theme.primarySoft : theme.background,
                        borderColor: selected ? theme.primary : theme.border,
                        borderWidth: selected ? 2 : 1,
                      },
                    ]}
                    onPress={() => setSelectedPlan(plan.id)}
                    activeOpacity={0.85}
                  >
                    <View style={styles.planTop}>
                      <View style={{ flex: 1 }}>
                        <View style={styles.planTitleRow}>
                          <Text style={[styles.planName, { color: theme.text }]}>
                            {plan.name}
                          </Text>
                          {plan.badge && (
                            <View
                              style={[
                                styles.badge,
                                { backgroundColor: selected ? theme.primary : theme.primarySoft },
                              ]}
                            >
                              <Text
                                style={[
                                  styles.badgeText,
                                  { color: selected ? '#FFFFFF' : theme.primaryDark },
                                ]}
                              >
                                {plan.badge}
                              </Text>
                            </View>
                          )}
                        </View>
                        <Text style={[styles.planDesc, { color: theme.textSecondary }]}>
                          {plan.desc}
                        </Text>
                      </View>
                      <View style={styles.priceCol}>
                        <Text style={[styles.priceText, { color: theme.primaryDark }]}>
                          {plan.price}
                        </Text>
                        <Text style={[styles.periodText, { color: theme.textMuted }]}>
                          {plan.period}
                        </Text>
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={[styles.benefitsCard, { backgroundColor: theme.background }]}>
              <Text style={[styles.benefitsTitle, { color: theme.text }]}>
                Quyền lợi thành viên Pro
              </Text>
              {PRO_BENEFITS.map((b) => (
                <View key={b} style={styles.benefitRow}>
                  <Ionicons name="checkmark-circle" size={17} color={theme.primary} />
                  <Text style={[styles.benefitText, { color: theme.textSecondary }]}>{b}</Text>
                </View>
              ))}
            </View>

            <TouchableOpacity
              style={[styles.ctaBtn, { backgroundColor: theme.primary }]}
              onPress={handleContinue}
              activeOpacity={0.85}
            >
              <Text style={styles.ctaText}>
                {!isLoggedIn
                  ? 'Đăng nhập / Tạo tài khoản để nâng cấp'
                  : `Chọn ${activePlan.name} · ${activePlan.price}`}
              </Text>
            </TouchableOpacity>

            {isLoggedIn && (
              <TouchableOpacity
                style={styles.refreshBtn}
                onPress={async () => {
                  await refreshMe();
                  notify('Đã kiểm tra gói thành viên', 'Trạng thái tài khoản của bạn đã được đồng bộ mới nhất.');
                }}
              >
                <Text style={[styles.refreshText, { color: theme.textSecondary }]}>
                  Đã thanh toán? Chạm để cập nhật trạng thái gói
                </Text>
              </TouchableOpacity>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 26,
    maxHeight: '92%',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  proPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  proPillText: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollBody: {
    paddingBottom: 8,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 13.5,
    lineHeight: 19,
    marginTop: 4,
    marginBottom: 14,
  },
  activeProBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 16,
    padding: 12,
    marginBottom: 14,
  },
  activeProTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  activeProSub: {
    fontSize: 12,
    marginTop: 2,
  },
  planList: {
    gap: 10,
    marginBottom: 14,
  },
  planCard: {
    borderRadius: 18,
    padding: 14,
  },
  planTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  planTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 4,
  },
  planName: {
    fontSize: 15.5,
    fontWeight: '800',
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  badgeText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  planDesc: {
    fontSize: 12,
    lineHeight: 17,
  },
  priceCol: {
    alignItems: 'flex-end',
  },
  priceText: {
    fontSize: 18,
    fontWeight: '800',
  },
  periodText: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  benefitsCard: {
    borderRadius: 16,
    padding: 14,
    gap: 8,
    marginBottom: 16,
  },
  benefitsTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    marginBottom: 2,
  },
  benefitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  benefitText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 17,
  },
  ctaBtn: {
    borderRadius: 16,
    paddingVertical: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  refreshBtn: {
    alignItems: 'center',
    paddingVertical: 11,
    marginTop: 4,
  },
  refreshText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
});
