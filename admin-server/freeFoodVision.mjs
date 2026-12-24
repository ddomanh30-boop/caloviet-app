import path from 'node:path';
import { fileURLToPath } from 'node:url';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const MODEL_ID = 'onnx-community/swin-finetuned-food101-ONNX';

// Full Food-101 nutrition mapping (101 classes) -> Vietnamese dish name + realistic macros
const FOOD101_VI_MAP = {
  apple_pie: { name: 'Bánh táo nướng (Apple Pie)', grams: 125, calories: 296, protein: 2.4, carbs: 42, fat: 14, cookingMethod: '1 miếng nướng', oilSensitive: false },
  baby_back_ribs: { name: 'Sườn heo nướng BBQ', grams: 220, calories: 580, protein: 38, carbs: 18, fat: 40, cookingMethod: '1 phần nướng sốt BBQ', oilSensitive: true },
  baklava: { name: 'Bánh Baklava mật ong hạt', grams: 80, calories: 334, protein: 5.4, carbs: 30, fat: 22, cookingMethod: '1 phần ngọt', oilSensitive: false },
  beef_carpaccio: { name: 'Bò tái Carpaccio kiểu Ý', grams: 140, calories: 220, protein: 24, carbs: 2, fat: 13, cookingMethod: '1 đĩa tái phô mai', oilSensitive: true },
  beef_tartare: { name: 'Bò băm sống Tartare', grams: 160, calories: 290, protein: 26, carbs: 3, fat: 19, cookingMethod: '1 phần ăn kèm trứng', oilSensitive: true },
  beet_salad: { name: 'Salad củ dền tươi', grams: 200, calories: 165, protein: 4.5, carbs: 18, fat: 8.5, cookingMethod: '1 đĩa trộn sốt', oilSensitive: true },
  beignets: { name: 'Bánh Beignet chiên đường bột', grams: 110, calories: 390, protein: 6.5, carbs: 50, fat: 18, cookingMethod: '1 phần chiên', oilSensitive: true },
  bibimbap: { name: 'Cơm trộn Hàn Quốc (Bibimbap)', grams: 420, calories: 560, protein: 24, carbs: 74, fat: 18, cookingMethod: '1 tô trộn dầu mè', oilSensitive: true },
  bread_pudding: { name: 'Bánh pudding bánh mì nướng', grams: 160, calories: 340, protein: 8, carbs: 46, fat: 14, cookingMethod: '1 phần tráng miệng', oilSensitive: false },
  breakfast_burrito: { name: 'Burrito bữa sáng trứng thịt', grams: 260, calories: 490, protein: 22, carbs: 46, fat: 24, cookingMethod: '1 cuộn nóng', oilSensitive: true },
  bruschetta: { name: 'Bánh mì nướng Bruschetta cà chua', grams: 140, calories: 240, protein: 6.5, carbs: 31, fat: 10, cookingMethod: '2 lát nướng dầu ô liu', oilSensitive: true },
  caesar_salad: { name: 'Salad Caesar gà nướng', grams: 260, calories: 350, protein: 24, carbs: 14, fat: 22, cookingMethod: '1 đĩa trộn sốt béo', oilSensitive: true },
  cannoli: { name: 'Bánh ống Cannoli kem phô mai', grams: 90, calories: 280, protein: 5.5, carbs: 31, fat: 15, cookingMethod: '1 chiếc ngọt', oilSensitive: false },
  caprese_salad: { name: 'Salad Caprese cà chua phô mai', grams: 200, calories: 270, protein: 14, carbs: 7, fat: 21, cookingMethod: '1 đĩa dầu ô liu', oilSensitive: true },
  carrot_cake: { name: 'Bánh cà rốt kem phô mai', grams: 120, calories: 410, protein: 4.8, carbs: 49, fat: 22, cookingMethod: '1 miếng bánh', oilSensitive: false },
  ceviche: { name: 'Gỏi hải sản Ceviche chanh', grams: 180, calories: 190, protein: 26, carbs: 11, fat: 4.2, cookingMethod: '1 phần trộn tươi', oilSensitive: false },
  cheesecake: { name: 'Bánh phô mai (Cheesecake)', grams: 120, calories: 385, protein: 7, carbs: 31, fat: 26, cookingMethod: '1 miếng lạnh', oilSensitive: false },
  cheese_plate: { name: 'Đĩa phô mai tổng hợp', grams: 120, calories: 430, protein: 25, carbs: 4, fat: 35, cookingMethod: '1 đĩa ăn kèm', oilSensitive: false },
  chicken_curry: { name: 'Cà ri gà (kèm nước cốt)', grams: 300, calories: 410, protein: 28, carbs: 24, fat: 22, cookingMethod: '1 tô nấu cà ri', oilSensitive: true },
  chicken_quesadilla: { name: 'Quesadilla gà phô mai áp chảo', grams: 220, calories: 520, protein: 29, carbs: 40, fat: 27, cookingMethod: '1 phần áp chảo', oilSensitive: true },
  chicken_wings: { name: 'Cánh gà chiên / nướng sốt', grams: 180, calories: 460, protein: 30, carbs: 11, fat: 33, cookingMethod: '1 phần 4–5 cánh', oilSensitive: true },
  chocolate_cake: { name: 'Bánh kem sô cô la', grams: 115, calories: 420, protein: 5.5, carbs: 56, fat: 20, cookingMethod: '1 miếng bánh', oilSensitive: false },
  chocolate_mousse: { name: 'Mousse sô cô la', grams: 110, calories: 290, protein: 4.5, carbs: 24, fat: 19.5, cookingMethod: '1 cốc tráng miệng', oilSensitive: false },
  churros: { name: 'Bánh Churros chiên quế đường', grams: 120, calories: 410, protein: 5.5, carbs: 48, fat: 22, cookingMethod: '1 phần chiên', oilSensitive: true },
  clam_chowder: { name: 'Súp kem ngao (Clam Chowder)', grams: 280, calories: 280, protein: 12, carbs: 24, fat: 15, cookingMethod: '1 tô súp kem', oilSensitive: true },
  club_sandwich: { name: 'Bánh mì kẹp Club Sandwich', grams: 260, calories: 510, protein: 26, carbs: 44, fat: 25, cookingMethod: '1 phần kẹp sốt mayo', oilSensitive: true },
  crab_cakes: { name: 'Chả cua áp chảo (Crab Cakes)', grams: 160, calories: 330, protein: 20, carbs: 18, fat: 20, cookingMethod: '2 miếng áp chảo', oilSensitive: true },
  creme_brulee: { name: 'Bánh kem nướng Crème Brûlée', grams: 120, calories: 340, protein: 5.2, carbs: 28, fat: 23, cookingMethod: '1 chén nướng', oilSensitive: false },
  croque_madame: { name: 'Bánh mì nướng phô mai trứng ốp (Croque Madame)', grams: 260, calories: 560, protein: 28, carbs: 36, fat: 34, cookingMethod: '1 phần nướng bơ', oilSensitive: true },
  cup_cakes: { name: 'Bánh Cupcake kem bơ', grams: 85, calories: 305, protein: 3.4, carbs: 41, fat: 14, cookingMethod: '1 chiếc nhỏ', oilSensitive: false },
  deviled_eggs: { name: 'Trứng luộc nhồi sốt (Deviled Eggs)', grams: 120, calories: 250, protein: 12, carbs: 2, fat: 21, cookingMethod: '2 quả kèm sốt mayo', oilSensitive: true },
  donuts: { name: 'Bánh Donut phủ đường', grams: 75, calories: 290, protein: 3.8, carbs: 34, fat: 16, cookingMethod: '1 chiếc chiên', oilSensitive: true },
  dumplings: { name: 'Há cảo / Sủi cảo hấp chiên', grams: 180, calories: 320, protein: 14, carbs: 38, fat: 12, cookingMethod: '1 đĩa 6–8 viên', oilSensitive: true },
  edamame: { name: 'Đậu nành Nhật luộc (Edamame)', grams: 150, calories: 180, protein: 17, carbs: 13, fat: 7.5, cookingMethod: '1 đĩa luộc muối', oilSensitive: false },
  eggs_benedict: { name: 'Trứng chần Eggs Benedict', grams: 250, calories: 520, protein: 22, carbs: 30, fat: 35, cookingMethod: '1 phần sốt bơ trứng', oilSensitive: true },
  escargots: { name: 'Ốc sên nướng bơ tỏi (Escargots)', grams: 140, calories: 310, protein: 18, carbs: 4, fat: 25, cookingMethod: '1 đĩa nướng bơ', oilSensitive: true },
  falafel: { name: 'Viên đậu gà chiên (Falafel)', grams: 160, calories: 360, protein: 13, carbs: 34, fat: 19, cookingMethod: '1 phần chiên', oilSensitive: true },
  filet_mignon: { name: 'Bít tết thăn nội bò (Filet Mignon)', grams: 200, calories: 420, protein: 42, carbs: 2, fat: 27, cookingMethod: '1 miếng áp chảo bơ', oilSensitive: true },
  fish_and_chips: { name: 'Cá tẩm bột chiên & khoai tây chiên', grams: 340, calories: 740, protein: 32, carbs: 64, fat: 39, cookingMethod: '1 phần chiên giòn', oilSensitive: true },
  foie_gras: { name: 'Gan ngỗng áp chảo (Foie Gras)', grams: 90, calories: 415, protein: 10, carbs: 4, fat: 40, cookingMethod: '1 phần áp chảo', oilSensitive: true },
  french_fries: { name: 'Khoai tây chiên giòn', grams: 150, calories: 420, protein: 5, carbs: 54, fat: 20, cookingMethod: '1 phần chiên ngập dầu', oilSensitive: true },
  french_onion_soup: { name: 'Súp hành tây kiểu Pháp phủ phô mai', grams: 300, calories: 295, protein: 13, carbs: 26, fat: 15, cookingMethod: '1 tô nướng phô mai', oilSensitive: true },
  french_toast: { name: 'Bánh mì nướng bơ trứng mật ong', grams: 180, calories: 390, protein: 11, carbs: 47, fat: 17, cookingMethod: '2 lát áp chảo bơ', oilSensitive: true },
  fried_calamari: { name: 'Mực vòng tẩm bột chiên giòn', grams: 170, calories: 390, protein: 22, carbs: 28, fat: 21, cookingMethod: '1 đĩa chiên', oilSensitive: true },
  fried_rice: { name: 'Cơm chiên dương châu / thập cẩm', grams: 280, calories: 510, protein: 16, carbs: 68, fat: 19, cookingMethod: '1 đĩa chiên chảo', oilSensitive: true },
  frozen_yogurt: { name: 'Sữa chua đá lạnh (Frozen Yogurt)', grams: 150, calories: 190, protein: 6.5, carbs: 32, fat: 4, cookingMethod: '1 cốc lạnh', oilSensitive: false },
  garlic_bread: { name: 'Bánh mì bơ tỏi nướng', grams: 100, calories: 350, protein: 8.5, carbs: 42, fat: 16, cookingMethod: '2 lát nướng bơ', oilSensitive: true },
  gnocchi: { name: 'Mì khoai tây Gnocchi sốt', grams: 250, calories: 420, protein: 12, carbs: 62, fat: 14, cookingMethod: '1 đĩa sốt nóng', oilSensitive: true },
  greek_salad: { name: 'Salad Hy Lạp phô mai Feta', grams: 240, calories: 240, protein: 8, carbs: 11, fat: 18, cookingMethod: '1 đĩa dầu ô liu', oilSensitive: true },
  grilled_cheese_sandwich: { name: 'Bánh mì nướng phô mai chảy', grams: 150, calories: 430, protein: 15, carbs: 36, fat: 25, cookingMethod: '1 phần áp chảo bơ', oilSensitive: true },
  grilled_salmon: { name: 'Cá hồi nướng áp chảo', grams: 180, calories: 370, protein: 36, carbs: 1, fat: 24, cookingMethod: '1 phi lê nướng', oilSensitive: true },
  guacamole: { name: 'Sốt bơ nghiền Guacamole', grams: 100, calories: 160, protein: 2, carbs: 9, fat: 14, cookingMethod: '1 chén ăn kèm', oilSensitive: false },
  gyoza: { name: 'Há cảo Nhật áp chảo (Gyoza)', grams: 160, calories: 310, protein: 13, carbs: 36, fat: 13, cookingMethod: '1 đĩa 6 chiếc', oilSensitive: true },
  hamburger: { name: 'Burger bò phô mai', grams: 240, calories: 560, protein: 28, carbs: 44, fat: 30, cookingMethod: '1 chiếc bánh kẹp', oilSensitive: true },
  hot_and_sour_soup: { name: 'Súp chua cay', grams: 280, calories: 130, protein: 8, carbs: 14, fat: 4.5, cookingMethod: '1 tô súp nóng', oilSensitive: false },
  hot_dog: { name: 'Bánh mì xúc xích (Hot Dog)', grams: 150, calories: 360, protein: 13, carbs: 31, fat: 20, cookingMethod: '1 chiếc kẹp sốt', oilSensitive: true },
  huevos_rancheros: { name: 'Trứng sốt cà chua kiểu Mexico', grams: 260, calories: 420, protein: 18, carbs: 34, fat: 24, cookingMethod: '1 đĩa ăn sáng', oilSensitive: true },
  hummus: { name: 'Sốt đậu gà Hummus', grams: 100, calories: 190, protein: 7.5, carbs: 15, fat: 11, cookingMethod: '1 chén chấm', oilSensitive: true },
  ice_cream: { name: 'Kem tươi mát lạnh', grams: 110, calories: 230, protein: 3.8, carbs: 26, fat: 12, cookingMethod: '1 viên / cốc', oilSensitive: false },
  lasagna: { name: 'Mì đút lò Lasagna bò phô mai', grams: 300, calories: 540, protein: 29, carbs: 44, fat: 28, cookingMethod: '1 miếng nướng lò', oilSensitive: true },
  lobster_bisque: { name: 'Súp kem tôm hùm', grams: 260, calories: 290, protein: 14, carbs: 15, fat: 19, cookingMethod: '1 tô súp béo', oilSensitive: true },
  lobster_roll_sandwich: { name: 'Bánh mì kẹp tôm hùm bơ', grams: 210, calories: 460, protein: 24, carbs: 36, fat: 24, cookingMethod: '1 ổ kẹp sốt bơ', oilSensitive: true },
  macaroni_and_cheese: { name: 'Nui đút lò phô mai (Mac & Cheese)', grams: 260, calories: 510, protein: 19, carbs: 49, fat: 26, cookingMethod: '1 phần sốt kem phô mai', oilSensitive: true },
  macarons: { name: 'Bánh Macaron Pháp', grams: 50, calories: 215, protein: 3.2, carbs: 29, fat: 9.5, cookingMethod: '3 chiếc nhỏ', oilSensitive: false },
  miso_soup: { name: 'Canh súp Miso rong biển đậu hũ', grams: 240, calories: 65, protein: 4.5, carbs: 7, fat: 2, cookingMethod: '1 chén canh nóng', oilSensitive: false },
  mussels: { name: 'Vẹm xanh hấp vang / tỏi', grams: 240, calories: 260, protein: 31, carbs: 9, fat: 10, cookingMethod: '1 đĩa hấp sốt', oilSensitive: true },
  nachos: { name: 'Bánh ngô Nachos phủ phô mai', grams: 220, calories: 590, protein: 18, carbs: 56, fat: 33, cookingMethod: '1 đĩa ăn vặt', oilSensitive: true },
  omelette: { name: 'Trứng ốp lết / cuộn rau củ (Omelette)', grams: 160, calories: 270, protein: 17, carbs: 4, fat: 20, cookingMethod: '1 phần chiên chảo', oilSensitive: true },
  onion_rings: { name: 'Hành tây vòng chiên giòn', grams: 140, calories: 410, protein: 5.5, carbs: 47, fat: 22, cookingMethod: '1 đĩa chiên', oilSensitive: true },
  oysters: { name: 'Hàu tươi / nướng', grams: 150, calories: 120, protein: 14, carbs: 6, fat: 3.8, cookingMethod: '1 đĩa 6 con', oilSensitive: false },
  pad_thai: { name: 'Hủ tiếu xào Pad Thái', grams: 320, calories: 540, protein: 22, carbs: 66, fat: 21, cookingMethod: '1 đĩa xào chảo', oilSensitive: true },
  paella: { name: 'Cơm hải sản Tây Ban Nha (Paella)', grams: 320, calories: 480, protein: 26, carbs: 58, fat: 16, cookingMethod: '1 phần chảo nóng', oilSensitive: true },
  pancakes: { name: 'Bánh kếp Pancakes mật ong', grams: 180, calories: 410, protein: 10, carbs: 64, fat: 12, cookingMethod: '2–3 chiếc áp chảo', oilSensitive: true },
  panna_cotta: { name: 'Panna Cotta kem sữa', grams: 120, calories: 260, protein: 3.8, carbs: 24, fat: 17, cookingMethod: '1 cốc lạnh', oilSensitive: false },
  peking_duck: { name: 'Vịt quay Bắc Kinh', grams: 200, calories: 520, protein: 32, carbs: 14, fat: 37, cookingMethod: '1 phần quay giòn da', oilSensitive: true },
  pho: { name: 'Phở bò Việt Nam', grams: 480, calories: 440, protein: 26, carbs: 58, fat: 11, cookingMethod: '1 tô đầy đủ', oilSensitive: false },
  pizza: { name: 'Pizza phô mai / thập cẩm', grams: 220, calories: 590, protein: 24, carbs: 68, fat: 24, cookingMethod: '2 lát nướng lò', oilSensitive: true },
  pork_chop: { name: 'Sườn cốt lết heo áp chảo', grams: 200, calories: 410, protein: 36, carbs: 2, fat: 28, cookingMethod: '1 miếng áp chảo', oilSensitive: true },
  poutine: { name: 'Khoai tây chiên sốt phô mai (Poutine)', grams: 280, calories: 640, protein: 18, carbs: 60, fat: 36, cookingMethod: '1 phần chiên sốt béo', oilSensitive: true },
  prime_rib: { name: 'Bò nướng nguyên tảng (Prime Rib)', grams: 220, calories: 590, protein: 42, carbs: 1, fat: 46, cookingMethod: '1 lát dày nướng', oilSensitive: true },
  pulled_pork_sandwich: { name: 'Bánh mì kẹp thịt heo xé BBQ', grams: 240, calories: 520, protein: 28, carbs: 49, fat: 23, cookingMethod: '1 chiếc bánh kẹp', oilSensitive: true },
  ramen: { name: 'Mì Ramen Nhật Bản', grams: 480, calories: 530, protein: 24, carbs: 64, fat: 19, cookingMethod: '1 tô nước dùng béo', oilSensitive: true },
  ravioli: { name: 'Mì gói nhân phô mai / thịt (Ravioli)', grams: 250, calories: 420, protein: 18, carbs: 50, fat: 16, cookingMethod: '1 đĩa sốt nóng', oilSensitive: true },
  red_velvet_cake: { name: 'Bánh Red Velvet kem phô mai', grams: 120, calories: 430, protein: 5, carbs: 52, fat: 22, cookingMethod: '1 miếng bánh', oilSensitive: false },
  risotto: { name: 'Cơm Ý Risotto kem nấm / hải sản', grams: 280, calories: 460, protein: 13, carbs: 59, fat: 19, cookingMethod: '1 đĩa nấu bơ phô mai', oilSensitive: true },
  samosa: { name: 'Bánh tam giác chiên (Samosa)', grams: 120, calories: 320, protein: 6.5, carbs: 36, fat: 17, cookingMethod: '2 chiếc chiên', oilSensitive: true },
  sashimi: { name: 'Sashimi cá hồi / cá ngừ tươi', grams: 160, calories: 230, protein: 32, carbs: 1, fat: 10.5, cookingMethod: '1 đĩa tươi sống', oilSensitive: false },
  scallops: { name: 'Sò điệp áp chảo bơ tỏi', grams: 160, calories: 240, protein: 26, carbs: 6, fat: 12, cookingMethod: '1 đĩa áp chảo', oilSensitive: true },
  seaweed_salad: { name: 'Salad rong biển trộn mè', grams: 140, calories: 110, protein: 3.5, carbs: 14, fat: 4.5, cookingMethod: '1 đĩa trộn dầu mè', oilSensitive: true },
  shrimp_and_grits: { name: 'Tôm áp chảo kèm cháo bắp béo', grams: 280, calories: 470, protein: 27, carbs: 42, fat: 21, cookingMethod: '1 tô bơ phô mai', oilSensitive: true },
  spaghetti_bolognese: { name: 'Mì Ý sốt bò bằm (Bolognese)', grams: 320, calories: 490, protein: 24, carbs: 60, fat: 17, cookingMethod: '1 đĩa sốt nóng', oilSensitive: true },
  spaghetti_carbonara: { name: 'Mì Ý sốt kem thịt xông khói (Carbonara)', grams: 310, calories: 580, protein: 22, carbs: 57, fat: 29, cookingMethod: '1 đĩa sốt kem béo', oilSensitive: true },
  spring_rolls: { name: 'Gỏi cuốn / Chả giò Việt Nam', grams: 180, calories: 290, protein: 12, carbs: 36, fat: 10.5, cookingMethod: '1 đĩa 3–4 cuốn', oilSensitive: true },
  steak: { name: 'Bít tết bò (Steak)', grams: 220, calories: 470, protein: 44, carbs: 1, fat: 32, cookingMethod: '1 miếng áp chảo', oilSensitive: true },
  strawberry_shortcake: { name: 'Bánh kem dâu tây tươi', grams: 120, calories: 310, protein: 4.2, carbs: 41, fat: 14, cookingMethod: '1 miếng bánh', oilSensitive: false },
  sushi: { name: 'Sushi tổng hợp', grams: 220, calories: 340, protein: 15, carbs: 54, fat: 6.5, cookingMethod: '1 đĩa 6–8 miếng', oilSensitive: false },
  tacos: { name: 'Bánh Tacos kẹp thịt rau', grams: 200, calories: 420, protein: 20, carbs: 39, fat: 20, cookingMethod: '2 chiếc kẹp', oilSensitive: true },
  takoyaki: { name: 'Bánh bạch tuộc Takoyaki', grams: 160, calories: 310, protein: 11, carbs: 36, fat: 14, cookingMethod: '1 hộp 6 viên kèm sốt', oilSensitive: true },
  tiramisu: { name: 'Bánh Tiramisu cà phê', grams: 115, calories: 330, protein: 6.2, carbs: 34, fat: 19, cookingMethod: '1 miếng lạnh', oilSensitive: false },
  tuna_tartare: { name: 'Cá ngừ tươi trộn Tartare', grams: 150, calories: 210, protein: 29, carbs: 3, fat: 8.5, cookingMethod: '1 phần trộn tươi', oilSensitive: true },
  waffles: { name: 'Bánh tổ ong Waffle mật ong', grams: 150, calories: 420, protein: 9.5, carbs: 54, fat: 18, cookingMethod: '1 phần nướng bơ', oilSensitive: true },
};

let classifierPromise = null;
let loadedDtype = null;
let cachedRawImage = null;

function prettifyLabel(rawLabel) {
  return String(rawLabel || 'Món ăn')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function getNutritionForLabel(label) {
  const key = String(label || '').trim().toLowerCase().replace(/\s+/g, '_');
  if (FOOD101_VI_MAP[key]) {
    return FOOD101_VI_MAP[key];
  }
  return {
    name: prettifyLabel(key),
    grams: 220,
    calories: 360,
    protein: 16,
    carbs: 40,
    fat: 14,
    cookingMethod: '1 phần ước lượng',
    oilSensitive: true,
  };
}

async function getFoodClassifier() {
  if (classifierPromise) return classifierPromise;

  classifierPromise = (async () => {
    const { env, pipeline, RawImage } = await import('@huggingface/transformers');
    env.cacheDir = path.join(__dirname, '.cache');
    env.allowLocalModels = true;
    cachedRawImage = RawImage;

    const dtypesToTry = ['q4', 'q8', 'fp32'];
    let lastError = null;
    for (const dtype of dtypesToTry) {
      try {
        console.log(`[Free Vision AI] Đang nạp model ${MODEL_ID} (dtype: ${dtype})...`);
        const clf = await pipeline('image-classification', MODEL_ID, { dtype });
        loadedDtype = dtype;
        console.log(`[Free Vision AI] Đã sẵn sàng! (${MODEL_ID} · ${dtype})`);
        return clf;
      } catch (err) {
        lastError = err;
        console.warn(
          `[Free Vision AI] Không nạp được dtype=${dtype}:`,
          err instanceof Error ? err.message : String(err)
        );
      }
    }
    classifierPromise = null;
    throw lastError || new Error('Không thể nạp model Food-101 miễn phí.');
  })();

  return classifierPromise;
}

export async function warmupFreeVision() {
  try {
    await getFoodClassifier();
  } catch (err) {
    console.warn(
      '[Free Vision AI] Warm-up thất bại (sẽ thử lại khi có ảnh gửi lên):',
      err instanceof Error ? err.message : String(err)
    );
  }
}

export function isFreeVisionReady() {
  return Boolean(loadedDtype);
}

export async function analyzeFoodPhotoFree(base64Image, mimeType = 'image/jpeg') {
  const classifier = await getFoodClassifier();
  const cleanBase64 = String(base64Image || '').replace(/^data:image\/[^;]+;base64,/i, '');
  const buffer = Buffer.from(cleanBase64, 'base64');
  if (buffer.length < 32) {
    throw new Error('Dữ liệu ảnh quá nhỏ hoặc không hợp lệ.');
  }

  const blob = new Blob([buffer], { type: mimeType || 'image/jpeg' });
  const image = await cachedRawImage.fromBlob(blob);
  const results = await classifier(image, { topk: 3 });

  if (!Array.isArray(results) || results.length === 0) {
    throw new Error('AI chưa nhận diện được món ăn trong ảnh.');
  }

  const top1 = results[0];
  const top2 = results[1];
  const top1Pct = Math.round((Number(top1.score) || 0) * 100);
  const primary = getNutritionForLabel(top1.label);

  const items = [
    {
      name: primary.name,
      grams: primary.grams,
      calories: primary.calories,
      protein: primary.protein,
      carbs: primary.carbs,
      fat: primary.fat,
      cookingMethod: primary.cookingMethod,
      oilSensitive: primary.oilSensitive,
    },
  ];

  // Add second distinct dish only when confidence is meaningfully high
  if (
    top2 &&
    Number(top2.score) >= 0.22 &&
    String(top2.label).toLowerCase() !== String(top1.label).toLowerCase()
  ) {
    const secondary = getNutritionForLabel(top2.label);
    const scale = 0.55;
    items.push({
      name: `${secondary.name} (gợi ý kèm)`,
      grams: Math.max(30, Math.round(secondary.grams * scale)),
      calories: Math.round(secondary.calories * scale),
      protein: Math.round(secondary.protein * scale * 10) / 10,
      carbs: Math.round(secondary.carbs * scale * 10) / 10,
      fat: Math.round(secondary.fat * scale * 10) / 10,
      cookingMethod: secondary.cookingMethod,
      oilSensitive: secondary.oilSensitive,
    });
  }

  const tip =
    primary.calories >= 500
      ? 'Món này khá giàu năng lượng — bạn có thể kéo giảm khẩu phần hoặc chọn mức Ít dầu mỡ nếu đang giảm cân.'
      : primary.protein >= 22
        ? 'Món này giàu đạm, rất tốt cho việc giữ cơ và no lâu. Nhớ kiểm tra thêm nước sốt/dầu mỡ kèm theo.'
        : 'Bạn có thể chỉnh nhanh khẩu phần, thêm món kèm hoặc gạt mức dầu mỡ trước khi lưu vào nhật ký.';

  const altNames = results
    .slice(1, 3)
    .filter((r) => (Number(r.score) || 0) >= 0.08)
    .map((r) => `${getNutritionForLabel(r.label).name} (${Math.round(r.score * 100)}%)`);

  const confidenceNote =
    altNames.length > 0
      ? `Nhận diện miễn phí Food-101: ${primary.name} (${top1Pct}%). Gợi ý khác: ${altNames.join(', ')}. Hãy chỉnh khẩu phần nếu cần.`
      : `Nhận diện miễn phí Food-101: ${primary.name} (${top1Pct}%). Giá trị calo là ước lượng chuẩn — hãy chỉnh khẩu phần/dầu mỡ theo đĩa thực tế.`;

  return {
    dishTitle: primary.name,
    items,
    mealTip: tip,
    confidenceNote,
  };
}
