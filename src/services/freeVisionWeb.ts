import { VIETNAMESE_FOODS } from '../data/vietnameseFoods';
import { AnalyzedDishItem, MealAnalysisResult, VietnameseFoodItem } from '../types';
import { createId } from '../utils/nutrition';

const WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm';
const IMAGE_CLASSIFIER_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/image_classifier/efficientnet_lite2/float32/1/efficientnet_lite2.tflite';

let classifierPromise: Promise<any> | null = null;

async function getImageClassifier() {
  if (!classifierPromise) {
    classifierPromise = (async () => {
      const vision = await import('@mediapipe/tasks-vision');
      const fileset = await vision.FilesetResolver.forVisionTasks(WASM_URL);
      return vision.ImageClassifier.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: IMAGE_CLASSIFIER_MODEL_URL },
        maxResults: 5,
        scoreThreshold: 0.08,
      });
    })();
  }
  return classifierPromise;
}

/**
 * Ánh xạ nhãn ImageNet phổ biến sang món trong kho 580+ món Việt & Âu
 * (hoặc tên tiếng Việt + ước lượng hợp lý nếu ngoài kho).
 */
const IMAGENET_FOOD_MAP: Array<{
  keys: string[];
  foodId?: string;
  fallbackName: string;
  grams: number;
  cal: number;
  p: number;
  c: number;
  f: number;
  oil?: boolean;
}> = [
  { keys: ['pizza'], foodId: 'pizza-margherita', fallbackName: 'Pizza phô mai', grams: 200, cal: 510, p: 21, c: 64, f: 19, oil: true },
  { keys: ['cheeseburger', 'hamburger'], foodId: 'classic-cheeseburger', fallbackName: 'Burger bò phô mai', grams: 210, cal: 520, p: 28, c: 44, f: 26, oil: true },
  { keys: ['hotdog', 'hot dog'], foodId: 'hot-dog-classic', fallbackName: 'Hot Dog xúc xích', grams: 130, cal: 330, p: 12, c: 28, f: 19, oil: true },
  { keys: ['carbonara'], foodId: 'spaghetti-carbonara', fallbackName: 'Spaghetti Carbonara', grams: 320, cal: 690, p: 25, c: 62, f: 38, oil: true },
  { keys: ['burrito'], foodId: 'chicken-burrito', fallbackName: 'Burrito gà nướng', grams: 340, cal: 620, p: 34, c: 68, f: 23, oil: true },
  { keys: ['guacamole'], foodId: 'guacamole-dip', fallbackName: 'Sốt bơ Guacamole', grams: 80, cal: 130, p: 1.5, c: 7, f: 11.5 },
  { keys: ['espresso'], foodId: 'espresso-shot', fallbackName: 'Espresso nguyên chất', grams: 30, cal: 5, p: 0.1, c: 0.8, f: 0 },
  { keys: ['cup', 'coffee mug', 'cappuccino'], foodId: 'ca-phe-sua-da', fallbackName: 'Cà phê sữa đá', grams: 250, cal: 190, p: 3, c: 28, f: 7 },
  { keys: ['french loaf', 'baguette'], foodId: 'banh-mi-thit-nguoi', fallbackName: 'Bánh mì Việt Nam', grams: 200, cal: 460, p: 19, c: 51, f: 20, oil: true },
  { keys: ['bagel'], foodId: 'plain-bagel', fallbackName: 'Bánh Bagel', grams: 95, cal: 255, p: 9.5, c: 50, f: 1.5 },
  { keys: ['pretzel'], fallbackName: 'Bánh Pretzel nướng', grams: 115, cal: 310, p: 9, c: 62, f: 3 },
  { keys: ['croissant'], foodId: 'croissant-butter', fallbackName: 'Butter Croissant', grams: 65, cal: 275, p: 5.5, c: 30, f: 15, oil: true },
  { keys: ['ice cream', 'ice lolly'], foodId: 'ice-cream-vanilla', fallbackName: 'Kem vani / gelato', grams: 130, cal: 275, p: 4.5, c: 32, f: 14.5 },
  { keys: ['banana'], foodId: 'chuoi', fallbackName: 'Chuối chín', grams: 120, cal: 105, p: 1.3, c: 27, f: 0.4 },
  { keys: ['orange'], foodId: 'cam-tuoi', fallbackName: 'Cam tươi', grams: 150, cal: 70, p: 1.4, c: 18, f: 0.2 },
  { keys: ['strawberry'], foodId: 'dau-tay', fallbackName: 'Dâu tây tươi', grams: 150, cal: 48, p: 1, c: 11.5, f: 0.5 },
  { keys: ['pineapple'], foodId: 'dua-thom', fallbackName: 'Dứa tươi', grams: 150, cal: 75, p: 0.8, c: 19.5, f: 0.2 },
  { keys: ['granny smith', 'apple'], foodId: 'tao', fallbackName: 'Táo tươi', grams: 160, cal: 85, p: 0.5, c: 22, f: 0.3 },
  { keys: ['broccoli'], foodId: 'bong-cai-xanh-luoc', fallbackName: 'Bông cải xanh luộc', grams: 150, cal: 50, p: 4.2, c: 10, f: 0.6 },
  { keys: ['cauliflower'], foodId: 'cauliflower-rice', fallbackName: 'Súp lơ trắng', grams: 180, cal: 45, p: 3.5, c: 8.5, f: 0.5 },
  { keys: ['mushroom'], foodId: 'nam-xao-toi', fallbackName: 'Nấm xào tỏi', grams: 180, cal: 120, p: 5.5, c: 12, f: 5.5, oil: true },
  { keys: ['cucumber'], foodId: 'dua-leo-ca-chua', fallbackName: 'Dưa leo cà chua', grams: 200, cal: 35, p: 1.5, c: 7, f: 0.3 },
  { keys: ['bell pepper'], fallbackName: 'Ớt chuông xào nhẹ', grams: 150, cal: 65, p: 1.8, c: 10, f: 2.5 },
  { keys: ['soup bowl', 'consomme'], foodId: 'pho-bo-tai', fallbackName: 'Món nước / Phở / Bún', grams: 500, cal: 430, p: 28, c: 55, f: 11, oil: true },
  { keys: ['meat loaf', 'steak'], foodId: 'sirloin-steak', fallbackName: 'Thịt bò áp chảo / Steak', grams: 200, cal: 385, p: 48, c: 0, f: 21, oil: true },
  { keys: ['potpie'], foodId: 'shepherds-pie', fallbackName: 'Bánh nhân thịt đút lò', grams: 280, cal: 460, p: 22, c: 42, f: 23, oil: true },
  { keys: ['trifle', 'chocolate sauce'], foodId: 'tiramisu-slice', fallbackName: 'Bánh kem / Tráng miệng', grams: 130, cal: 420, p: 7, c: 42, f: 25 },
  { keys: ['bakery', 'donut', 'doughnut'], foodId: 'glazed-donut', fallbackName: 'Bánh Donut ngọt', grams: 70, cal: 290, p: 4, c: 34, f: 15.5, oil: true },
  { keys: ['waffle'], foodId: 'belgian-waffle', fallbackName: 'Belgian Waffle', grams: 150, cal: 465, p: 9, c: 58, f: 22, oil: true },
  { keys: ['pancake'], foodId: 'pancakes-maple', fallbackName: 'Pancakes mật ong', grams: 180, cal: 445, p: 10, c: 68, f: 14.5, oil: true },
  { keys: ['dungeness crab', 'king crab', 'crab'], foodId: 'cua-luoc-hap', fallbackName: 'Cua biển hấp', grams: 150, cal: 145, p: 27, c: 0, f: 3.2 },
  { keys: ['american lobster', 'spiny lobster', 'lobster'], foodId: 'lobster-thermidor', fallbackName: 'Tôm hùm đút lò', grams: 260, cal: 480, p: 36, c: 10, f: 32, oil: true },
  { keys: ['prawn', 'shrimp'], foodId: 'tom-hap', fallbackName: 'Tôm hấp', grams: 150, cal: 150, p: 31, c: 1, f: 2 },
  { keys: ['salmon'], foodId: 'grilled-salmon-fillet', fallbackName: 'Cá hồi phi lê nướng', grams: 180, cal: 345, p: 36, c: 1, f: 21.5 },
  { keys: ['plate', 'dining table', 'mashed potato'], foodId: 'com-tam-suon', fallbackName: 'Đĩa cơm / Món chính', grams: 350, cal: 560, p: 27, c: 68, f: 20, oil: true },
  { keys: ['rice', 'fried rice'], foodId: 'com-chien-duong-chau', fallbackName: 'Cơm chiên', grams: 320, cal: 520, p: 15, c: 72, f: 19, oil: true },
  { keys: ['noodle', 'ramen', 'spaghetti'], foodId: 'spaghetti-bolognese', fallbackName: 'Mì / Pasta', grams: 340, cal: 540, p: 24, c: 68, f: 19, oil: true },
  { keys: ['sushi'], foodId: 'salmon-poke-bowl', fallbackName: 'Sushi / Poke cá hồi', grams: 300, cal: 440, p: 22, c: 62, f: 11 },
  { keys: ['eggnog', 'milk'], foodId: 'sua-tuoi-khong-duong', fallbackName: 'Sữa tươi / Đồ uống sữa', grams: 250, cal: 150, p: 8, c: 12, f: 8 },
  { keys: ['corn'], foodId: 'corn-boiled', fallbackName: 'Bắp luộc', grams: 150, cal: 130, p: 4.5, c: 28, f: 1.8 },
  { keys: ['pomegranate', 'lemon', 'fig', 'jackfruit', 'custard apple'], fallbackName: 'Trái cây tươi hỗn hợp', grams: 160, cal: 95, p: 1.4, c: 23, f: 0.4 },
  { keys: ['salad'], foodId: 'salad-uc-ga', fallbackName: 'Salad trộn', grams: 250, cal: 260, p: 22, c: 16, f: 12, oil: true },
  { keys: ['sandwich'], foodId: 'club-sandwich', fallbackName: 'Sandwich kẹp thịt', grams: 220, cal: 460, p: 22, c: 42, f: 22, oil: true },
  { keys: ['fried chicken', 'drumstick'], foodId: 'kfc-fried-chicken-thigh', fallbackName: 'Gà rán giòn', grams: 140, cal: 395, p: 25, c: 16, f: 25.5, oil: true },
];

export async function analyzePhotoWithFreeMediaPipeWeb(
  imageUri: string,
  extraFoods: VietnameseFoodItem[] = []
): Promise<MealAnalysisResult> {
  const classifier = await getImageClassifier();
  const img = new Image();
  img.crossOrigin = 'anonymous';
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Không đọc được ảnh để nhận diện.'));
    img.src = imageUri;
  });

  const result = classifier.classify(img);
  const categories = result?.classifications?.[0]?.categories ?? [];
  const catalog = [...extraFoods, ...VIETNAMESE_FOODS];

  let matchedEntry: (typeof IMAGENET_FOOD_MAP)[number] | null = null;
  let matchedLabel = '';
  let matchedScore = 0;

  for (const cat of categories) {
    const label = String(cat.categoryName || '').toLowerCase();
    const hit = IMAGENET_FOOD_MAP.find((m) => m.keys.some((k) => label.includes(k)));
    if (hit) {
      matchedEntry = hit;
      matchedLabel = cat.categoryName;
      matchedScore = Math.round((cat.score || 0) * 100);
      break;
    }
  }

  let item: AnalyzedDishItem;
  let dishTitle: string;

  if (matchedEntry) {
    const dbFood = matchedEntry.foodId
      ? catalog.find((f) => f.id === matchedEntry!.foodId)
      : undefined;
    if (dbFood) {
      dishTitle = dbFood.name;
      item = {
        id: createId('mp'),
        name: dbFood.name,
        baseGrams: dbFood.defaultGrams,
        baseCalories: dbFood.calories,
        baseProtein: dbFood.protein,
        baseCarbs: dbFood.carbs,
        baseFat: dbFood.fat,
        portionMultiplier: 1,
        oilLevel: 'normal',
        oilSensitive: dbFood.oilSensitive,
        cookingMethod: dbFood.unitLabel,
        source: 'database',
      };
    } else {
      dishTitle = matchedEntry.fallbackName;
      item = {
        id: createId('mp'),
        name: matchedEntry.fallbackName,
        baseGrams: matchedEntry.grams,
        baseCalories: matchedEntry.cal,
        baseProtein: matchedEntry.p,
        baseCarbs: matchedEntry.c,
        baseFat: matchedEntry.f,
        portionMultiplier: 1,
        oilLevel: 'normal',
        oilSensitive: Boolean(matchedEntry.oil),
        cookingMethod: '1 phần',
        source: 'demo',
      };
    }
  } else {
    const topRaw = categories[0]?.categoryName || 'Món ăn';
    const cleanTop = topRaw.split(',')[0].replace(/_/g, ' ').trim();
    dishTitle = `Món ăn (${cleanTop})`;
    matchedLabel = cleanTop;
    matchedScore = Math.round((categories[0]?.score || 0.25) * 100);
    item = {
      id: createId('mp'),
      name: cleanTop.charAt(0).toUpperCase() + cleanTop.slice(1),
      baseGrams: 250,
      baseCalories: 420,
      baseProtein: 20,
      baseCarbs: 48,
      baseFat: 16,
      portionMultiplier: 1,
      oilLevel: 'normal',
      oilSensitive: true,
      cookingMethod: 'Ước lượng AI',
      source: 'demo',
    };
  }

  return {
    dishTitle,
    items: [item],
    mealTip:
      'AI Vision miễn phí (MediaPipe) đã nhận diện sơ bộ món ăn — bạn hãy kiểm tra lại tên món, khẩu phần và mức dầu mỡ trước khi lưu nhé!',
    confidenceNote: `Nhận diện trực tiếp bởi Google MediaPipe Vision miễn phí (${matchedLabel || dishTitle}, độ tin cậy ~${Math.max(15, matchedScore)}%).`,
    imageUri,
    isDemoMode: false,
  };
}
