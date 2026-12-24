import React, { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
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
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '../theme/colors';
import { VietnameseFoodItem } from '../types';
import { notify } from '../utils/dialog';
import { createId } from '../utils/nutrition';

interface CustomFoodModalProps {
  visible: boolean;
  onClose: () => void;
  onSave: (food: VietnameseFoodItem) => void;
}

export function CustomFoodModal({
  visible,
  onClose,
  onSave,
}: CustomFoodModalProps) {
  const insets = useSafeAreaInsets();
  const [name, setName] = useState('');
  const [unitLabel, setUnitLabel] = useState('1 phần');
  const [gramsText, setGramsText] = useState('100');
  const [caloriesText, setCaloriesText] = useState('');
  const [proteinText, setProteinText] = useState('0');
  const [carbsText, setCarbsText] = useState('0');
  const [fatText, setFatText] = useState('0');
  const [oilSensitive, setOilSensitive] = useState(false);

  const parseNum = (val: string) => {
    const n = parseFloat(val.replace(',', '.'));
    return Number.isFinite(n) && n >= 0 ? n : 0;
  };

  const macroHint = useMemo(() => {
    const cal = parseNum(caloriesText);
    const p = parseNum(proteinText);
    const c = parseNum(carbsText);
    const f = parseNum(fatText);
    const fromMacro = Math.round(4 * p + 4 * c + 9 * f);
    if (cal <= 0 && fromMacro <= 0) return null;
    const diff = Math.abs(cal - fromMacro);
    return { fromMacro, diff, mismatch: cal > 0 && fromMacro > 0 && diff > 45 };
  }, [caloriesText, proteinText, carbsText, fatText]);

  const resetForm = () => {
    setName('');
    setUnitLabel('1 phần');
    setGramsText('100');
    setCaloriesText('');
    setProteinText('0');
    setCarbsText('0');
    setFatText('0');
    setOilSensitive(false);
  };

  const handleSave = () => {
    const cleanName = name.trim();
    if (!cleanName) {
      notify('Thiếu tên món', 'Vui lòng nhập tên món ăn của bạn.');
      return;
    }

    const calories = Math.round(parseNum(caloriesText));
    if (calories <= 0) {
      notify('Thiếu số calo', 'Vui lòng nhập lượng năng lượng (kcal) lớn hơn 0.');
      return;
    }

    const defaultGrams = Math.max(1, Math.round(parseNum(gramsText)) || 100);
    const protein = Math.round(parseNum(proteinText) * 10) / 10;
    const carbs = Math.round(parseNum(carbsText) * 10) / 10;
    const fat = Math.round(parseNum(fatText) * 10) / 10;

    const food: VietnameseFoodItem = {
      id: createId('custom'),
      name: cleanName,
      aliases: [cleanName.toLowerCase()],
      category: 'custom',
      unitLabel: unitLabel.trim() || '1 phần',
      defaultGrams,
      calories,
      protein,
      carbs,
      fat,
      oilSensitive,
      emoji: '⭐',
      description: 'Món ăn bạn tự tạo và lưu riêng trên máy.',
    };

    onSave(food);
    resetForm();
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
      <KeyboardAvoidingView
        style={[styles.container, { paddingTop: Math.max(12, insets.top) }]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn} hitSlop={10}>
            <Ionicons name="close" size={24} color={COLORS.text} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Tạo món của tôi</Text>
          <View style={styles.closeBtn} />
        </View>

        <ScrollView
          contentContainerStyle={[
            styles.content,
            { paddingBottom: 110 + insets.bottom },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.label}>Tên món ăn *</Text>
          <TextInput
            style={styles.input}
            value={name}
            onChangeText={setName}
            placeholder="VD: Cơm mẹ nấu, Sinh tố protein sáng..."
            placeholderTextColor={COLORS.textMuted}
          />

          <View style={styles.row}>
            <View style={styles.col}>
              <Text style={styles.label}>Đơn vị</Text>
              <TextInput
                style={styles.input}
                value={unitLabel}
                onChangeText={setUnitLabel}
                placeholder="1 tô / 1 hộp"
                placeholderTextColor={COLORS.textMuted}
              />
            </View>
            <View style={styles.col}>
              <Text style={styles.label}>Khối lượng (g)</Text>
              <TextInput
                style={styles.input}
                value={gramsText}
                onChangeText={setGramsText}
                keyboardType="numeric"
                placeholder="100"
                placeholderTextColor={COLORS.textMuted}
              />
            </View>
          </View>

          <Text style={styles.label}>Năng lượng (kcal) *</Text>
          <TextInput
            style={styles.input}
            value={caloriesText}
            onChangeText={setCaloriesText}
            keyboardType="numeric"
            placeholder="VD: 320"
            placeholderTextColor={COLORS.textMuted}
          />

          <View style={styles.row}>
            <View style={styles.col}>
              <Text style={styles.label}>Đạm (g)</Text>
              <TextInput
                style={styles.input}
                value={proteinText}
                onChangeText={setProteinText}
                keyboardType="decimal-pad"
                placeholder="0"
                placeholderTextColor={COLORS.textMuted}
              />
            </View>
            <View style={styles.col}>
              <Text style={styles.label}>Tinh bột (g)</Text>
              <TextInput
                style={styles.input}
                value={carbsText}
                onChangeText={setCarbsText}
                keyboardType="decimal-pad"
                placeholder="0"
                placeholderTextColor={COLORS.textMuted}
              />
            </View>
            <View style={styles.col}>
              <Text style={styles.label}>Béo (g)</Text>
              <TextInput
                style={styles.input}
                value={fatText}
                onChangeText={setFatText}
                keyboardType="decimal-pad"
                placeholder="0"
                placeholderTextColor={COLORS.textMuted}
              />
            </View>
          </View>

          {macroHint && (
            <View
              style={[
                styles.hintBox,
                macroHint.mismatch ? styles.hintWarn : styles.hintOk,
              ]}
            >
              <Text
                style={[
                  styles.hintText,
                  { color: macroHint.mismatch ? '#92400E' : '#065F46' },
                ]}
              >
                Tính từ Macro (4P + 4C + 9F): ~{macroHint.fromMacro} kcal
                {macroHint.mismatch
                  ? ` — lệch ${macroHint.diff} kcal so với số bạn nhập, hãy kiểm tra lại nhãn nhé.`
                  : ' — khớp rất tốt!'}
              </Text>
            </View>
          )}

          <View style={styles.switchRow}>
            <View style={styles.switchTextWrap}>
              <Text style={styles.switchTitle}>Món nhạy dầu mỡ / nước sốt</Text>
              <Text style={styles.switchSub}>
                Bật nếu món chiên, xào, kho để chỉnh nhanh Ít / Nhiều dầu
              </Text>
            </View>
            <Switch
              value={oilSensitive}
              onValueChange={setOilSensitive}
              trackColor={{ false: COLORS.border, true: COLORS.primaryBorder }}
              thumbColor={oilSensitive ? COLORS.primary : '#FFFFFF'}
            />
          </View>
        </ScrollView>

        <View
          style={[
            styles.footer,
            { paddingBottom: Math.max(16, insets.bottom + 8) },
          ]}
        >
          <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
            <Ionicons name="checkmark-circle" size={20} color="#FFFFFF" />
            <Text style={styles.saveBtnText}>Lưu vào Món của tôi</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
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
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
  },
  content: {
    padding: 16,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
    marginBottom: 6,
    marginTop: 10,
  },
  input: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.text,
  },
  row: {
    flexDirection: 'row',
    gap: 10,
  },
  col: {
    flex: 1,
  },
  hintBox: {
    borderRadius: 12,
    padding: 10,
    marginTop: 12,
  },
  hintOk: {
    backgroundColor: COLORS.primarySoft,
  },
  hintWarn: {
    backgroundColor: COLORS.warningSoft,
  },
  hintText: {
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '500',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    marginTop: 16,
    gap: 12,
  },
  switchTextWrap: {
    flex: 1,
  },
  switchTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
  },
  switchSub: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 2,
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
    paddingVertical: 14,
  },
  saveBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
