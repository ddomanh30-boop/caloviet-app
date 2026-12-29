import React, { useEffect, useState } from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppConfig } from '../context/AppConfigContext';

const DISMISS_KEY = 'caloviet_ios_install_dismissed';

function shouldShowIosInstallBanner(): boolean {
  if (Platform.OS !== 'web') return false;
  try {
    if (typeof window === 'undefined' || typeof navigator === 'undefined') {
      return false;
    }
    const ua = navigator.userAgent || '';
    const isIosUa = /iPhone|iPad|iPod/i.test(ua);
    const isIpadOs =
      /Macintosh/i.test(ua) && typeof navigator.maxTouchPoints === 'number' && navigator.maxTouchPoints > 1;
    if (!isIosUa && !isIpadOs) return false;

    const isStandaloneMatch =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(display-mode: standalone)').matches;
    const isNavigatorStandalone = (navigator as unknown as { standalone?: boolean }).standalone === true;
    if (isStandaloneMatch || isNavigatorStandalone) return false;

    const dismissed = window.localStorage?.getItem(DISMISS_KEY);
    if (dismissed) return false;

    return true;
  } catch {
    return false;
  }
}

export function IosInstallBanner() {
  const { theme } = useAppConfig();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    setVisible(shouldShowIosInstallBanner());
  }, []);

  if (!visible) return null;

  const handleDismiss = () => {
    try {
      if (typeof window !== 'undefined') {
        window.localStorage?.setItem(DISMISS_KEY, '1');
      }
    } catch {
      // ignore storage errors
    }
    setVisible(false);
  };

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.primarySoft || '#ECFDF5',
          borderColor: theme.primaryBorder || '#A7F3D0',
        },
      ]}
    >
      <View
        style={[
          styles.iconWrap,
          { backgroundColor: theme.primary || '#10B981' },
        ]}
      >
        <Ionicons name="share-outline" size={18} color="#FFFFFF" />
      </View>
      <View style={styles.body}>
        <Text style={[styles.title, { color: theme.text || '#0F172A' }]}>
          Cài CaloViệt lên iPhone
        </Text>
        <Text style={[styles.text, { color: theme.textSecondary || '#475569' }]}>
          Mở bằng Safari → bấm nút Chia sẻ (□↑) → chọn “Thêm vào MH chính” để dùng như app thật, toàn màn hình.
        </Text>
        <TouchableOpacity
          style={[
            styles.button,
            { backgroundColor: theme.primary || '#10B981' },
          ]}
          onPress={handleDismiss}
          activeOpacity={0.85}
        >
          <Text style={styles.buttonText}>Đã hiểu</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    borderWidth: 1,
    borderRadius: 16,
    padding: 12,
    marginBottom: 14,
  },
  iconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  body: {
    flex: 1,
  },
  title: {
    fontSize: 14,
    fontWeight: '800',
    marginBottom: 3,
  },
  text: {
    fontSize: 12.5,
    lineHeight: 18,
    marginBottom: 10,
  },
  button: {
    alignSelf: 'flex-start',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
});
