import React, { useMemo, useState } from 'react';
import {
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
import { EXERCISE_ACTIVITIES } from '../data/exercises';
import { COLORS, SHADOW } from '../theme/colors';
import { ExerciseEntry } from '../types';
import { notify } from '../utils/dialog';
import { createId, exerciseCalories } from '../utils/nutrition';

interface ExerciseModalProps {
  visible: boolean;
  dateKey: string;
  weightKg: number;
  onClose: () => void;
  onSave: (entry: ExerciseEntry) => void;
}

const MINUTE_PRESETS = [15, 30, 45, 60];

export function ExerciseModal({
  visible,
  dateKey,
  weightKg,
  onClose,
  onSave,
}: ExerciseModalProps) {
  const insets = useSafeAreaInsets();
  const [selectedId, setSelectedId] = useState(EXERCISE_ACTIVITIES[0].id);
  const [minutesText, setMinutesText] = useState('30');

  const activity = useMemo(
    () =>
      EXERCISE_ACTIVITIES.find((a) => a.id === selectedId) ?? EXERCISE_ACTIVITIES[0],
    [selectedId]
  );

  const minutes = Math.max(0, parseInt(minutesText, 10) || 0);
  const burned = exerciseCalories(activity.met, weightKg, minutes);

  const handleSave = () => {
    if (minutes <= 0 || minutes > 300) {
      notify('Thời gian chưa hợp lệ', 'Vui lòng nhập số phút vận động từ 1 đến 300.');
      return;
    }
    onSave({
      id: createId('ex'),
      dateKey,
      activityId: activity.id,
      name: activity.name,
      minutes,
      caloriesBurned: burned,
    });
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
      <View style={[styles.container, { paddingTop: Math.max(12, insets.top) }]}>
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn} hitSlop={10}>
            <Ionicons name="close" size={24} color={COLORS.text} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Thêm vận động</Text>
          <View style={styles.closeBtn} />
        </View>

        <ScrollView
          contentContainerStyle={[
            styles.content,
            { paddingBottom: 110 + insets.bottom },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.label}>Chọn môn vận động</Text>
          <View style={styles.grid}>
            {EXERCISE_ACTIVITIES.map((act) => {
              const active = act.id === selectedId;
              return (
                <TouchableOpacity
                  key={act.id}
                  style={[styles.actCard, active && styles.actCardActive]}
                  onPress={() => setSelectedId(act.id)}
                >
                  <Text style={styles.actEmoji}>{act.emoji}</Text>
                  <Text
                    style={[styles.actName, active && styles.actNameActive]}
                    numberOfLines={1}
                  >
                    {act.name}
                  </Text>
                  <Text style={styles.actMet}>MET {act.met}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={[styles.label, { marginTop: 16 }]}>Thời lượng (phút)</Text>
          <View style={styles.presetRow}>
            {MINUTE_PRESETS.map((m) => {
              const active = minutes === m;
              return (
                <TouchableOpacity
                  key={m}
                  style={[styles.presetChip, active && styles.presetChipActive]}
                  onPress={() => setMinutesText(String(m))}
                >
                  <Text
                    style={[styles.presetText, active && styles.presetTextActive]}
                  >
                    {m} phút
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <TextInput
            style={styles.input}
            value={minutesText}
            onChangeText={setMinutesText}
            keyboardType="numeric"
            placeholder="Nhập số phút khác..."
            placeholderTextColor={COLORS.textMuted}
          />

          <View style={[styles.previewCard, SHADOW.card]}>
            <Text style={styles.previewLabel}>Ước tính tiêu hao ({weightKg} kg)</Text>
            <Text style={styles.previewValue}>🔥 {burned} kcal</Text>
            <Text style={styles.previewHint}>
              CaloViệt tự cộng 50% (+{Math.round(burned * 0.5)} kcal) vào ngân sách ăn uống để tránh ước tính tập luyện bị dư.
            </Text>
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
            <Text style={styles.saveBtnText}>Lưu vận động (+{burned} kcal)</Text>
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
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textSecondary,
    marginBottom: 10,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  actCard: {
    width: '31.5%',
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 6,
    alignItems: 'center',
    gap: 2,
  },
  actCardActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primarySoft,
  },
  actEmoji: {
    fontSize: 22,
  },
  actName: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.text,
    textAlign: 'center',
  },
  actNameActive: {
    color: COLORS.primaryDark,
  },
  actMet: {
    fontSize: 10,
    color: COLORS.textMuted,
  },
  presetRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  presetChip: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  presetChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  presetText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  presetTextActive: {
    color: '#FFFFFF',
  },
  input: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 16,
  },
  previewCard: {
    backgroundColor: COLORS.primarySoft,
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },
  previewLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.primaryDark,
  },
  previewValue: {
    fontSize: 30,
    fontWeight: '900',
    color: COLORS.text,
    marginVertical: 4,
  },
  previewHint: {
    fontSize: 12,
    color: '#065F46',
    textAlign: 'center',
    lineHeight: 17,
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
