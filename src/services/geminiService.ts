import { AnalyzedDishItem, GeminiModelId, MealAnalysisResult } from '../types';
import { createId } from '../utils/nutrition';

const GEMINI_INTERACTIONS_URL =
  'https://generativelanguage.googleapis.com/v1/interactions';

const SYSTEM_INSTRUCTION = `Bạn là chuyên gia dinh dưỡng Việt Nam thực tế, thân thiện, phục vụ người dùng đang giảm cân.
Nhiệm vụ của bạn:
1. Tách bữa ăn thành TỪNG thành phần riêng biệt rõ ràng (ví dụ: cơm trắng, thịt sườn nướng, bì chả, mỡ hành, nước dùng, quẩy, trân châu...) để người dùng có thể chỉnh khẩu phần hoặc xóa món không ăn.
2. Tham chiếu giá trị dinh dưỡng thực tế theo Bảng thành phần thực phẩm Việt Nam (Viện Dinh dưỡng Quốc gia) và USDA. Đảm bảo calories xấp xỉ (4*protein + 4*carbs + 9*fat).
3. Đặt oilSensitive = true cho món chiên, xào, nướng có phết dầu/mật ong, kho nhiều mỡ, sốt béo (mỡ hành, mayonnaise, nước cốt dừa), nước dùng béo hoặc quẩy.
4. Nếu có đầu vào giọng nói/âm thanh, ghi lại câu người dùng nói vào trường transcript.
5. Viết mealTip ngắn gọn (1–2 câu tiếng Việt), tích cực, không gây tội lỗi — gợi ý thực tế cách tiết kiệm 100–150 kcal hoặc bổ sung đạm lần sau.
6. Viết confidenceNote ngắn gọn (1 câu tiếng Việt) giải thích trung thực phần nào dễ ước lượng và phần nào có thể lệch (dầu mỡ/nước sốt ẩn).
Luôn trả lời bằng JSON hợp lệ theo schema được yêu cầu.`;

const MEAL_ANALYSIS_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['dishTitle', 'items', 'mealTip', 'confidenceNote'],
  properties: {
    dishTitle: {
      type: 'string',
      description: 'Tên ngắn gọn của cả bữa ăn bằng tiếng Việt',
    },
    transcript: {
      type: 'string',
      description: 'Nội dung ghi âm người dùng đã nói (nếu đầu vào là audio)',
    },
    mealTip: {
      type: 'string',
      description: 'Lời khuyên giảm cân ngắn gọn, thân thiện bằng tiếng Việt',
    },
    confidenceNote: {
      type: 'string',
      description: 'Ghi chú ngắn về độ tin cậy và thành phần có thể gây sai số',
    },
    items: {
      type: 'array',
      minItems: 1,
      items: {
        type: 'object',
        additionalProperties: false,
        required: [
          'name',
          'grams',
          'calories',
          'protein',
          'carbs',
          'fat',
          'cookingMethod',
          'oilSensitive',
        ],
        properties: {
          name: { type: 'string', description: 'Tên thành phần món ăn' },
          grams: { type: 'number', description: 'Khối lượng ước lượng (gram)' },
          calories: { type: 'number', description: 'Năng lượng (kcal)' },
          protein: { type: 'number', description: 'Chất đạm (gram)' },
          carbs: { type: 'number', description: 'Tinh bột (gram)' },
          fat: { type: 'number', description: 'Chất béo (gram)' },
          cookingMethod: { type: 'string', description: 'Cách chế biến hoặc đơn vị' },
          oilSensitive: {
            type: 'boolean',
            description: 'true nếu lượng dầu mỡ/nước sốt ẩn có thể làm lệch calo đáng kể',
          },
        },
      },
    },
  },
};

interface RawGeminiMealPayload {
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

interface InteractionContentPart {
  type?: string;
  text?: string;
}

interface InteractionStep {
  type?: string;
  content?: InteractionContentPart[];
}

interface InteractionResponse {
  steps?: InteractionStep[];
  outputs?: InteractionContentPart[];
  error?: { message?: string };
}

/**
 * Đọc text từ response Interactions API (new steps schema + safe fallback).
 */
export function extractInteractionText(data: InteractionResponse): string {
  if (Array.isArray(data.steps) && data.steps.length > 0) {
    const modelOutputSteps = data.steps.filter((s) => s.type === 'model_output');
    if (modelOutputSteps.length > 0) {
      const lastStep = modelOutputSteps[modelOutputSteps.length - 1];
      const textParts = (lastStep.content ?? [])
        .filter((part) => part.type === 'text' && typeof part.text === 'string')
        .map((part) => part.text as string);
      if (textParts.length > 0) {
        return textParts.join('\n').trim();
      }
    }
  }

  if (Array.isArray(data.outputs) && data.outputs.length > 0) {
    const fallbackText = data.outputs
      .filter((part) => part.type === 'text' && typeof part.text === 'string')
      .map((part) => part.text as string)
      .join('\n')
      .trim();
    if (fallbackText) return fallbackText;
  }

  return '';
}

function stripJsonFences(raw: string): string {
  return raw
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
}

function normalizeMealResult(
  payload: RawGeminiMealPayload,
  extras?: { imageUri?: string; fallbackTranscript?: string }
): MealAnalysisResult {
  const rawItems = Array.isArray(payload.items) ? payload.items : [];
  if (rawItems.length === 0) {
    throw new Error('Chưa nhận diện được thành phần món ăn nào. Hãy thử chụp rõ hơn hoặc mô tả chi tiết hơn.');
  }

  const items: AnalyzedDishItem[] = rawItems.map((item) => ({
    id: createId('gem'),
    name: (item.name ?? 'Món ăn').trim(),
    baseGrams: Math.max(1, Math.round(Number(item.grams ?? 100))),
    baseCalories: Math.max(0, Math.round(Number(item.calories ?? 0))),
    baseProtein: Math.max(0, Math.round(Number(item.protein ?? 0) * 10) / 10),
    baseCarbs: Math.max(0, Math.round(Number(item.carbs ?? 0) * 10) / 10),
    baseFat: Math.max(0, Math.round(Number(item.fat ?? 0) * 10) / 10),
    portionMultiplier: 1,
    oilLevel: 'normal',
    oilSensitive: Boolean(item.oilSensitive),
    cookingMethod: (item.cookingMethod ?? 'Chế biến').trim(),
    source: 'gemini',
  }));

  return {
    dishTitle: (payload.dishTitle ?? items[0].name).trim(),
    items,
    mealTip:
      (payload.mealTip ?? '').trim() ||
      'Bạn có thể chỉnh nhanh khẩu phần và mức dầu mỡ trước khi lưu vào nhật ký.',
    confidenceNote:
      (payload.confidenceNote ?? '').trim() ||
      'Giá trị calo là ước lượng tham khảo — có thể chênh ~10–20% tùy lượng dầu mỡ và gia vị.',
    transcript: (payload.transcript ?? extras?.fallbackTranscript ?? '').trim() || undefined,
    imageUri: extras?.imageUri,
    isDemoMode: false,
  };
}

async function callGeminiInteractions(
  apiKey: string,
  model: GeminiModelId,
  input: string | Array<Record<string, unknown>>,
  structured: boolean,
  systemInstruction?: string
): Promise<string> {
  const cleanKey = apiKey.trim();
  if (!cleanKey) {
    throw new Error('Chưa có Gemini API Key. Vui lòng nhập key trong tab Hồ sơ.');
  }

  const body: Record<string, unknown> = {
    model,
    store: false,
    input,
  };

  if (structured) {
    body.system_instruction = systemInstruction ?? SYSTEM_INSTRUCTION;
    body.response_format = {
      type: 'text',
      mime_type: 'application/json',
      schema: MEAL_ANALYSIS_SCHEMA,
    };
  } else if (systemInstruction) {
    body.system_instruction = systemInstruction;
  }

  const response = await fetch(GEMINI_INTERACTIONS_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': cleanKey,
    },
    body: JSON.stringify(body),
  });

  const responseText = await response.text();
  let parsedData: InteractionResponse = {};
  try {
    parsedData = JSON.parse(responseText) as InteractionResponse;
  } catch {
    if (!response.ok) {
      throw new Error(`Lỗi kết nối Gemini API (HTTP ${response.status}).`);
    }
    throw new Error('Phản hồi từ Gemini API không đúng định dạng JSON.');
  }

  if (!response.ok) {
    const apiMsg = parsedData?.error?.message ?? `HTTP ${response.status}`;
    if (response.status === 401 || response.status === 403) {
      throw new Error(`API Key không hợp lệ hoặc không có quyền truy cập (${apiMsg}).`);
    }
    if (response.status === 429) {
      throw new Error('Bạn đã vượt giới hạn tốc độ của Gemini API. Vui lòng thử lại sau giây lát.');
    }
    throw new Error(`Gemini API báo lỗi: ${apiMsg}`);
  }

  const outputText = extractInteractionText(parsedData);
  if (!outputText) {
    throw new Error('Gemini API không trả về nội dung văn bản.');
  }

  return outputText;
}

export async function analyzeMealPhotoWithGemini(
  base64Image: string,
  mimeType: string,
  apiKey: string,
  model: GeminiModelId,
  imageUri?: string
): Promise<MealAnalysisResult> {
  const safeMime = mimeType === 'image/png' || mimeType === 'image/webp' ? mimeType : 'image/jpeg';

  const outputText = await callGeminiInteractions(
    apiKey,
    model,
    [
      {
        type: 'text',
        text: 'Hãy phân tích bữa ăn Việt Nam (hoặc món ăn quốc tế) trong ảnh này. Tách rõ từng thành phần, ước lượng gram, calo và macro, đánh dấu oilSensitive chính xác.',
      },
      {
        type: 'image',
        data: base64Image,
        mime_type: safeMime,
      },
    ],
    true
  );

  const payload = JSON.parse(stripJsonFences(outputText)) as RawGeminiMealPayload;
  return normalizeMealResult(payload, { imageUri });
}

export async function analyzeMealTextWithGemini(
  mealDescription: string,
  apiKey: string,
  model: GeminiModelId
): Promise<MealAnalysisResult> {
  const cleanText = mealDescription.trim();
  const outputText = await callGeminiInteractions(
    apiKey,
    model,
    `Phân tích mô tả bữa ăn sau của người dùng Việt Nam và tách riêng từng món/thành phần: "${cleanText}". Chú ý mức đường của trà sữa/cà phê và ghi chú "không quẩy", "ít dầu", "ít cơm" nếu có.`,
    true
  );

  const payload = JSON.parse(stripJsonFences(outputText)) as RawGeminiMealPayload;
  return normalizeMealResult(payload, { fallbackTranscript: cleanText });
}

export async function analyzeMealAudioWithGemini(
  base64Audio: string,
  mimeType: string,
  apiKey: string,
  model: GeminiModelId
): Promise<MealAnalysisResult> {
  const safeMime = mimeType || 'audio/mp4';

  const outputText = await callGeminiInteractions(
    apiKey,
    model,
    [
      {
        type: 'text',
        text: 'Nghe đoạn ghi âm tiếng Việt mô tả bữa ăn này. Chép lại nội dung vào trường transcript, rồi tách thành từng thành phần kèm gram, calo, macro và mẹo giảm cân ngắn gọn.',
      },
      {
        type: 'audio',
        data: base64Audio,
        mime_type: safeMime,
      },
    ],
    true
  );

  const payload = JSON.parse(stripJsonFences(outputText)) as RawGeminiMealPayload;
  return normalizeMealResult(payload);
}

export async function testGeminiConnection(
  apiKey: string,
  model: GeminiModelId
): Promise<string> {
  return callGeminiInteractions(
    apiKey,
    model,
    'Chỉ trả lời đúng 1 câu ngắn tiếng Việt xác nhận đã kết nối thành công với CaloViệt.',
    false
  );
}

const COACH_SYSTEM_INSTRUCTION = `Bạn là huấn luyện viên giảm cân người Việt Nam thân thiện, thực tế, không phán xét.
Hãy đọc dữ liệu tóm tắt tuần của người dùng và đưa ra đúng 3–4 gạch đầu dòng ngắn gọn, dễ làm ngay bằng tiếng Việt.
Gợi ý món ăn Việt Nam quen thuộc (ức gà, trứng luộc, đậu hũ, phở ít nước béo, rau luộc, trái cây ít đường...) khi cần.
Không dùng markdown phức tạp, không hứa hẹn giảm cân cấp tốc.`;

export async function askGeminiCoach(
  summary: string,
  apiKey: string,
  model: GeminiModelId
): Promise<string> {
  return callGeminiInteractions(
    apiKey,
    model,
    summary,
    false,
    COACH_SYSTEM_INSTRUCTION
  );
}
