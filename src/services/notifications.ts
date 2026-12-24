import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { ReminderSettings } from '../types';

const ANDROID_CHANNEL_ID = 'reminders';

export function configureNotifications(): void {
  if (Platform.OS === 'web') return;

  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });

  if (Platform.OS === 'android') {
    Notifications.setNotificationChannelAsync(ANDROID_CHANNEL_ID, {
      name: 'Nhắc nhở CaloViệt',
      importance: Notifications.AndroidImportance.DEFAULT,
    }).catch(() => {});
  }
}

async function scheduleDaily(
  hour: number,
  minute: number,
  title: string,
  body: string
): Promise<void> {
  await Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      sound: true,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour,
      minute,
      channelId: Platform.OS === 'android' ? ANDROID_CHANNEL_ID : undefined,
    },
  });
}

export async function applyReminderSchedule(
  settings: ReminderSettings
): Promise<boolean> {
  if (Platform.OS === 'web') {
    return false;
  }

  const anyEnabled = settings.meals || settings.water || settings.weighIn;
  if (!anyEnabled) {
    await Notifications.cancelAllScheduledNotificationsAsync().catch(() => {});
    return true;
  }

  const existing = await Notifications.getPermissionsAsync();
  let status = existing.status;
  if (status !== 'granted') {
    const requested = await Notifications.requestPermissionsAsync();
    status = requested.status;
  }
  if (status !== 'granted') {
    return false;
  }

  await Notifications.cancelAllScheduledNotificationsAsync();

  if (settings.meals) {
    await scheduleDaily(
      7,
      30,
      'Chào buổi sáng 🌅',
      'Nhớ ghi bữa sáng trên CaloViệt để giữ chuỗi streak nhé!'
    );
    await scheduleDaily(
      12,
      0,
      'Đến giờ ăn trưa ☀️',
      'Chụp nhanh bữa trưa hoặc nói tiếng Việt trong < 5 giây.'
    );
    await scheduleDaily(
      18,
      30,
      'Bữa tối nhẹ nhàng 🌙',
      'Kiểm tra lượng calo & đạm còn lại hôm nay trên CaloViệt.'
    );
  }

  if (settings.water) {
    const waterHours = [9, 11, 14, 16, 20];
    for (const h of waterHours) {
      await scheduleDaily(
        h,
        0,
        'Uống nước nào 💧',
        'Một ly nước 250ml giúp tỉnh táo và giảm cảm giác thèm ăn vặt.'
      );
    }
  }

  if (settings.weighIn) {
    await scheduleDaily(
      7,
      0,
      'Nhắc cân nặng buổi sáng ⚖️',
      'Cân lúc bụng đói buổi sáng và ghi lại để Adaptive TDEE chính xác hơn.'
    );
  }

  return true;
}
