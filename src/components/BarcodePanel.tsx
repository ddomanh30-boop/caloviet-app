import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  BarcodeScanningResult,
  CameraView,
  useCameraPermissions,
} from 'expo-camera';
import { lookupBarcode } from '../services/barcodeService';
import { COLORS, SHADOW } from '../theme/colors';
import { MealAnalysisResult } from '../types';
import { chooseAction, notify } from '../utils/dialog';

interface BarcodePanelProps {
  onResult: (result: MealAnalysisResult) => void;
  onFallbackToPhoto: () => void;
  onFallbackToLibrary: () => void;
}

export function BarcodePanel({
  onResult,
  onFallbackToPhoto,
  onFallbackToLibrary,
}: BarcodePanelProps) {
  const isWeb = Platform.OS === 'web';
  const [permission, requestPermission] = useCameraPermissions();
  const [manualCode, setManualCode] = useState('');
  const [loading, setLoading] = useState(false);
  const lastScanRef = useRef<{ code: string; time: number }>({ code: '', time: 0 });
  const busyRef = useRef(false);

  const runLookup = async (rawCode: string) => {
    const clean = rawCode.replace(/\D/g, '').trim();
    if (clean.length < 8) {
      notify('Mã vạch chưa hợp lệ', 'Vui lòng nhập dãy số từ 8 đến 14 chữ số in trên bao bì.');
      return;
    }

    if (busyRef.current) return;
    busyRef.current = true;
    setLoading(true);
    try {
      const result = await lookupBarcode(clean);
      if (result) {
        onResult(result);
      } else {
        chooseAction(
          'Chưa có sản phẩm này',
          `Open Food Facts chưa có dữ liệu cho mã ${clean}. Bạn có thể chụp bảng dinh dưỡng trên bao bì bằng AI hoặc tự tạo trong Món của tôi.`,
          [
            { text: 'Chụp nhãn bằng AI', onPress: onFallbackToPhoto },
            { text: 'Tạo món thủ công', onPress: onFallbackToLibrary },
            { text: 'Đóng', style: 'cancel' },
          ]
        );
      }
    } catch (err) {
      notify(
        'Lỗi tra cứu mã vạch',
        err instanceof Error ? err.message : 'Vui lòng thử lại sau.'
      );
    } finally {
      setLoading(false);
      setTimeout(() => {
        busyRef.current = false;
      }, 1500);
    }
  };

  const handleBarcodeScanned = (event: BarcodeScanningResult) => {
    const code = event.data;
    const now = Date.now();
    if (
      busyRef.current ||
      (lastScanRef.current.code === code && now - lastScanRef.current.time < 4000)
    ) {
      return;
    }
    lastScanRef.current = { code, time: now };
    runLookup(code);
  };

  return (
    <View>
      {!isWeb ? (
        <View style={[styles.cameraCard, SHADOW.card]}>
          {!permission ? (
            <ActivityIndicator size="small" color={COLORS.primary} />
          ) : !permission.granted ? (
            <View style={styles.permBox}>
              <Ionicons name="barcode-outline" size={40} color={COLORS.primaryDark} />
              <Text style={styles.permTitle}>Quét mã vạch đồ đóng gói</Text>
              <Text style={styles.permSub}>
                Độ chính xác gần ~95–99% theo nhãn nhà sản xuất (sữa, bánh, nước đóng chai).
              </Text>
              <TouchableOpacity
                style={styles.permBtn}
                onPress={() => requestPermission()}
              >
                <Text style={styles.permBtnText}>Cấp quyền Camera</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.cameraWrap}>
              <CameraView
                style={styles.camera}
                facing="back"
                barcodeScannerSettings={{
                  barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'],
                }}
                onBarcodeScanned={handleBarcodeScanned}
              />
              <View style={styles.overlayFrame}>
                <View style={styles.scanRect} />
                <Text style={styles.overlayHint}>Đưa mã vạch vào giữa khung</Text>
              </View>
            </View>
          )}
        </View>
      ) : (
        <View style={[styles.webNotice, SHADOW.card]}>
          <Ionicons name="phone-portrait-outline" size={26} color={COLORS.primaryDark} />
          <Text style={styles.webNoticeTitle}>Quét camera mã vạch hoạt động trên điện thoại</Text>
          <Text style={styles.webNoticeSub}>
            Trên trình duyệt, bạn vẫn có thể nhập trực tiếp dãy số mã vạch bên dưới để tra cứu từ Open Food Facts.
          </Text>
        </View>
      )}

      {/* Manual lookup (always visible) */}
      <View style={[styles.manualCard, SHADOW.card]}>
        <Text style={styles.manualLabel}>Nhập mã vạch thủ công</Text>
        <View style={styles.inputRow}>
          <TextInput
            style={styles.input}
            value={manualCode}
            onChangeText={setManualCode}
            keyboardType="numeric"
            placeholder="VD: 8934563138165"
            placeholderTextColor={COLORS.textMuted}
            returnKeyType="search"
            onSubmitEditing={() => runLookup(manualCode)}
          />
          <TouchableOpacity
            style={styles.lookupBtn}
            onPress={() => runLookup(manualCode)}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.lookupBtnText}>Tra cứu</Text>
            )}
          </TouchableOpacity>
        </View>
        <Text style={styles.helperText}>
          Dữ liệu tra cứu miễn phí từ Open Food Facts (cộng đồng thực phẩm toàn cầu).
        </Text>
      </View>

      <View style={styles.tipBox}>
        <Ionicons name="camera-outline" size={16} color={COLORS.primaryDark} />
        <Text style={styles.tipText}>
          Mẹo: Nếu mã vạch nội địa chưa có trên Open Food Facts, bạn có thể chụp thẳng <Text style={{ fontWeight: '700' }}>bảng thành phần dinh dưỡng trên bao bì</Text> ở tab Chụp ảnh AI.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  cameraCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    overflow: 'hidden',
    marginBottom: 14,
  },
  permBox: {
    padding: 24,
    alignItems: 'center',
  },
  permTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.text,
    marginTop: 8,
  },
  permSub: {
    fontSize: 12,
    lineHeight: 18,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 14,
  },
  permBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 12,
  },
  permBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  cameraWrap: {
    height: 250,
    width: '100%',
    position: 'relative',
  },
  camera: {
    flex: 1,
  },
  overlayFrame: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(15,23,42,0.2)',
  },
  scanRect: {
    width: 220,
    height: 110,
    borderWidth: 2.5,
    borderColor: COLORS.primary,
    borderRadius: 14,
    backgroundColor: 'transparent',
  },
  overlayHint: {
    marginTop: 10,
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
    backgroundColor: 'rgba(15,23,42,0.6)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  webNotice: {
    backgroundColor: COLORS.primarySoft,
    borderRadius: 16,
    padding: 18,
    alignItems: 'center',
    marginBottom: 14,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },
  webNoticeTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.primaryDark,
    marginTop: 6,
    textAlign: 'center',
  },
  webNoticeSub: {
    fontSize: 12,
    color: '#065F46',
    textAlign: 'center',
    lineHeight: 17,
    marginTop: 4,
  },
  manualCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
  },
  manualLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 8,
  },
  inputRow: {
    flexDirection: 'row',
    gap: 8,
  },
  input: {
    flex: 1,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.text,
  },
  lookupBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 16,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 86,
  },
  lookupBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  helperText: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 8,
  },
  tipBox: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 12,
  },
  tipText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    color: COLORS.textSecondary,
  },
});
