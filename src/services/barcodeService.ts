import { MealAnalysisResult } from '../types';
import { createId } from '../utils/nutrition';

interface OpenFoodFactsResponse {
  status?: number;
  product?: {
    product_name?: string;
    product_name_vi?: string;
    brands?: string;
    serving_quantity?: number | string;
    serving_size?: string;
    nutriments?: {
      'energy-kcal_100g'?: number;
      energy_100g?: number;
      proteins_100g?: number;
      carbohydrates_100g?: number;
      fat_100g?: number;
    };
  };
}

export async function lookupBarcode(rawCode: string): Promise<MealAnalysisResult | null> {
  const code = rawCode.replace(/\D/g, '').trim();
  if (code.length < 8) {
    throw new Error('Mã vạch chưa hợp lệ (cần ít nhất 8 chữ số).');
  }

  const url = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(
    code
  )}.json?fields=product_name,product_name_vi,brands,nutriments,serving_quantity,serving_size`;

  let res: Response;
  try {
    res = await fetch(url);
  } catch {
    throw new Error(
      'Không kết nối được Open Food Facts. Hãy kiểm tra mạng internet và thử lại.'
    );
  }

  if (!res.ok) {
    throw new Error(`Không tra cứu được mã vạch (HTTP ${res.status}).`);
  }

  let data: OpenFoodFactsResponse;
  try {
    data = (await res.json()) as OpenFoodFactsResponse;
  } catch {
    throw new Error('Phản hồi từ Open Food Facts không hợp lệ.');
  }

  if (data.status !== 1 || !data.product) {
    return null;
  }

  const p = data.product;
  const nutr = p.nutriments ?? {};

  const kcal100 =
    typeof nutr['energy-kcal_100g'] === 'number'
      ? nutr['energy-kcal_100g']
      : typeof nutr.energy_100g === 'number'
        ? nutr.energy_100g / 4.184
        : 0;
  const protein100 = typeof nutr.proteins_100g === 'number' ? nutr.proteins_100g : 0;
  const carbs100 =
    typeof nutr.carbohydrates_100g === 'number' ? nutr.carbohydrates_100g : 0;
  const fat100 = typeof nutr.fat_100g === 'number' ? nutr.fat_100g : 0;

  const parsedServing = Number(p.serving_quantity);
  const grams = Number.isFinite(parsedServing) && parsedServing > 0 ? Math.round(parsedServing) : 100;
  const factor = grams / 100;

  const rawName = (p.product_name_vi || p.product_name || '').trim() || `Sản phẩm ${code}`;
  const brand = (p.brands || '').split(',')[0].trim();
  const displayName = brand ? `${rawName} (${brand})` : rawName;

  const baseCalories = Math.max(0, Math.round(kcal100 * factor));
  const baseProtein = Math.max(0, Math.round(protein100 * factor * 10) / 10);
  const baseCarbs = Math.max(0, Math.round(carbs100 * factor * 10) / 10);
  const baseFat = Math.max(0, Math.round(fat100 * factor * 10) / 10);

  return {
    dishTitle: displayName,
    isDemoMode: false,
    mealTip:
      baseCalories > 0
        ? 'Bạn có thể chỉnh hệ số khẩu phần (0.5x, 1x, 1.5x...) cho đúng lượng thực tế đã ăn/uống.'
        : 'Sản phẩm thiếu thông tin calo trên nhãn — hãy kiểm tra bao bì và tạo món thủ công nếu cần.',
    confidenceNote: `Dữ liệu nhãn dinh dưỡng từ Open Food Facts (mã ${code}).`,
    items: [
      {
        id: createId('bc'),
        name: displayName,
        baseGrams: grams,
        baseCalories,
        baseProtein,
        baseCarbs,
        baseFat,
        portionMultiplier: 1,
        oilLevel: 'normal',
        oilSensitive: false,
        cookingMethod: (p.serving_size || '').trim() || `${grams}g`,
        source: 'barcode',
      },
    ],
  };
}
