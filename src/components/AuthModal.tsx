import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppConfig } from '../context/AppConfigContext';
import { useAuth } from '../context/AuthContext';
import { SHADOW } from '../theme/colors';
import { AuthUser } from '../types';

export type AuthModalMode = 'login' | 'register';

interface AuthModalProps {
  visible: boolean;
  initialMode?: AuthModalMode;
  subtitle?: string;
  onClose: () => void;
  onSuccess?: (user: AuthUser) => void;
}

export function AuthModal({
  visible,
  initialMode = 'login',
  subtitle,
  onClose,
  onSuccess,
}: AuthModalProps) {
  const { theme, content } = useAppConfig();
  const { login, register } = useAuth();

  const [mode, setMode] = useState<AuthModalMode>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (visible) {
      setMode(initialMode);
      setErrorMsg('');
    }
  }, [visible, initialMode]);

  const handleSubmit = async () => {
    setErrorMsg('');
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = name.trim();

    if (mode === 'register' && cleanName.length < 2) {
      setErrorMsg('Vui lòng nhập họ tên (ít nhất 2 ký tự).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      setErrorMsg('Vui lòng nhập địa chỉ email hợp lệ.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Mật khẩu cần ít nhất 6 ký tự.');
      return;
    }
    if (mode === 'register' && password !== confirmPassword) {
      setErrorMsg('Mật khẩu xác nhận chưa trùng khớp.');
      return;
    }

    setBusy(true);
    try {
      const res =
        mode === 'register'
          ? await register(cleanName, cleanEmail, password)
          : await login(cleanEmail, password);
      if (!res.ok || !res.user) {
        setErrorMsg(res.error || 'Chưa thực hiện được. Vui lòng thử lại.');
        return;
      }
      setPassword('');
      setConfirmPassword('');
      onSuccess?.(res.user);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={[styles.sheet, SHADOW.floating, { backgroundColor: theme.surface }]}>
          <View style={styles.topRow}>
            <View style={[styles.brandMark, { backgroundColor: theme.primary }]}>
              <Text style={styles.brandLetter}>C</Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={[styles.closeBtn, { backgroundColor: theme.background }]}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Ionicons name="close" size={20} color={theme.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollBody}
          >
            <Text style={[styles.title, { color: theme.text }]}>
              {mode === 'login' ? `Đăng nhập ${content.appName}` : `Tạo tài khoản ${content.appName}`}
            </Text>
            <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
              {subtitle ||
                (mode === 'login'
                  ? 'Đăng nhập để đồng bộ gói thành viên trên mọi thiết bị của bạn.'
                  : 'Tạo tài khoản miễn phí để lưu tiến trình và nâng cấp gói Pro bất cứ lúc nào.')}
            </Text>

            {/* Segmented switch */}
            <View style={[styles.segmentWrap, { backgroundColor: theme.background }]}>
              <TouchableOpacity
                style={[
                  styles.segmentBtn,
                  mode === 'login' && { backgroundColor: theme.surface },
                ]}
                onPress={() => {
                  setMode('login');
                  setErrorMsg('');
                }}
              >
                <Text
                  style={[
                    styles.segmentText,
                    { color: mode === 'login' ? theme.primaryDark : theme.textSecondary },
                  ]}
                >
                  Đăng nhập
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.segmentBtn,
                  mode === 'register' && { backgroundColor: theme.surface },
                ]}
                onPress={() => {
                  setMode('register');
                  setErrorMsg('');
                }}
              >
                <Text
                  style={[
                    styles.segmentText,
                    { color: mode === 'register' ? theme.primaryDark : theme.textSecondary },
                  ]}
                >
                  Tạo tài khoản
                </Text>
              </TouchableOpacity>
            </View>

            {mode === 'register' && (
              <View style={styles.field}>
                <Text style={[styles.label, { color: theme.text }]}>Họ và tên</Text>
                <TextInput
                  style={[
                    styles.input,
                    {
                      backgroundColor: theme.background,
                      borderColor: theme.border,
                      color: theme.text,
                    },
                  ]}
                  placeholder="Ví dụ: Minh Anh"
                  placeholderTextColor={theme.textMuted}
                  value={name}
                  onChangeText={setName}
                  autoCapitalize="words"
                />
              </View>
            )}

            <View style={styles.field}>
              <Text style={[styles.label, { color: theme.text }]}>Email</Text>
              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: theme.background,
                    borderColor: theme.border,
                    color: theme.text,
                  },
                ]}
                placeholder="ban@email.com"
                placeholderTextColor={theme.textMuted}
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>

            <View style={styles.field}>
              <Text style={[styles.label, { color: theme.text }]}>Mật khẩu</Text>
              <View
                style={[
                  styles.passwordWrap,
                  { backgroundColor: theme.background, borderColor: theme.border },
                ]}
              >
                <TextInput
                  style={[styles.passwordInput, { color: theme.text }]}
                  placeholder="Tối thiểu 6 ký tự"
                  placeholderTextColor={theme.textMuted}
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                />
                <TouchableOpacity
                  onPress={() => setShowPassword((v) => !v)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Ionicons
                    name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={20}
                    color={theme.textSecondary}
                  />
                </TouchableOpacity>
              </View>
            </View>

            {mode === 'register' && (
              <View style={styles.field}>
                <Text style={[styles.label, { color: theme.text }]}>Nhập lại mật khẩu</Text>
                <TextInput
                  style={[
                    styles.input,
                    {
                      backgroundColor: theme.background,
                      borderColor: theme.border,
                      color: theme.text,
                    },
                  ]}
                  placeholder="Nhập lại mật khẩu"
                  placeholderTextColor={theme.textMuted}
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                />
              </View>
            )}

            {Boolean(errorMsg) && (
              <View style={styles.errorBox}>
                <Ionicons name="alert-circle" size={16} color="#DC2626" />
                <Text style={styles.errorText}>{errorMsg}</Text>
              </View>
            )}

            <TouchableOpacity
              style={[
                styles.submitBtn,
                { backgroundColor: theme.primary },
                busy && { opacity: 0.7 },
              ]}
              onPress={handleSubmit}
              disabled={busy}
              activeOpacity={0.85}
            >
              {busy ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.submitText}>
                  {mode === 'login' ? 'Đăng nhập' : 'Tạo tài khoản miễn phí'}
                </Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity style={styles.laterBtn} onPress={onClose}>
              <Text style={[styles.laterText, { color: theme.textSecondary }]}>
                Để sau, tiếp tục dùng thử
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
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
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  brandMark: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandLetter: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '800',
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
    marginBottom: 16,
  },
  segmentWrap: {
    flexDirection: 'row',
    borderRadius: 14,
    padding: 4,
    marginBottom: 16,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 11,
    alignItems: 'center',
  },
  segmentText: {
    fontSize: 14,
    fontWeight: '700',
  },
  field: {
    marginBottom: 12,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
  },
  passwordWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
  },
  passwordInput: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 15,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 4,
    marginBottom: 10,
  },
  errorText: {
    flex: 1,
    color: '#B91C1C',
    fontSize: 13,
    fontWeight: '600',
  },
  submitBtn: {
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  submitText: {
    color: '#FFFFFF',
    fontSize: 15.5,
    fontWeight: '800',
  },
  laterBtn: {
    alignItems: 'center',
    paddingVertical: 12,
    marginTop: 4,
  },
  laterText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
});
