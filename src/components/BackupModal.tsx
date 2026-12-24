import React, { useState } from 'react';
import {
  Modal,
  Platform,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '../theme/colors';
import { BackupPayload } from '../types';
import { confirmAction, notify } from '../utils/dialog';

interface BackupModalProps {
  visible: boolean;
  onClose: () => void;
  buildBackup: () => BackupPayload;
  onImport: (payload: BackupPayload) => void;
  onClearAll: () => void;
}

export function BackupModal({
  visible,
  onClose,
  buildBackup,
  onImport,
  onClearAll,
}: BackupModalProps) {
  const insets = useSafeAreaInsets();
  const [exportedText, setExportedText] = useState('');
  const [importText, setImportText] = useState('');

  const handleExport = async () => {
    const json = JSON.stringify(buildBackup(), null, 2);
    setExportedText(json);

    if (Platform.OS !== 'web') {
      try {
        await Share.share({
          message: json,
          title: 'Bản sao lưu CaloViệt',
        });
      } catch {
        // Giữ nguyên text hiển thị để người dùng tự sao chép
      }
    }
  };

  const handleImport = () => {
    const raw = importText.trim();
    if (!raw) {
      notify('Chưa có dữ liệu', 'Hãy dán chuỗi JSON sao lưu vào ô trước khi khôi phục.');
      return;
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      notify('JSON không hợp lệ', 'Chuỗi bạn dán bị lỗi cú pháp JSON. Vui lòng kiểm tra lại.');
      return;
    }

    const candidate = parsed as Partial<BackupPayload>;
    if (candidate?.app !== 'caloviet' || candidate?.version !== 1) {
      notify(
        'Sai định dạng sao lưu',
        'Dữ liệu cần có "app": "caloviet" và "version": 1 từ bản xuất của CaloViệt.'
      );
      return;
    }

    confirmAction({
      title: 'Khôi phục dữ liệu?',
      message:
        'Dữ liệu hiện tại (nhật ký ăn, cân nặng, nước, vận động, món tự tạo) sẽ được thay thế bằng bản sao lưu này. API Key vẫn được giữ nguyên.',
      confirmText: 'Khôi phục ngay',
      onConfirm: () => {
        onImport({
          app: 'caloviet',
          version: 1,
          exportedAt: candidate.exportedAt ?? new Date().toISOString(),
          profile: candidate.profile ?? null,
          meals: Array.isArray(candidate.meals) ? candidate.meals : [],
          weights: Array.isArray(candidate.weights) ? candidate.weights : [],
          water:
            candidate.water && typeof candidate.water === 'object' && !Array.isArray(candidate.water)
              ? candidate.water
              : {},
          exercises: Array.isArray(candidate.exercises) ? candidate.exercises : [],
          customFoods: Array.isArray(candidate.customFoods) ? candidate.customFoods : [],
          favoriteFoodIds: Array.isArray(candidate.favoriteFoodIds)
            ? candidate.favoriteFoodIds
            : [],
        });
        setImportText('');
        onClose();
        notify('Khôi phục thành công', 'Dữ liệu của bạn đã được cập nhật từ bản sao lưu.');
      },
    });
  };

  const handleClearAll = () => {
    confirmAction({
      title: 'Xóa toàn bộ dữ liệu?',
      message:
        'Hành động này sẽ xóa hồ sơ, nhật ký ăn uống, cân nặng, nước uống, vận động và món tự tạo (giữ lại Gemini API Key). App sẽ quay về màn hình Onboarding.',
      confirmText: 'Xóa hết',
      destructive: true,
      onConfirm: () => {
        onClearAll();
        onClose();
      },
    });
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
      <View style={[styles.container, { paddingTop: Math.max(12, insets.top) }]}>
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn} hitSlop={10}>
            <Ionicons name="close" size={24} color={COLORS.text} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Sao lưu & Khôi phục</Text>
          <View style={styles.closeBtn} />
        </View>

        <ScrollView
          contentContainerStyle={[
            styles.content,
            { paddingBottom: 40 + insets.bottom },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {/* Export */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>1. Xuất bản sao lưu JSON</Text>
            <Text style={styles.cardSub}>
              Bao gồm hồ sơ, nhật ký bữa ăn, cân nặng, nước uống, vận động và món tự tạo (không bao gồm API Key để an toàn).
            </Text>
            <TouchableOpacity style={styles.primaryBtn} onPress={handleExport}>
              <Ionicons name="share-outline" size={18} color="#FFFFFF" />
              <Text style={styles.primaryBtnText}>
                {Platform.OS === 'web' ? 'Tạo bản sao lưu JSON' : 'Xuất & Chia sẻ JSON'}
              </Text>
            </TouchableOpacity>

            {exportedText ? (
              <TextInput
                style={styles.jsonBox}
                value={exportedText}
                editable={false}
                multiline
                selectTextOnFocus
                textAlignVertical="top"
              />
            ) : null}
          </View>

          {/* Import */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>2. Khôi phục từ JSON</Text>
            <Text style={styles.cardSub}>
              Dán toàn bộ nội dung file sao lưu CaloViệt vào ô bên dưới để khôi phục.
            </Text>
            <TextInput
              style={styles.jsonInput}
              value={importText}
              onChangeText={setImportText}
              placeholder='{"app": "caloviet", "version": 1, ...}'
              placeholderTextColor={COLORS.textMuted}
              multiline
              textAlignVertical="top"
              autoCapitalize="none"
              autoCorrect={false}
            />
            <TouchableOpacity style={styles.secondaryBtn} onPress={handleImport}>
              <Ionicons name="download-outline" size={18} color={COLORS.primaryDark} />
              <Text style={styles.secondaryBtnText}>Khôi phục dữ liệu</Text>
            </TouchableOpacity>
          </View>

          {/* Danger zone */}
          <View style={[styles.card, styles.dangerCard]}>
            <Text style={[styles.cardTitle, { color: COLORS.danger }]}>
              3. Xóa toàn bộ dữ liệu
            </Text>
            <Text style={styles.cardSub}>
              Dùng khi bạn muốn làm lại từ đầu (API Key của bạn sẽ được giữ nguyên).
            </Text>
            <TouchableOpacity style={styles.dangerBtn} onPress={handleClearAll}>
              <Ionicons name="trash-outline" size={18} color={COLORS.danger} />
              <Text style={styles.dangerBtnText}>Xóa toàn bộ dữ liệu</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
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
    gap: 14,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  dangerCard: {
    borderColor: '#FECACA',
    backgroundColor: '#FFFBFB',
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.text,
    marginBottom: 4,
  },
  cardSub: {
    fontSize: 12,
    lineHeight: 17,
    color: COLORS.textSecondary,
    marginBottom: 12,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 12,
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: 12,
    paddingVertical: 12,
  },
  secondaryBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  dangerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: COLORS.dangerSoft,
    borderRadius: 12,
    paddingVertical: 12,
  },
  dangerBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.danger,
  },
  jsonBox: {
    marginTop: 10,
    minHeight: 110,
    maxHeight: 180,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    padding: 10,
    fontSize: 11,
    color: COLORS.textSecondary,
  },
  jsonInput: {
    minHeight: 96,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    padding: 10,
    fontSize: 12,
    color: COLORS.text,
    marginBottom: 10,
  },
});
