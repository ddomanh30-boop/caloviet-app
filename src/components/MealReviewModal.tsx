import React, { useEffect, useMemo, useState } from 'react';
import {
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS, SHADOW } from '../theme/colors';
import {
  AnalyzedDishItem,
  MealAnalysisResult,
  MealEntry,
  MealSlot,
  OilLevel,
  PortionPreset,
} from '../types';
import { notify } from '../utils/dialog';
import {
  MEAL_SLOT_LABELS,
  OIL_LEVEL_LABELS,
  computeItemMacros,
  computeMealTotals,
  createId,
  getDefaultMealSlotByHour,
} from '../utils/nutrition';

interface MealReviewModalProps {
  visible: boolean;
  initialResult: MealAnalysisResult | null;
  editingEntry: MealEntry | null;
  defaultDateKey: string;
  onClose: () => void;
  onSave: (entry: MealEntry, isUpdate: boolean) => void;
}

const PORTION_PRESETS: Array<{ value: PortionPreset; label: string }> = [
  { value: 0.75, label: 'Ít (0.75x)' },
  { value: 1, label: 'Vừa (1x)' },
  { value: 1.3, label: 'Nhiều (1.3x)' },
];

const OIL_OPTIONS: OilLevel[] = ['low', 'normal', 'high'];
const SLOT_OPTIONS: MealSlot[] = ['breakfast', 'lunch', 'dinner', 'snack'];

export function MealReviewModal({
  visible,
  initialResult,
  editingEntry,
  defaultDateKey,
  onClose,
  onSave,
}: MealReviewModalProps) {
  const insets = useSafeAreaInsets();
  const [dishTitle, setDishTitle] = useState('');
  const [slot, setSlot] = useState<MealSlot>('lunch');
  const [items, setItems] = useState<AnalyzedDishItem[]>([]);
  const [imageUri, setImageUri] = useState<string | undefined>(undefined);
  const [transcript, setTranscript] = useState<string | undefined>(undefined);
  const [mealTip, setMealTip] = useState<string>('');
  const [confidenceNote, setConfidenceNote] = useState<string>('');
  const [isDemoMode, setIsDemoMode] = useState(false);

  useEffect(() => {
    if (!visible) return;

    if (editingEntry) {
      setDishTitle(editingEntry.dishTitle);
      setSlot(editingEntry.slot);
      setItems(editingEntry.items.map((item) => ({ ...item })));
      setImageUri(editingEntry.imageUri);
      setTranscript(undefined);
      setMealTip('');
      setConfidenceNote(editingEntry.sourceNote ?? '');
      setIsDemoMode(false);
    } else if (initialResult) {
      setDishTitle(initialResult.dishTitle);
      setSlot(getDefaultMealSlotByHour());
      setItems(initialResult.items.map((item) => ({ ...item })));
      setImageUri(initialResult.imageUri);
      setTranscript(initialResult.transcript);
      setMealTip(initialResult.mealTip);
      setConfidenceNote(initialResult.confidenceNote);
      setIsDemoMode(initialResult.isDemoMode);
    }
  }, [visible, initialResult, editingEntry]);

  const totals = useMemo(() => computeMealTotals(items), [items]);

  const updateItemPortion = (id: string, nextMultiplier: number) => {
    const clamped = Math.min(4, Math.max(0.2, Math.round(nextMultiplier * 20) / 20));
    setItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, portionMultiplier: clamped } : item
      )
    );
  };

  const updateItemOil = (id: string, oilLevel: OilLevel) => {
    setItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, oilLevel, oilSensitive: true } : item
      )
    );
  };

  const toggleOilSensitive = (id: string) => {
    setItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, oilSensitive: !item.oilSensitive } : item
      )
    );
  };

  const removeItem = (id: string) => {
    setItems((prev) => {
      if (prev.length <= 1) {
        notify(
          'Cần ít nhất 1 món',
          'Nếu bạn không muốn lưu bữa ăn này, hãy bấm nút đóng (X) ở góc trên.'
        );
        return prev;
      }
      return prev.filter((item) => item.id !== id);
    });
  };

  const handleSave = () => {
    if (items.length === 0) return;

    const entry: MealEntry = {
      id: editingEntry ? editingEntry.id : createId('meal'),
      dateKey: editingEntry ? editingEntry.dateKey : defaultDateKey,
      createdAt: editingEntry ? editingEntry.createdAt : new Date().toISOString(),
      slot,
      dishTitle: dishTitle.trim() || items[0].name,
      imageUri,
      items,
      totalCalories: totals.calories,
      totalProtein: totals.protein,
      totalCarbs: totals.carbs,
      totalFat: totals.fat,
      isFavorite: editingEntry?.isFavorite ?? false,
      sourceNote: confidenceNote || undefined,
    };

    onSave(entry, Boolean(editingEntry));
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen">
      <View style={[styles.container, { paddingTop: insets.top }]}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn} hitSlop={10}>
            <Ionicons name="close" size={24} color={COLORS.text} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>
            {editingEntry ? 'Chỉnh sửa bữa ăn' : 'Kiểm tra & chỉnh khẩu phần'}
          </Text>
          <View style={styles.closeBtn} />
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: 120 + insets.bottom },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {/* Demo badge */}
          {isDemoMode && (
            <View style={styles.demoBanner}>
              <Ionicons name="flask-outline" size={16} color={COLORS.warning} />
              <Text style={styles.demoBannerText}>
                Đang xem dữ liệu Demo món Việt. Thêm Gemini API Key ở tab Hồ sơ để phân tích ảnh & giọng nói thật.
              </Text>
            </View>
          )}

          {/* Photo preview */}
          {imageUri ? (
            <Image source={{ uri: imageUri }} style={styles.previewImage} resizeMode="cover" />
          ) : null}

          {/* Voice/text transcript */}
          {transcript ? (
            <View style={styles.transcriptBox}>
              <Text style={styles.transcriptLabel}>Nội dung bạn đã nhập / nói:</Text>
              <Text style={styles.transcriptText}>“{transcript}”</Text>
            </View>
          ) : null}

          {/* Dish title */}
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Tên bữa ăn</Text>
            <TextInput
              style={styles.titleInput}
              value={dishTitle}
              onChangeText={setDishTitle}
              placeholder="VD: Cơm trưa văn phòng"
              placeholderTextColor={COLORS.textMuted}
            />
          </View>

          {/* Meal slot selector */}
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Bữa nào trong ngày?</Text>
            <View style={styles.slotRow}>
              {SLOT_OPTIONS.map((option) => {
                const active = slot === option;
                return (
                  <TouchableOpacity
                    key={option}
                    style={[styles.slotChip, active && styles.slotChipActive]}
                    onPress={() => setSlot(option)}
                  >
                    <Text style={styles.slotEmoji}>{MEAL_SLOT_LABELS[option].emoji}</Text>
                    <Text style={[styles.slotText, active && styles.slotTextActive]}>
                      {MEAL_SLOT_LABELS[option].label.replace('Bữa ', '')}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Live Total Summary */}
          <View style={[styles.summaryCard, SHADOW.card]}>
            <View style={styles.summaryTop}>
              <View>
                <Text style={styles.summarySubtitle}>Tổng năng lượng sau chỉnh</Text>
                <Text style={styles.summaryKcal}>
                  {totals.calories.toLocaleString('vi-VN')}{' '}
                  <Text style={styles.summaryUnit}>kcal</Text>
                </Text>
              </View>
              <View style={styles.gramsPill}>
                <Text style={styles.gramsPillText}>~{totals.grams}g</Text>
              </View>
            </View>

            <View style={styles.macroSummaryRow}>
              <View style={[styles.macroPill, { backgroundColor: COLORS.proteinSoft }]}>
                <Text style={[styles.macroPillValue, { color: COLORS.protein }]}>
                  {Math.round(totals.protein)}g
                </Text>
                <Text style={styles.macroPillLabel}>Đạm</Text>
              </View>
              <View style={[styles.macroPill, { backgroundColor: COLORS.carbSoft }]}>
                <Text style={[styles.macroPillValue, { color: COLORS.carb }]}>
                  {Math.round(totals.carbs)}g
                </Text>
                <Text style={styles.macroPillLabel}>Tinh bột</Text>
              </View>
              <View style={[styles.macroPill, { backgroundColor: COLORS.fatSoft }]}>
                <Text style={[styles.macroPillValue, { color: COLORS.fat }]}>
                  {Math.round(totals.fat)}g
                </Text>
                <Text style={styles.macroPillLabel}>Chất béo</Text>
              </View>
            </View>
          </View>

          {/* Weight-loss tip */}
          {mealTip ? (
            <View style={styles.tipCard}>
              <View style={styles.tipHeader}>
                <Ionicons name="sparkles" size={16} color={COLORS.primaryDark} />
                <Text style={styles.tipTitle}>Gợi ý nhẹ cho người giảm cân</Text>
              </View>
              <Text style={styles.tipBody}>{mealTip}</Text>
            </View>
          ) : null}

          {/* Items list */}
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>
              Chi tiết thành phần ({items.length} món)
            </Text>

            {items.map((item) => {
              const computed = computeItemMacros(item);
              return (
                <View key={item.id} style={[styles.itemCard, SHADOW.card]}>
                  <View style={styles.itemHeader}>
                    <View style={styles.itemInfo}>
                      <Text style={styles.itemName}>{item.name}</Text>
                      <Text style={styles.itemMeta}>
                        {item.cookingMethod} · ~{computed.grams}g · P {Math.round(computed.protein)}g · C{' '}
                        {Math.round(computed.carbs)}g · F {Math.round(computed.fat)}g
                      </Text>
                    </View>
                    <View style={styles.itemRight}>
                      <Text style={styles.itemCalories}>{computed.calories} kcal</Text>
                      <TouchableOpacity
                        onPress={() => removeItem(item.id)}
                        style={styles.deleteItemBtn}
                        hitSlop={8}
                      >
                        <Ionicons name="trash-outline" size={16} color={COLORS.danger} />
                      </TouchableOpacity>
                    </View>
                  </View>

                  {/* Quick portion chips + fine tune */}
                  <View style={styles.controlRow}>
                    <View style={styles.presetGroup}>
                      {PORTION_PRESETS.map((preset) => {
                        const active = Math.abs(item.portionMultiplier - preset.value) < 0.03;
                        return (
                          <TouchableOpacity
                            key={preset.value}
                            style={[styles.presetChip, active && styles.presetChipActive]}
                            onPress={() => updateItemPortion(item.id, preset.value)}
                          >
                            <Text
                              style={[
                                styles.presetText,
                                active && styles.presetTextActive,
                              ]}
                            >
                              {preset.label}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>

                    <View style={styles.stepper}>
                      <TouchableOpacity
                        style={styles.stepBtn}
                        onPress={() =>
                          updateItemPortion(item.id, item.portionMultiplier - 0.1)
                        }
                      >
                        <Text style={styles.stepBtnText}>−</Text>
                      </TouchableOpacity>
                      <Text style={styles.stepValue}>
                        {item.portionMultiplier.toFixed(2).replace(/\.00$/, '').replace(/0$/, '')}x
                      </Text>
                      <TouchableOpacity
                        style={styles.stepBtn}
                        onPress={() =>
                          updateItemPortion(item.id, item.portionMultiplier + 0.1)
                        }
                      >
                        <Text style={styles.stepBtnText}>+</Text>
                      </TouchableOpacity>
                    </View>
                  </View>

                  {/* Oil / sauce level selector */}
                  {item.oilSensitive ? (
                    <View style={styles.oilSection}>
                      <Text style={styles.oilLabel}>Mức dầu mỡ / nước sốt:</Text>
                      <View style={styles.oilRow}>
                        {OIL_OPTIONS.map((oilOpt) => {
                          const active = item.oilLevel === oilOpt;
                          return (
                            <TouchableOpacity
                              key={oilOpt}
                              style={[
                                styles.oilChip,
                                active &&
                                  (oilOpt === 'low'
                                    ? styles.oilChipLow
                                    : oilOpt === 'high'
                                      ? styles.oilChipHigh
                                      : styles.oilChipNormal),
                              ]}
                              onPress={() => updateItemOil(item.id, oilOpt)}
                            >
                              <Text
                                style={[
                                  styles.oilChipText,
                                  active && styles.oilChipTextActive,
                                ]}
                              >
                                {OIL_LEVEL_LABELS[oilOpt].label}
                              </Text>
                              <Text
                                style={[
                                  styles.oilDeltaText,
                                  active && styles.oilChipTextActive,
                                ]}
                              >
                                {OIL_LEVEL_LABELS[oilOpt].deltaText}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    </View>
                  ) : (
                    <TouchableOpacity
                      style={styles.addOilToggle}
                      onPress={() => toggleOilSensitive(item.id)}
                    >
                      <Ionicons
                        name="water-outline"
                        size={14}
                        color={COLORS.textSecondary}
                      />
                      <Text style={styles.addOilToggleText}>
                        Có xào/thêm dầu sốt? Bấm để chỉnh mức dầu
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              );
            })}
          </View>

          {confidenceNote ? (
            <Text style={styles.confidenceNote}>{confidenceNote}</Text>
          ) : null}
        </ScrollView>

        {/* Footer Save CTA */}
        <View
          style={[
            styles.footer,
            { paddingBottom: Math.max(16, insets.bottom + 8) },
          ]}
        >
          <TouchableOpacity style={styles.saveBtn} onPress={handleSave} activeOpacity={0.85}>
            <Ionicons name="checkmark-circle" size={22} color="#FFFFFF" />
            <Text style={styles.saveBtnText}>
              {editingEntry ? 'Cập nhật bữa ăn' : 'Lưu vào nhật ký'} (+
              {totals.calories.toLocaleString('vi-VN')} kcal)
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
  },
  demoBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: COLORS.warningSoft,
    padding: 12,
    borderRadius: 12,
    marginBottom: 14,
  },
  demoBannerText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    color: '#92400E',
    fontWeight: '500',
  },
  previewImage: {
    width: '100%',
    height: 190,
    borderRadius: 16,
    marginBottom: 14,
    backgroundColor: COLORS.surfaceAlt,
  },
  transcriptBox: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
    marginBottom: 14,
  },
  transcriptLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textMuted,
    marginBottom: 4,
  },
  transcriptText: {
    fontSize: 14,
    fontStyle: 'italic',
    color: COLORS.text,
  },
  section: {
    marginBottom: 16,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textSecondary,
    marginBottom: 8,
  },
  titleInput: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.text,
  },
  slotRow: {
    flexDirection: 'row',
    gap: 8,
  },
  slotChip: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 2,
  },
  slotChipActive: {
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.primary,
  },
  slotEmoji: {
    fontSize: 16,
  },
  slotText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  slotTextActive: {
    color: COLORS.primaryDark,
  },
  summaryCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
  },
  summaryTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  summarySubtitle: {
    fontSize: 12,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  summaryKcal: {
    fontSize: 30,
    fontWeight: '800',
    color: COLORS.text,
    marginTop: 2,
  },
  summaryUnit: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  gramsPill: {
    backgroundColor: COLORS.surfaceAlt,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  gramsPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  macroSummaryRow: {
    flexDirection: 'row',
    gap: 8,
  },
  macroPill: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 8,
    alignItems: 'center',
  },
  macroPillValue: {
    fontSize: 16,
    fontWeight: '800',
  },
  macroPillLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  tipCard: {
    backgroundColor: COLORS.primarySoft,
    borderRadius: 14,
    padding: 13,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },
  tipHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  tipTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  tipBody: {
    fontSize: 13,
    lineHeight: 19,
    color: '#065F46',
  },
  itemCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
  },
  itemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 10,
  },
  itemInfo: {
    flex: 1,
  },
  itemName: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.text,
  },
  itemMeta: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 3,
  },
  itemRight: {
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  itemCalories: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  deleteItemBtn: {
    marginTop: 4,
    padding: 2,
  },
  controlRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  presetGroup: {
    flexDirection: 'row',
    gap: 6,
    flexShrink: 1,
  },
  presetChip: {
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 9,
    backgroundColor: COLORS.surfaceAlt,
  },
  presetChipActive: {
    backgroundColor: COLORS.primary,
  },
  presetText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  presetTextActive: {
    color: '#FFFFFF',
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surfaceAlt,
    borderRadius: 10,
    padding: 2,
  },
  stepBtn: {
    width: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
    lineHeight: 18,
  },
  stepValue: {
    minWidth: 38,
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.text,
  },
  oilSection: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.divider,
  },
  oilLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginBottom: 6,
  },
  oilRow: {
    flexDirection: 'row',
    gap: 6,
  },
  oilChip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceAlt,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  oilChipLow: {
    backgroundColor: COLORS.primary,
  },
  oilChipNormal: {
    backgroundColor: COLORS.text,
  },
  oilChipHigh: {
    backgroundColor: COLORS.danger,
  },
  oilChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.text,
  },
  oilDeltaText: {
    fontSize: 10,
    fontWeight: '500',
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  oilChipTextActive: {
    color: '#FFFFFF',
  },
  addOilToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.divider,
  },
  addOilToggleText: {
    fontSize: 11,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  confidenceNote: {
    fontSize: 12,
    lineHeight: 17,
    color: COLORS.textMuted,
    textAlign: 'center',
    marginTop: 4,
    paddingHorizontal: 10,
  },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    paddingVertical: 15,
  },
  saveBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
