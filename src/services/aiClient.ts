import { Platform } from 'react-native';
import { AppSettings, MealAnalysisResult, VietnameseFoodItem } from '../types';
import { createId } from '../utils/nutrition';
import { analyzePhotoWithFreeMediaPipeWeb } from './freeVisionWeb';
import {
  analyzeMealAudioWithGemini,
  analyzeMealPhotoWithGemini,
  analyzeMealTextWithGemini,
  askGeminiCoach,
} from './geminiService';
import {
  parseVietnameseMealTextLocal,
  tryParseVietnameseMealInstant,
} from './vietnameseParser';

interface RawProxyMeal {
  dishTitle?: string;
  transcript?: string;
  mealTip?: string;
  confidenceNote?: string;
  items?: Array<{
    name?: string;
    grams?: number;
    calories?: number;
    protein?: number;
    carbs?: number;
    fat?: number;
    cookingMethod?: string;
    oilSensitive?: boolean;
  }>;
}

function mapProxyMeal(
  data: RawProxyMeal,
  provider: string,
  extras?: { imageUri?: string; fallbackTranscript?: string }
): MealAnalysisResult {
  const items = (data.items || []).map((item) => ({
    id: createId('ai'),
    name: (item.name || 'Món ăn').trim(),
    baseGrams: Math.max(1, Math.round(Number(item.grams || 120))),
    baseCalories: Math.max(0, Math.round(Number(item.calories || 0))),
    baseProtein: Math.max(0, Math.round(Number(item.protein || 0) * 10) / 10),
    baseCarbs: Math.max(0, Math.round(Number(item.carbs || 0) * 10) / 10),
    baseFat: Math.max(0, Math.round(Number(item.fat || 0) * 10) / 10),
    portionMultiplier: 1,
    oilLevel: 'normal' as const,
    oilSensitive: Boolean(item.oilSensitive),
    cookingMethod: (item.cookingMethod || '1 phần').trim(),
    source: 'gemini' as const,
  }));

  return {
    dishTitle: (data.dishTitle || items[0]?.name || 'Bữa ăn').trim(),
    items,
    mealTip:
      (data.mealTip || '').trim() ||
      'Bạn có thể chỉnh khẩu phần và dầu mỡ trước khi lưu.',
    confidenceNote:
      (data.confidenceNote || '').trim() ||
      'Giá trị dinh dưỡng là ước lượng tham khảo — bạn có thể chỉnh khẩu phần cho sát thực tế.',
    transcript: (data.transcript || extras?.fallbackTranscript || '').trim() || undefined,
    imageUri: extras?.imageUri,
    isDemoMode: false,
  };
}

async function callBackendAi(
  backendUrl: string,
  endpoint: string,
  body: Record<string, unknown>
): Promise<any | null> {
  const base = backendUrl.replace(/\/+$/, '');
  if (!base) return null;
  const retryStatuses = new Set([502, 503, 504, 530]);
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 45000);
      const res = await fetch(`${base}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      clearTimeout(timeout);
      if (!res.ok) {
        if (attempt === 0 && retryStatuses.has(res.status)) {
          await new Promise((r) => setTimeout(r, 1500));
          continue;
        }
        return null;
      }
      const json = await res.json();
      if (json && json.ok) return json;
      return null;
    } catch {
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 1500));
        continue;
      }
      return null;
    }
  }
  return null;
}

export async function analyzeMealPhotoAuto(params: {
  backendUrl: string;
  settings: AppSettings;
  base64Image?: string | null;
  mimeType: string;
  imageUri: string;
  extraFoods: VietnameseFoodItem[];
}): Promise<MealAnalysisResult> {
  const { backendUrl, settings, base64Image, mimeType, imageUri, extraFoods } = params;

  // 1. Ưu tiên Backend Shared AI Proxy (Gemini Free / OpenRouter Free)
  if (base64Image) {
    const proxied = await callBackendAi(backendUrl, '/api/ai/analyze-photo', {
      base64Image,
      mimeType,
    });
    if (proxied?.data?.items?.length) {
      return mapProxyMeal(proxied.data, 'CaloViệt', { imageUri });
    }
  }

  // 2. Key cục bộ nếu có
  if (settings.geminiApiKey.trim() && base64Image) {
    return analyzeMealPhotoWithGemini(
      base64Image,
      mimeType,
      settings.geminiApiKey,
      settings.geminiModel,
      imageUri
    );
  }

  // 3. Fallback AI Vision miễn phí chạy trực tiếp trên thiết bị (Web MediaPipe EfficientNet-Lite2)
  if (Platform.OS === 'web') {
    return analyzePhotoWithFreeMediaPipeWeb(imageUri, extraFoods);
  }

  throw new Error(
    'Chưa kết nối được máy chủ lúc này. Hãy kiểm tra mạng internet hoặc dùng tab Nói / Gõ (chạy cả khi offline).'
  );
}

export async function analyzeMealTextAuto(params: {
  backendUrl: string;
  settings: AppSettings;
  text: string;
  extraFoods: VietnameseFoodItem[];
}): Promise<MealAnalysisResult> {
  const { backendUrl, settings, text, extraFoods } = params;

  // 0. Fast-path (<10ms): khớp trực tiếp kho 580+ món Việt & Âu ngay trên máy
  const instant = tryParseVietnameseMealInstant(text, extraFoods);
  if (instant) {
    return instant;
  }

  const proxied = await callBackendAi(backendUrl, '/api/ai/analyze-text', { text });
  if (proxied?.data?.items?.length) {
    return mapProxyMeal(proxied.data, 'CaloViệt', {
      fallbackTranscript: text,
    });
  }

  if (settings.geminiApiKey.trim()) {
    try {
      return await analyzeMealTextWithGemini(
        text,
        settings.geminiApiKey,
        settings.geminiModel
      );
    } catch {
      // Fallback sang bộ phân tích 580+ món miễn phí bên dưới
    }
  }

  return parseVietnameseMealTextLocal(text, extraFoods);
}

export async function analyzeMealAudioAuto(params: {
  backendUrl: string;
  settings: AppSettings;
  base64Audio: string;
  mimeType: string;
}): Promise<MealAnalysisResult> {
  const { backendUrl, settings, base64Audio, mimeType } = params;

  const proxied = await callBackendAi(backendUrl, '/api/ai/analyze-audio', {
    base64Audio,
    mimeType,
  });
  if (proxied?.data?.items?.length) {
    return mapProxyMeal(proxied.data, 'CaloViệt');
  }

  if (settings.geminiApiKey.trim()) {
    return analyzeMealAudioWithGemini(
      base64Audio,
      mimeType,
      settings.geminiApiKey,
      settings.geminiModel
    );
  }

  throw new Error('Chưa kết nối được máy chủ phân tích giọng nói. Vui lòng thử lại hoặc gõ mô tả món ăn.');
}

function buildLocalCoachAdvice(summary: string): string {
  const loggedMatch = summary.match(/ghi (\d+)\/7 ngày/);
  const avgKcalMatch = summary.match(/trung bình (\d+) kcal/);
  const targetKcalMatch = summary.match(/Mục tiêu hiện tại: (\d+) kcal/);
  const proteinDaysMatch = summary.match(/đạt ≥85% đạm (\d+) ngày/);
  const workoutsMatch = summary.match(/(\d+) buổi/);
  const streakMatch = summary.match(/liên tiếp: (\d+) ngày/);

  const loggedDays = loggedMatch ? Number(loggedMatch[1]) : 0;
  const avgKcal = avgKcalMatch ? Number(avgKcalMatch[1]) : 0;
  const targetKcal = targetKcalMatch ? Number(targetKcalMatch[1]) : 0;
  const proteinDays = proteinDaysMatch ? Number(proteinDaysMatch[1]) : 0;
  const workouts = workoutsMatch ? Number(workoutsMatch[1]) : 0;
  const streak = streakMatch ? Number(streakMatch[1]) : 0;

  const bullets: string[] = [];

  if (loggedDays < 4) {
    bullets.push(
      `• Độ đều đặn: Bạn mới ghi ${loggedDays}/7 ngày (chuỗi ${streak} ngày). Tuần tới hãy thử duy trì ghi ít nhất 2 bữa chính/ngày bằng kho 580+ món Việt & Âu.`
    );
  } else {
    bullets.push(
      `• Phong độ tốt: Bạn đã ghi ${loggedDays}/7 ngày (chuỗi ${streak} ngày liên tiếp) — dữ liệu đủ tin cậy để tối ưu mục tiêu!`
    );
  }

  if (avgKcal > 0 && targetKcal > 0) {
    const diff = avgKcal - targetKcal;
    if (diff > 180) {
      bullets.push(
        `• Năng lượng: Trung bình ${avgKcal} kcal/ngày (cao hơn mục tiêu ~${diff} kcal). Gợi ý: giảm nhẹ dầu mỡ/đường lỏng hoặc chọn món ít calo (<300 kcal) ở bữa phụ.`
      );
    } else if (diff < -250) {
      bullets.push(
        `• Năng lượng: Bạn đang ăn hơi thấp (${avgKcal} so với ${targetKcal} kcal). Hãy bổ sung thêm tinh bột chậm và đạm nạc để giữ năng lượng tập luyện.`
      );
    } else {
      bullets.push(
        `• Năng lượng cân đối: Trung bình ${avgKcal} kcal/ngày bám rất sát mục tiêu ${targetKcal} kcal.`
      );
    }
  } else {
    bullets.push(
      '• Năng lượng: Hãy ghi đều bữa ăn 3–5 ngày tới để hệ thống đánh giá chính xác mức thâm hụt hoặc dư thừa calo.'
    );
  }

  bullets.push(
    proteinDays >= 4
      ? `• Đạm & giữ cơ: Xuất sắc (${proteinDays}/7 ngày đạt ≥85% mục tiêu đạm). Tiếp tục ưu tiên ức gà, cá, trứng, tôm hoặc sữa chua Hy Lạp.`
      : `• Đạm & giữ cơ: Mới đạt ${proteinDays}/7 ngày. Gợi ý: thêm 1 khẩu phần đạm (trứng luộc, cá ngừ hộp, whey hoặc ức gà) vào bữa sáng/phụ.`
  );

  bullets.push(
    workouts >= 3
      ? `• Vận động: Đã hoàn thành ${workouts} buổi trong tuần — đừng quên dùng tab Form Check để tối ưu kỹ thuật tập luyện.`
      : `• Vận động: Đang có ${workouts} buổi/tuần. Mục tiêu nhỏ tuần tới: thêm 1–2 buổi đi bộ nhanh 30 phút hoặc tập sức bền.`
  );

  return bullets.join('\n');
}

export async function askWeeklyCoachAuto(params: {
  backendUrl: string;
  settings: AppSettings;
  summary: string;
}): Promise<{ advice: string; provider: string }> {
  const { backendUrl, settings, summary } = params;

  const proxied = await callBackendAi(backendUrl, '/api/ai/coach', { summary });
  if (proxied?.reply) {
    return { advice: proxied.reply, provider: 'CaloViệt' };
  }

  if (settings.geminiApiKey.trim()) {
    try {
      const advice = await askGeminiCoach(
        summary,
        settings.geminiApiKey,
        settings.geminiModel
      );
      return { advice, provider: `Gemini (${settings.geminiModel})` };
    } catch {
      // fallback to local coach
    }
  }

  return { advice: buildLocalCoachAdvice(summary), provider: 'CaloViệt' };
}
