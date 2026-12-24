import { Alert, Platform } from 'react-native';

export interface DialogOption {
  text: string;
  onPress?: () => void;
  style?: 'default' | 'cancel' | 'destructive';
}

export function notify(title: string, message: string): void {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && typeof window.alert === 'function') {
      window.alert(`${title}\n\n${message}`);
    }
    return;
  }
  Alert.alert(title, message);
}

export function confirmAction(params: {
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  destructive?: boolean;
  onConfirm: () => void;
}): void {
  const {
    title,
    message,
    confirmText = 'Xác nhận',
    cancelText = 'Hủy',
    destructive = false,
    onConfirm,
  } = params;

  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && typeof window.confirm === 'function') {
      if (window.confirm(`${title}\n\n${message}`)) {
        onConfirm();
      }
    }
    return;
  }

  Alert.alert(title, message, [
    { text: cancelText, style: 'cancel' },
    {
      text: confirmText,
      style: destructive ? 'destructive' : 'default',
      onPress: onConfirm,
    },
  ]);
}

export function chooseAction(
  title: string,
  message: string,
  options: DialogOption[]
): void {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && typeof window.confirm === 'function') {
      const primary = options.find((o) => o.style !== 'cancel');
      if (primary && window.confirm(`${title}\n\n${message}\n\n[OK: ${primary.text}]`)) {
        primary.onPress?.();
      }
    }
    return;
  }

  Alert.alert(
    title,
    message,
    options.map((opt) => ({
      text: opt.text,
      style: opt.style,
      onPress: opt.onPress,
    }))
  );
}
