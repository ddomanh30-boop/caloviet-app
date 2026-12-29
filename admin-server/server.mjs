import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { analyzeFoodPhotoFree, isFreeVisionReady, warmupFreeVision } from './freeFoodVision.mjs';
import {
  deleteUserById,
  getAuthStorageMode,
  getUserById,
  listUsersForAdmin,
  loginUser,
  registerUser,
  setUserSubscription,
  updateUserName,
  verifyAuthToken,
} from './authStore.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function loadEnvFile(filePath) {
  try {
    if (!fs.existsSync(filePath)) return;
    const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
    for (const raw of lines) {
      const line = raw.trim();
      if (!line || line.startsWith('#')) continue;
      const eq = line.indexOf('=');
      if (eq <= 0) continue;
      const key = line.slice(0, eq).trim();
      let val = line.slice(eq + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (!process.env[key]) {
        process.env[key] = val;
      }
    }
  } catch {
    // ignore env read errors
  }
}

loadEnvFile(path.join(__dirname, '..', '.env'));
loadEnvFile(path.join(__dirname, '.env'));

const PORT = Number(process.env.PORT || process.env.ADMIN_PORT || 4000);
const DEFAULT_PATH = path.join(__dirname, 'defaultConfig.json');
const CONFIG_DIR = process.env.CONFIG_DIR ? path.resolve(process.env.CONFIG_DIR) : __dirname;
const CONFIG_PATH = path.join(CONFIG_DIR, 'config.json');
const INDEX_HTML_PATH = path.join(__dirname, 'public', 'index.html');
const POSE_ANALYZER_HTML_PATH = path.join(__dirname, 'public', 'pose-analyzer.html');
const APP_DIST_DIR = path.join(__dirname, 'app-dist');
const TEMP_VIDEO_DIR = path.join(os.tmpdir(), 'caloviet-temp-videos');
const TEMP_VIDEO_TTL_MS = 15 * 60 * 1000;
const ADMIN_PASSWORD = String(process.env.ADMIN_PASSWORD || '').trim();

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm',
  '.map': 'application/json; charset=utf-8',
  '.mp4': 'video/mp4',
  '.mov': 'video/quicktime',
  '.webm': 'video/webm',
};

const GEMINI_INTERACTIONS_URL =
  'https://generativelanguage.googleapis.com/v1/interactions';
const OPENROUTER_CHAT_URL = 'https://openrouter.ai/api/v1/chat/completions';

const MEAL_SYSTEM_INSTRUCTION = `Chuyên gia dinh dưỡng Việt Nam.
Tách bữa ăn thành từng thành phần (Việt/Âu) với calories ≈ 4*P + 4*C + 9*F theo Viện Dinh dưỡng VN & USDA.
oilSensitive=true cho món chiên/xào/nướng phết dầu/bơ, kho mỡ, sốt béo.
Nếu có audio, ghi vào transcript. Viết mealTip (1 câu tiếng Việt tích cực) và confidenceNote (1 câu ngắn). Trả đúng JSON schema.`;

const MEAL_ANALYSIS_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['dishTitle', 'items', 'mealTip', 'confidenceNote'],
  properties: {
    dishTitle: { type: 'string' },
    transcript: { type: 'string' },
    mealTip: { type: 'string' },
    confidenceNote: { type: 'string' },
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
          name: { type: 'string' },
          grams: { type: 'number' },
          calories: { type: 'number' },
          protein: { type: 'number' },
          carbs: { type: 'number' },
          fat: { type: 'number' },
          cookingMethod: { type: 'string' },
          oilSensitive: { type: 'boolean' },
        },
      },
    },
  },
};

function ensureConfigFile() {
  if (!fs.existsSync(CONFIG_DIR)) {
    fs.mkdirSync(CONFIG_DIR, { recursive: true });
  }
  if (!fs.existsSync(CONFIG_PATH)) {
    fs.copyFileSync(DEFAULT_PATH, CONFIG_PATH);
  }
}

function readDefaultConfig() {
  return JSON.parse(fs.readFileSync(DEFAULT_PATH, 'utf8'));
}

function mergeWithDefaults(current) {
  const def = readDefaultConfig();
  const geminiKey =
    typeof current.ai?.geminiApiKey === 'string'
      ? current.ai.geminiApiKey
      : def.ai.geminiApiKey;
  const openrouterKey =
    typeof current.ai?.openrouterApiKey === 'string'
      ? current.ai.openrouterApiKey
      : def.ai.openrouterApiKey || '';

  return {
    ...def,
    ...current,
    theme: { ...def.theme, ...(current.theme || {}) },
    content: {
      ...def.content,
      ...(current.content || {}),
      tabLabels: {
        home: current.content?.tabLabels?.home ?? def.content.tabLabels.home,
        progress: current.content?.tabLabels?.progress ?? def.content.tabLabels.progress,
        scan: current.content?.tabLabels?.scan ?? def.content.tabLabels.scan,
        formCheck: current.content?.tabLabels?.formCheck ?? def.content.tabLabels.formCheck,
        profile: current.content?.tabLabels?.profile ?? def.content.tabLabels.profile,
      },
      buttons: {
        ...def.content.buttons,
        ...(current.content?.buttons || {}),
      },
      icons: {
        ...def.content.icons,
        ...(current.content?.icons || {}),
        tabIcons: {
          ...def.content.icons.tabIcons,
          ...(current.content?.icons?.tabIcons || {}),
        },
      },
      sectionTexts: {
        ...def.content.sectionTexts,
        ...(current.content?.sectionTexts || {}),
      },
      aiTexts: {
        ...def.content.aiTexts,
        ...(current.content?.aiTexts || {}),
      },
    },
    ux: {
      ...def.ux,
      ...(current.ux || {}),
      homeSections:
        Array.isArray(current.ux?.homeSections) && current.ux.homeSections.length > 0
          ? current.ux.homeSections
          : def.ux.homeSections,
      progressSections:
        Array.isArray(current.ux?.progressSections) && current.ux.progressSections.length > 0
          ? current.ux.progressSections
          : def.ux.progressSections,
    },
    ai: {
      geminiApiKey: geminiKey,
      geminiModel:
        current.ai?.geminiModel === 'gemini-4-hydrogen'
          ? 'gemini-4-hydrogen'
          : 'gemini-3.5-flash-lite',
      openrouterApiKey: openrouterKey,
      hasServerKey: Boolean(
        (process.env.GEMINI_API_KEY || geminiKey || '').trim() ||
          (process.env.OPENROUTER_API_KEY || openrouterKey || '').trim()
      ),
    },
    customBlocks: Array.isArray(current.customBlocks) ? current.customBlocks : [],
    managedFoods: Array.isArray(current.managedFoods) ? current.managedFoods : [],
    achievements:
      Array.isArray(current.achievements) && current.achievements.length > 0
        ? current.achievements
        : def.achievements,
  };
}

function readConfig() {
  ensureConfigFile();
  const raw = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
  return mergeWithDefaults(raw);
}

function sanitizePublicConfig(cfg, includeSecrets) {
  const safeAi = {
    geminiApiKey: includeSecrets ? String(cfg.ai?.geminiApiKey || '') : '',
    openrouterApiKey: includeSecrets ? String(cfg.ai?.openrouterApiKey || '') : '',
    geminiModel: cfg.ai?.geminiModel || 'gemini-4-hydrogen',
    hasServerKey: Boolean(cfg.ai?.hasServerKey),
  };
  return { ...cfg, ai: safeAi };
}

function writeConfig(next) {
  const merged = mergeWithDefaults(next);
  const { hasServerKey: _ignore, ...aiPersist } = merged.ai;
  const stamped = {
    ...merged,
    ai: aiPersist,
    version: 1,
    updatedAt: new Date().toISOString(),
  };
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(stamped, null, 2), 'utf8');
  return mergeWithDefaults(stamped);
}

function isAdminAuthorized(req) {
  if (!ADMIN_PASSWORD) return true;
  const auth = req.headers.authorization || '';
  if (!auth.startsWith('Basic ')) return false;
  const decoded = Buffer.from(auth.slice(6), 'base64').toString('utf8');
  const sep = decoded.indexOf(':');
  const pass = sep >= 0 ? decoded.slice(sep + 1) : decoded;
  const a = Buffer.from(pass);
  const b = Buffer.from(ADMIN_PASSWORD);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function requireAdminAuth(req, res) {
  if (isAdminAuthorized(req)) return true;
  res.writeHead(401, {
    'WWW-Authenticate': 'Basic realm="CaloViet Admin CMS"',
    'Content-Type': 'text/plain; charset=utf-8',
  });
  res.end('Vui lòng đăng nhập để truy cập trang quản trị CaloViệt CMS.');
  return false;
}

function sendJson(res, status, data) {
  const body = JSON.stringify(data, null, 2);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, PUT, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function readRequestBody(req, maxBytes = 2 * 1024 * 1024) {
  return readRequestBuffer(req, maxBytes).then((buf) => buf.toString('utf8'));
}

function readRequestBuffer(req, maxBytes = 2 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error(`Payload quá lớn (>${Math.round(maxBytes / (1024 * 1024))}MB).`));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function cleanupTempVideos() {
  try {
    if (!fs.existsSync(TEMP_VIDEO_DIR)) return;
    const now = Date.now();
    for (const file of fs.readdirSync(TEMP_VIDEO_DIR)) {
      const fullPath = path.join(TEMP_VIDEO_DIR, file);
      const stat = fs.statSync(fullPath);
      if (now - stat.mtimeMs > TEMP_VIDEO_TTL_MS) {
        fs.unlinkSync(fullPath);
      }
    }
  } catch {
    // ignore cleanup errors
  }
}

setInterval(cleanupTempVideos, 5 * 60 * 1000).unref();

function normalizeText(input) {
  return String(input || '')
    .toLowerCase()
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractInteractionText(data) {
  if (Array.isArray(data?.steps)) {
    const modelSteps = data.steps.filter((s) => s.type === 'model_output');
    if (modelSteps.length > 0) {
      const last = modelSteps[modelSteps.length - 1];
      const texts = (last.content || [])
        .filter((p) => p.type === 'text' && typeof p.text === 'string')
        .map((p) => p.text);
      if (texts.length > 0) return texts.join('\n').trim();
    }
  }
  if (Array.isArray(data?.outputs)) {
    const fallback = data.outputs
      .filter((p) => p.type === 'text' && typeof p.text === 'string')
      .map((p) => p.text)
      .join('\n')
      .trim();
    if (fallback) return fallback;
  }
  return '';
}

function stripJsonFences(raw) {
  return String(raw || '')
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
}

function parseModelJson(raw) {
  const cleaned = stripJsonFences(raw);
  try {
    return JSON.parse(cleaned);
  } catch {
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
    }
    throw new Error('Không đọc được JSON hợp lệ từ AI.');
  }
}

const modelCooldownUntil = new Map();
const MODEL_COOLDOWN_MS = 5 * 60 * 1000;
const aiResponseCache = new Map();
const AI_CACHE_TTL_MS = 10 * 60 * 1000;

function getCachedAi(key) {
  const entry = aiResponseCache.get(key);
  if (!entry) return null;
  if (entry.expiresAt < Date.now()) {
    aiResponseCache.delete(key);
    return null;
  }
  return entry.value;
}

function setCachedAi(key, value) {
  if (aiResponseCache.size >= 150) {
    const oldestKey = aiResponseCache.keys().next().value;
    if (oldestKey) aiResponseCache.delete(oldestKey);
  }
  aiResponseCache.set(key, { value, expiresAt: Date.now() + AI_CACHE_TTL_MS });
}

async function callGemini(apiKey, model, input, structured, systemInstruction) {
  const modelsToTry =
    model === 'gemini-4-hydrogen'
      ? ['gemini-4-hydrogen', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite']
      : ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-3.6-flash'];
  const retryableStatuses = new Set([404, 429, 500, 502, 503, 504]);

  let lastError = null;
  for (let i = 0; i < modelsToTry.length; i++) {
    const currentModel = modelsToTry[i];
    if ((modelCooldownUntil.get(currentModel) || 0) > Date.now()) {
      continue;
    }

    const thinkingLevel =
      currentModel.includes('lite') || currentModel === 'gemini-3.6-flash'
        ? 'minimal'
        : 'low';
    const payload = {
      model: currentModel,
      store: false,
      input,
      generation_config: {
        thinking_level: thinkingLevel,
        max_output_tokens: structured ? 650 : 380,
      },
    };
    if (structured) {
      payload.system_instruction = systemInstruction || MEAL_SYSTEM_INSTRUCTION;
      payload.response_format = {
        type: 'text',
        mime_type: 'application/json',
        schema: MEAL_ANALYSIS_SCHEMA,
      };
    } else if (systemInstruction) {
      payload.system_instruction = systemInstruction;
    }

    const timeoutMs = currentModel.includes('lite') ? 5500 : 7500;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let res;
    let rawText = '';
    try {
      res = await fetch(GEMINI_INTERACTIONS_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      rawText = await res.text();
    } catch (fetchErr) {
      modelCooldownUntil.set(currentModel, Date.now() + MODEL_COOLDOWN_MS);
      console.warn(`[Gemini] ${currentModel} timeout/err -> cooldown 5m`);
      lastError = fetchErr;
      continue;
    } finally {
      clearTimeout(timer);
    }

    let parsed = {};
    try {
      parsed = JSON.parse(rawText);
    } catch {
      lastError = new Error(`Gemini HTTP ${res.status}`);
      continue;
    }

    if (res.ok) {
      const out = extractInteractionText(parsed);
      if (out) {
        return { text: out, provider: `Gemini (${currentModel})` };
      }
      lastError = new Error('Gemini không trả về nội dung.');
      continue;
    }

    lastError = new Error(parsed?.error?.message || `Gemini HTTP ${res.status}`);
    if (res.status === 429 || res.status === 503) {
      modelCooldownUntil.set(currentModel, Date.now() + MODEL_COOLDOWN_MS);
      console.warn(`[Gemini] ${currentModel} HTTP ${res.status} -> cooldown 5m`);
    }
    if (!retryableStatuses.has(res.status)) {
      break;
    }
  }
  throw lastError || new Error('Không gọi được Gemini API.');
}

async function callOpenRouter(apiKey, messages, structured) {
  if ((modelCooldownUntil.get('openrouter/free') || 0) > Date.now()) {
    throw new Error('OpenRouter đang cooldown.');
  }
  const body = {
    model: 'openrouter/free',
    messages,
  };
  if (structured) {
    body.response_format = { type: 'json_object' };
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5500);
  let res;
  try {
    res = await fetch(OPENROUTER_CHAT_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (err) {
    modelCooldownUntil.set('openrouter/free', Date.now() + 2 * 60 * 1000);
    console.warn('[OpenRouter] timeout/err -> cooldown 2m');
    throw err;
  } finally {
    clearTimeout(timer);
  }
  const parsed = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 429 || res.status >= 500) {
      modelCooldownUntil.set('openrouter/free', Date.now() + 2 * 60 * 1000);
    }
    throw new Error(parsed?.error?.message || `OpenRouter HTTP ${res.status}`);
  }
  const text = parsed?.choices?.[0]?.message?.content;
  if (!text) throw new Error('OpenRouter không trả về nội dung.');
  return { text: String(text).trim(), provider: 'OpenRouter Free' };
}

async function runSharedAi({
  geminiInput,
  openrouterMessages,
  structured,
  systemInstruction,
}) {
  const cfg = readConfig();
  const geminiKey = String(process.env.GEMINI_API_KEY || cfg.ai?.geminiApiKey || '').trim();
  const openrouterKey = String(
    process.env.OPENROUTER_API_KEY || cfg.ai?.openrouterApiKey || ''
  ).trim();
  const preferredModel = cfg.ai?.geminiModel || 'gemini-4-hydrogen';

  if (!geminiKey && !openrouterKey) {
    return { ok: false, code: 'NO_SERVER_KEY' };
  }

  let geminiError = null;
  if (geminiKey) {
    try {
      const result = await callGemini(
        geminiKey,
        preferredModel,
        geminiInput,
        structured,
        systemInstruction
      );
      return { ok: true, ...result };
    } catch (err) {
      geminiError = err;
    }
  }

  if (openrouterKey && openrouterMessages) {
    try {
      const result = await callOpenRouter(openrouterKey, openrouterMessages, structured);
      return { ok: true, ...result };
    } catch (err) {
      return {
        ok: false,
        code: 'PROVIDER_ERROR',
        error: err instanceof Error ? err.message : 'Lỗi AI dự phòng.',
      };
    }
  }

  return {
    ok: false,
    code: 'PROVIDER_ERROR',
    error: geminiError instanceof Error ? geminiError.message : 'Không gọi được AI.',
  };
}

function serveAppIndexHtml(res) {
  const appIndex = path.join(APP_DIST_DIR, 'index.html');
  if (!fs.existsSync(appIndex)) return false;
  const cfg = readConfig();
  const appName = String(cfg.content?.appName || 'CaloViệt').replace(/[<>"']/g, '');
  const themeColor = String(cfg.theme?.primary || '#10B981').replace(/[<>"']/g, '');
  let html = fs.readFileSync(appIndex, 'utf8');
  if (!html.includes('rel="manifest"')) {
    const pwaTags = [
      `<link rel="manifest" href="/manifest.json" />`,
      `<meta name="theme-color" content="${themeColor}" />`,
      `<meta name="apple-mobile-web-app-capable" content="yes" />`,
      `<meta name="apple-mobile-web-app-title" content="${appName}" />`,
      `<meta name="mobile-web-app-capable" content="yes" />`,
    ].join('\n    ');
    html = html.replace('</head>', `    ${pwaTags}\n  </head>`);
  }
  res.writeHead(200, {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(html);
  return true;
}

function serveStaticAppFile(urlPath, res) {
  const safeRel = path.normalize(decodeURIComponent(urlPath)).replace(/^(\.\.[/\\])+/, '');
  const filePath = path.join(APP_DIST_DIR, safeRel);
  if (!filePath.startsWith(APP_DIST_DIR)) return false;
  if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) return false;

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  const cacheControl = urlPath.startsWith('/_expo/static/')
    ? 'public, max-age=31536000, immutable'
    : 'public, max-age=3600';

  res.writeHead(200, {
    'Content-Type': contentType,
    'Cache-Control': cacheControl,
  });
  fs.createReadStream(filePath).pipe(res);
  return true;
}

ensureConfigFile();

const server = http.createServer(async (req, res) => {
  const method = req.method || 'GET';
  const isGetOrHead = method === 'GET' || method === 'HEAD';
  const urlPath = (req.url || '/').split('?')[0];
  const reqStart = Date.now();
  if (urlPath.startsWith('/api/ai/') || urlPath === '/api/temp-video') {
    res.on('finish', () => {
      console.log(`[API] ${method} ${urlPath} -> ${res.statusCode} (${Date.now() - reqStart}ms)`);
    });
  }

  if (method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, PUT, POST, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    });
    res.end();
    return;
  }

  try {
    if (urlPath === '/api/health' && isGetOrHead) {
      const cfg = readConfig();
      sendJson(res, 200, {
        ok: true,
        updatedAt: cfg.updatedAt,
        appName: cfg.content?.appName,
        hasServerKey: cfg.ai?.hasServerKey,
        freeVisionEnabled: true,
        freeVisionReady: isFreeVisionReady(),
        webBundleReady: fs.existsSync(path.join(APP_DIST_DIR, 'index.html')),
        adminProtected: Boolean(ADMIN_PASSWORD),
        authStorage: getAuthStorageMode(),
      });
      return;
    }

    if (urlPath === '/manifest.json' && method === 'GET') {
      const cfg = readConfig();
      const name = cfg.content?.appName || 'CaloViệt';
      sendJson(res, 200, {
        name,
        short_name: name,
        description: cfg.content?.heroTagline || 'Quét calo & kiểm tra form tập luyện bằng AI',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: cfg.theme?.primary || '#10B981',
        background_color: cfg.theme?.background || '#F6F5F0',
        icons: [],
      });
      return;
    }

    if (urlPath === '/privacy' && isGetOrHead) {
      const cfg = readConfig();
      const appName = String(cfg.content?.appName || 'CaloViệt').replace(/[<>"']/g, '');
      const html = `<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /><title>Chính sách quyền riêng tư — ${appName}</title><style>body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;max-width:760px;margin:0 auto;padding:28px 20px;line-height:1.65;color:#0F172A;background:#F8FAFC}h1{color:#059669}h2{margin-top:26px;font-size:18px}section{background:#fff;border:1px solid #E2E8F0;border-radius:16px;padding:18px 20px;margin-top:16px}</style></head><body><h1>Chính sách quyền riêng tư — ${appName}</h1><p>Cập nhật: 24/12/2026</p><section><h2>1. Dữ liệu chúng tôi xử lý (Tiếng Việt)</h2><ul><li><strong>Hồ sơ dinh dưỡng &amp; nhật ký bữa ăn:</strong> Lưu trực tiếp trên thiết bị của bạn (AsyncStorage).</li><li><strong>Camera, Thư viện ảnh &amp; Micro:</strong> Chỉ dùng khi bạn chủ động chụp ảnh, chọn video Form Check hoặc nói tên món ăn để phân tích.</li><li><strong>Google Health Connect (Android):</strong> Khi bạn cho phép, ${appName} đọc <em>số bước chân, calo vận động, cân nặng, buổi tập</em> để hiển thị tiến độ và tính Adaptive TDEE; đồng thời ghi ngược <em>bữa ăn (dinh dưỡng), nước uống, cân nặng và buổi tập</em> về Health Connect. Chúng tôi <strong>không bán, không quảng cáo</strong> và <strong>không chuyển dữ liệu sức khỏe cho bên thứ ba</strong>.</li></ul></section><section><h2>2. Health Connect Data Policy (English)</h2><p>${appName} uses Google Health Connect strictly for user-facing fitness and nutrition tracking features (reading steps, active calories burned, exercise sessions, and weight; writing nutrition, hydration, weight, and exercise logs). The use of information received from Health Connect adheres to the Health Connect Permissions policy, including the Limited Use requirements.</p></section><section><h2>3. Liên hệ &amp; Xóa dữ liệu</h2><p>Bạn có thể thu hồi quyền Health Connect bất kỳ lúc nào trong cài đặt điện thoại Android hoặc xóa toàn bộ dữ liệu ứng dụng trong phần Cài đặt thiết bị. Mọi thắc mắc vui lòng liên hệ quản trị viên ứng dụng ${appName}.</p></section></body></html>`;
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=3600' });
      res.end(method === 'HEAD' ? undefined : html);
      return;
    }

    if (urlPath === '/api/upload' && method === 'POST') {
      if (!requireAdminAuth(req, res)) return;
      const raw = await readRequestBody(req, 8 * 1024 * 1024);
      const { filename, dataUrl } = JSON.parse(raw || '{}');
      const match = String(dataUrl || '').match(/^data:image\/(png|jpeg|jpg|webp|gif);base64,(.+)$/i);
      if (!match) {
        sendJson(res, 400, { ok: false, error: 'Định dạng ảnh chưa hỗ trợ (PNG, JPG, WebP, GIF).' });
        return;
      }
      const extMap = { png: '.png', jpeg: '.jpg', jpg: '.jpg', webp: '.webp', gif: '.gif' };
      const ext = extMap[match[1].toLowerCase()] || '.png';
      const safeStem = String(filename || 'img')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 32) || 'img';
      const outName = `${Date.now()}-${safeStem}${ext}`;
      const uploadDir = path.join(CONFIG_DIR, 'uploads');
      fs.mkdirSync(uploadDir, { recursive: true });
      fs.writeFileSync(path.join(uploadDir, outName), Buffer.from(match[2], 'base64'));
      sendJson(res, 200, { ok: true, url: `/uploads/${outName}` });
      return;
    }

    if (urlPath.startsWith('/uploads/') && isGetOrHead) {
      const uploadDir = path.join(CONFIG_DIR, 'uploads');
      const fname = path.basename(decodeURIComponent(urlPath));
      const fpath = path.join(uploadDir, fname);
      if (!fpath.startsWith(uploadDir) || !fs.existsSync(fpath) || !fs.statSync(fpath).isFile()) {
        sendJson(res, 404, { error: 'Không tìm thấy ảnh.' });
        return;
      }
      const ext = path.extname(fpath).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
        'Cache-Control': 'public, max-age=31536000, immutable',
      });
      if (method === 'HEAD') {
        res.end();
      } else {
        fs.createReadStream(fpath).pipe(res);
      }
      return;
    }

    if (urlPath === '/api/config' && method === 'GET') {
      const includeSecrets = !ADMIN_PASSWORD || isAdminAuthorized(req);
      sendJson(res, 200, sanitizePublicConfig(readConfig(), includeSecrets));
      return;
    }

    if (urlPath === '/api/config' && method === 'PUT') {
      if (!requireAdminAuth(req, res)) return;
      const raw = await readRequestBody(req);
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || !parsed.theme || !parsed.content || !parsed.ux) {
        sendJson(res, 400, { error: 'Thiếu trường theme / content / ux trong cấu hình.' });
        return;
      }
      // Preserve existing server keys if client sent masked empty strings under ADMIN_PASSWORD
      if (ADMIN_PASSWORD) {
        const existing = readConfig();
        parsed.ai = {
          ...(parsed.ai || {}),
          geminiApiKey: parsed.ai?.geminiApiKey || existing.ai?.geminiApiKey || '',
          openrouterApiKey: parsed.ai?.openrouterApiKey || existing.ai?.openrouterApiKey || '',
        };
      }
      const saved = writeConfig(parsed);
      console.log(`[Admin Studio] Config saved at ${saved.updatedAt} (preset: ${saved.presetId})`);
      sendJson(res, 200, saved);
      return;
    }

    if (urlPath === '/api/config/reset' && method === 'POST') {
      if (!requireAdminAuth(req, res)) return;
      const def = readDefaultConfig();
      const saved = writeConfig(def);
      console.log(`[Admin Studio] Config reset to default at ${saved.updatedAt}`);
      sendJson(res, 200, saved);
      return;
    }

    if (urlPath === '/api/foods/auto-add' && method === 'POST') {
      const raw = await readRequestBody(req);
      const body = JSON.parse(raw || '{}');
      const incoming = Array.isArray(body.foods) ? body.foods : [];
      if (incoming.length === 0) {
        sendJson(res, 200, { ok: true, added: 0 });
        return;
      }

      const current = readConfig();
      const existingKeys = new Set(
        current.managedFoods.map((f) => normalizeText(f.name)).filter(Boolean)
      );
      const toAdd = [];
      for (const f of incoming) {
        const key = normalizeText(f?.name);
        if (!key || key.length < 2 || existingKeys.has(key)) continue;
        existingKeys.add(key);
        toAdd.push({
          id: String(f.id || `scan-${Date.now()}-${toAdd.length}`),
          name: String(f.name).trim(),
          aliases: Array.isArray(f.aliases) && f.aliases.length > 0 ? f.aliases : [key],
          category: f.category || 'custom',
          unitLabel: String(f.unitLabel || '1 phần'),
          defaultGrams: Math.max(10, Math.round(Number(f.defaultGrams) || 150)),
          calories: Math.max(1, Math.round(Number(f.calories) || 0)),
          protein: Math.max(0, Math.round((Number(f.protein) || 0) * 10) / 10),
          carbs: Math.max(0, Math.round((Number(f.carbs) || 0) * 10) / 10),
          fat: Math.max(0, Math.round((Number(f.fat) || 0) * 10) / 10),
          oilSensitive: Boolean(f.oilSensitive),
          emoji: String(f.emoji || '🍽️'),
          description: String(f.description || 'Tự động thêm từ AI Scan.'),
        });
      }

      if (toAdd.length > 0) {
        current.managedFoods = [...toAdd, ...current.managedFoods];
        writeConfig(current);
        console.log(`[Auto-Learn] Added ${toAdd.length} scanned food(s) to managedFoods.`);
      }
      sendJson(res, 200, { ok: true, added: toAdd.length, foods: toAdd });
      return;
    }

    if (urlPath === '/api/temp-video' && method === 'POST') {
      cleanupTempVideos();
      fs.mkdirSync(TEMP_VIDEO_DIR, { recursive: true });
      const contentType = String(req.headers['content-type'] || '').toLowerCase();
      let videoBuffer = null;
      let ext = '.mp4';

      if (contentType.includes('application/json')) {
        const rawJson = await readRequestBody(req, 80 * 1024 * 1024);
        const body = JSON.parse(rawJson || '{}');
        if (!body.base64) {
          sendJson(res, 400, { ok: false, error: 'Thiếu dữ liệu video.' });
          return;
        }
        const m = String(body.mimeType || '').toLowerCase();
        if (m.includes('webm')) ext = '.webm';
        else if (m.includes('quicktime') || m.includes('mov')) ext = '.mov';
        const cleanB64 = String(body.base64).replace(/^data:video\/[^;]+;base64,/i, '');
        videoBuffer = Buffer.from(cleanB64, 'base64');
      } else {
        if (contentType.includes('webm')) ext = '.webm';
        else if (contentType.includes('quicktime') || contentType.includes('mov')) ext = '.mov';
        videoBuffer = await readRequestBuffer(req, 60 * 1024 * 1024);
      }

      if (!videoBuffer || videoBuffer.length < 16) {
        sendJson(res, 400, { ok: false, error: 'File video rỗng hoặc không hợp lệ.' });
        return;
      }

      const id = crypto.randomUUID();
      const filename = `${id}${ext}`;
      fs.writeFileSync(path.join(TEMP_VIDEO_DIR, filename), videoBuffer);
      console.log(`[Temp Video] Uploaded ${filename} (${Math.round(videoBuffer.length / 1024)} KB)`);
      sendJson(res, 200, { ok: true, id, url: `/temp-video/${filename}` });
      return;
    }

    if (urlPath.startsWith('/temp-video/') && isGetOrHead) {
      const fname = path.basename(decodeURIComponent(urlPath));
      const fpath = path.join(TEMP_VIDEO_DIR, fname);
      if (!fpath.startsWith(TEMP_VIDEO_DIR) || !fs.existsSync(fpath) || !fs.statSync(fpath).isFile()) {
        sendJson(res, 404, { error: 'Video tạm không tồn tại hoặc đã hết hạn (15 phút).' });
        return;
      }
      const stat = fs.statSync(fpath);
      const totalSize = stat.size;
      const ext = path.extname(fpath).toLowerCase();
      const contentType = MIME_TYPES[ext] || 'video/mp4';
      const range = req.headers.range;

      const baseHeaders = {
        'Content-Type': contentType,
        'Accept-Ranges': 'bytes',
        'Access-Control-Allow-Origin': '*',
        'Cache-Control': 'no-store',
      };

      if (range && method === 'GET') {
        const match = String(range).match(/bytes=(\d*)-(\d*)/);
        const start = match && match[1] ? Number(match[1]) : 0;
        const end = match && match[2] ? Math.min(totalSize - 1, Number(match[2])) : totalSize - 1;
        if (start >= totalSize || end < start || Number.isNaN(start) || Number.isNaN(end)) {
          res.writeHead(416, { 'Content-Range': `bytes */${totalSize}` });
          res.end();
          return;
        }
        res.writeHead(206, {
          ...baseHeaders,
          'Content-Range': `bytes ${start}-${end}/${totalSize}`,
          'Content-Length': String(end - start + 1),
        });
        fs.createReadStream(fpath, { start, end }).pipe(res);
        return;
      }

      res.writeHead(200, {
        ...baseHeaders,
        'Content-Length': String(totalSize),
      });
      if (method === 'HEAD') {
        res.end();
      } else {
        fs.createReadStream(fpath).pipe(res);
      }
      return;
    }

    if ((urlPath === '/pose-analyzer' || urlPath === '/pose-analyzer/') && isGetOrHead) {
      if (!fs.existsSync(POSE_ANALYZER_HTML_PATH)) {
        sendJson(res, 404, { error: 'Thiếu trang pose-analyzer.html.' });
        return;
      }
      const html = fs.readFileSync(POSE_ANALYZER_HTML_PATH, 'utf8');
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Access-Control-Allow-Origin': '*',
        'Cache-Control': 'no-store',
      });
      res.end(method === 'HEAD' ? undefined : html);
      return;
    }

    if (urlPath === '/api/ai/analyze-photo' && method === 'POST') {
      const raw = await readRequestBody(req, 15 * 1024 * 1024);
      const { base64Image, mimeType } = JSON.parse(raw || '{}');
      if (!base64Image) {
        sendJson(res, 400, { ok: false, error: 'Thiếu dữ liệu ảnh.' });
        return;
      }
      const safeMime =
        mimeType === 'image/png' || mimeType === 'image/webp' ? mimeType : 'image/jpeg';
      const photoHash = crypto.createHash('sha256').update(String(base64Image)).digest('hex').slice(0, 24);
      const photoCacheKey = `photo:${photoHash}`;
      const cachedPhoto = getCachedAi(photoCacheKey);
      if (cachedPhoto) {
        sendJson(res, 200, cachedPhoto);
        return;
      }
      const prompt =
        'Phân tích ảnh bữa ăn (Việt/Âu) hoặc bảng dinh dưỡng. Tách từng thành phần, ước lượng gram/calo/macro theo JSON schema.';
      const resAi = await runSharedAi({
        structured: true,
        geminiInput: [
          { type: 'text', text: prompt },
          { type: 'image', data: base64Image, mime_type: safeMime },
        ],
        openrouterMessages: [
          { role: 'system', content: MEAL_SYSTEM_INSTRUCTION },
          {
            role: 'user',
            content: [
              { type: 'text', text: prompt },
              { type: 'image_url', image_url: { url: `data:${safeMime};base64,${base64Image}` } },
            ],
          },
        ],
      });
      if (resAi.ok) {
        try {
          const parsedData = parseModelJson(resAi.text);
          if (parsedData && parsedData.dishTitle && Array.isArray(parsedData.items) && parsedData.items.length > 0) {
            const outPayload = {
              ok: true,
              provider: resAi.provider,
              data: parsedData,
            };
            setCachedAi(photoCacheKey, outPayload);
            sendJson(res, 200, outPayload);
            return;
          }
        } catch (parseErr) {
          console.warn(
            '[Shared AI] JSON parse lỗi trên analyze-photo, chuyển sang Food-101 fallback:',
            parseErr instanceof Error ? parseErr.message : String(parseErr)
          );
        }
      }

      // Priority 3: 0-key Free Shared Vision AI (Food-101 ONNX) for ALL users online
      try {
        const data = await analyzeFoodPhotoFree(base64Image, safeMime);
        sendJson(res, 200, {
          ok: true,
          provider: 'CaloViệt Free Vision AI (Food-101)',
          data,
        });
        return;
      } catch (freeErr) {
        console.warn(
          '[Free Vision AI] Fallback error:',
          freeErr instanceof Error ? freeErr.message : String(freeErr)
        );
        sendJson(res, 200, {
          ok: false,
          code: 'FREE_VISION_ERROR',
          error:
            freeErr instanceof Error
              ? freeErr.message
              : 'Không thể nhận diện ảnh lúc này. Vui lòng thử lại.',
        });
        return;
      }
    }

    if (urlPath === '/api/ai/analyze-text' && method === 'POST') {
      const raw = await readRequestBody(req);
      const { text } = JSON.parse(raw || '{}');
      if (!text || !String(text).trim()) {
        sendJson(res, 400, { ok: false, error: 'Thiếu mô tả bữa ăn.' });
        return;
      }
      const cleanText = String(text).trim();
      const cacheKey = `text:${normalizeText(cleanText)}`;
      const cached = getCachedAi(cacheKey);
      if (cached) {
        sendJson(res, 200, cached);
        return;
      }
      const prompt = `Người dùng mô tả bữa ăn: "${cleanText}". Tách từng thành phần và trả về đúng JSON schema.`;
      const resAi = await runSharedAi({
        structured: true,
        geminiInput: prompt,
        openrouterMessages: [
          { role: 'system', content: MEAL_SYSTEM_INSTRUCTION },
          { role: 'user', content: prompt },
        ],
      });
      if (!resAi.ok) {
        sendJson(res, 200, resAi);
        return;
      }
      const parsedTextData = parseModelJson(resAi.text);
      if (!parsedTextData || !Array.isArray(parsedTextData.items) || parsedTextData.items.length === 0) {
        sendJson(res, 200, { ok: false, code: 'INVALID_JSON' });
        return;
      }
      if (!parsedTextData.dishTitle) {
        parsedTextData.dishTitle = parsedTextData.items[0]?.name || cleanText.slice(0, 40);
      }
      const outPayload = {
        ok: true,
        provider: resAi.provider,
        data: parsedTextData,
      };
      setCachedAi(cacheKey, outPayload);
      sendJson(res, 200, outPayload);
      return;
    }

    if (urlPath === '/api/ai/analyze-audio' && method === 'POST') {
      const raw = await readRequestBody(req, 15 * 1024 * 1024);
      const { base64Audio, mimeType } = JSON.parse(raw || '{}');
      if (!base64Audio) {
        sendJson(res, 400, { ok: false, error: 'Thiếu dữ liệu âm thanh.' });
        return;
      }
      const safeMime =
        mimeType === 'audio/wav' || mimeType === 'audio/mpeg' ? mimeType : 'audio/mp4';
      const resAi = await runSharedAi({
        structured: true,
        geminiInput: [
          {
            type: 'text',
            text: 'Nghe đoạn ghi âm tiếng Việt, ghi lại vào transcript và tách thành phần dinh dưỡng đúng JSON schema.',
          },
          { type: 'audio', data: base64Audio, mime_type: safeMime },
        ],
        openrouterMessages: null,
      });
      if (!resAi.ok) {
        sendJson(res, 200, resAi);
        return;
      }
      sendJson(res, 200, {
        ok: true,
        provider: resAi.provider,
        data: parseModelJson(resAi.text),
      });
      return;
    }

    if (urlPath === '/api/ai/coach' && method === 'POST') {
      const raw = await readRequestBody(req);
      const { summary } = JSON.parse(raw || '{}');
      if (!summary) {
        sendJson(res, 400, { ok: false, error: 'Thiếu tóm tắt dữ liệu tuần.' });
        return;
      }
      const coachCacheKey = `coach:${crypto.createHash('sha256').update(String(summary)).digest('hex').slice(0, 20)}`;
      const cachedCoach = getCachedAi(coachCacheKey);
      if (cachedCoach) {
        sendJson(res, 200, cachedCoach);
        return;
      }
      const coachSys =
        'Huấn luyện viên dinh dưỡng Việt Nam tích cực. Trả lời 3 gạch đầu dòng ngắn gọn tiếng Việt tập trung hành động tuần tới.';
      const resAi = await runSharedAi({
        structured: false,
        systemInstruction: coachSys,
        geminiInput: `Dữ liệu tiến độ:\n${String(summary)}`,
        openrouterMessages: [
          { role: 'system', content: coachSys },
          { role: 'user', content: `Dữ liệu tiến độ:\n${String(summary)}` },
        ],
      });
      if (!resAi.ok) {
        sendJson(res, 200, resAi);
        return;
      }
      const coachPayload = { ok: true, provider: resAi.provider, reply: resAi.text };
      setCachedAi(coachCacheKey, coachPayload);
      sendJson(res, 200, coachPayload);
      return;
    }

    if (urlPath === '/api/test-gemini' && method === 'POST') {
      if (!requireAdminAuth(req, res)) return;
      const raw = await readRequestBody(req);
      const body = JSON.parse(raw || '{}');
      const current = readConfig();
      const apiKey = String(
        body.apiKey || process.env.GEMINI_API_KEY || current.ai?.geminiApiKey || ''
      ).trim();
      const model =
        body.model === 'gemini-3.5-flash-lite'
          ? 'gemini-3.5-flash-lite'
          : 'gemini-4-hydrogen';

      if (!apiKey) {
        sendJson(res, 400, { ok: false, error: 'Chưa nhập Gemini API Key.' });
        return;
      }

      const result = await callGemini(
        apiKey,
        model,
        'Chỉ trả lời đúng 1 câu ngắn tiếng Việt xác nhận đã kết nối thành công với CaloViệt CMS.',
        false
      );
      sendJson(res, 200, {
        ok: true,
        model,
        reply: `${result.text} (${result.provider})`,
      });
      return;
    }

    // ===== AUTH & SUBSCRIPTION API =====
    if (urlPath === '/api/auth/register' && method === 'POST') {
      const raw = await readRequestBody(req, 64 * 1024);
      const body = JSON.parse(raw || '{}');
      const result = await registerUser(CONFIG_DIR, body);
      sendJson(res, result.status, result.ok ? { ok: true, token: result.token, user: result.user } : { ok: false, error: result.error });
      return;
    }

    if (urlPath === '/api/auth/login' && method === 'POST') {
      const raw = await readRequestBody(req, 64 * 1024);
      const body = JSON.parse(raw || '{}');
      const result = await loginUser(CONFIG_DIR, body);
      sendJson(res, result.status, result.ok ? { ok: true, token: result.token, user: result.user } : { ok: false, error: result.error });
      return;
    }

    if (urlPath === '/api/auth/me' && method === 'GET') {
      const authHeader = String(req.headers.authorization || '');
      const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      const decoded = verifyAuthToken(bearer);
      if (!decoded) {
        sendJson(res, 401, { ok: false, error: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.' });
        return;
      }
      const user = await getUserById(CONFIG_DIR, decoded.sub);
      if (!user) {
        sendJson(res, 401, { ok: false, error: 'Tài khoản không tồn tại.' });
        return;
      }
      sendJson(res, 200, { ok: true, user });
      return;
    }

    if (urlPath === '/api/auth/profile' && method === 'PUT') {
      const authHeader = String(req.headers.authorization || '');
      const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      const decoded = verifyAuthToken(bearer);
      if (!decoded) {
        sendJson(res, 401, { ok: false, error: 'Vui lòng đăng nhập để cập nhật hồ sơ.' });
        return;
      }
      const raw = await readRequestBody(req, 64 * 1024);
      const body = JSON.parse(raw || '{}');
      const result = await updateUserName(CONFIG_DIR, decoded.sub, body.name);
      sendJson(res, result.status, result.ok ? { ok: true, user: result.user } : { ok: false, error: result.error });
      return;
    }

    if (urlPath === '/api/auth/logout' && method === 'POST') {
      sendJson(res, 200, { ok: true });
      return;
    }

    // ===== ADMIN USERS & SUBSCRIPTIONS API =====
    if (urlPath === '/api/admin/users' && method === 'GET') {
      if (!requireAdminAuth(req, res)) return;
      const { users, stats, storage } = await listUsersForAdmin(CONFIG_DIR);
      sendJson(res, 200, { ok: true, users, stats, storage });
      return;
    }

    const subMatch = urlPath.match(/^\/api\/admin\/users\/([^/]+)\/subscription$/);
    if (subMatch && method === 'PUT') {
      if (!requireAdminAuth(req, res)) return;
      const raw = await readRequestBody(req, 64 * 1024);
      const body = JSON.parse(raw || '{}');
      const result = await setUserSubscription(CONFIG_DIR, decodeURIComponent(subMatch[1]), body);
      sendJson(res, result.status, result.ok ? { ok: true, user: result.user } : { ok: false, error: result.error });
      return;
    }

    const delUserMatch = urlPath.match(/^\/api\/admin\/users\/([^/]+)$/);
    if (delUserMatch && method === 'DELETE') {
      if (!requireAdminAuth(req, res)) return;
      const result = await deleteUserById(CONFIG_DIR, decodeURIComponent(delUserMatch[1]));
      sendJson(res, result.status, result.ok ? { ok: true } : { ok: false, error: result.error });
      return;
    }

    // Visual CMS route
    if ((urlPath === '/admin' || urlPath === '/admin/' || urlPath === '/admin/index.html') && isGetOrHead) {
      if (!requireAdminAuth(req, res)) return;
      const html = fs.readFileSync(INDEX_HTML_PATH, 'utf8');
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
      });
      res.end(method === 'HEAD' ? undefined : html);
      return;
    }

    // Static assets from built Expo web bundle
    if (isGetOrHead && urlPath !== '/' && urlPath !== '/index.html') {
      if (serveStaticAppFile(urlPath, res)) return;
    }

    // Main User App route (fallback to CMS if web bundle hasn't been built yet)
    if (isGetOrHead && (urlPath === '/' || urlPath === '/index.html')) {
      if (serveAppIndexHtml(res)) return;
      if (!requireAdminAuth(req, res)) return;
      const html = fs.readFileSync(INDEX_HTML_PATH, 'utf8');
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
      });
      res.end(method === 'HEAD' ? undefined : html);
      return;
    }

    // SPA fallback for client routes
    if (isGetOrHead && !urlPath.startsWith('/api/')) {
      if (serveAppIndexHtml(res)) return;
    }

    sendJson(res, 404, { error: 'Endpoint không tồn tại.' });
  } catch (err) {
    sendJson(res, 500, { error: err instanceof Error ? err.message : 'Lỗi server nội bộ.' });
  }
});

server.keepAliveTimeout = 65000;
server.headersTimeout = 66000;

server.listen(PORT, '0.0.0.0', () => {
  const cfg = readConfig();
  const hasWeb = fs.existsSync(path.join(APP_DIST_DIR, 'index.html'));
  const lazyVision = process.env.FREE_VISION_LAZY === 'true' || Boolean(process.env.RENDER);
  console.log(`\n🌿 CaloViệt Production Server đang chạy tại:`);
  console.log(`   → User App:  http://localhost:${PORT}/ ${hasWeb ? '(Expo Web Bundle)' : '(chưa build web — chạy npm run build:web)'}`);
  console.log(`   → Admin CMS: http://localhost:${PORT}/admin ${ADMIN_PASSWORD ? '(đã bảo vệ mật khẩu)' : '(chưa đặt ADMIN_PASSWORD)'}`);
  console.log(`   → API:       http://localhost:${PORT}/api/config`);
  console.log(`   → Shared AI: ${cfg.ai?.hasServerKey ? 'Đã bật Cloud Key dùng chung + Free Food-101 fallback' : 'Free Food-101 Vision AI tích hợp (0 cần key)'}`);
  console.log(`   → Pose Web:  http://localhost:${PORT}/pose-analyzer`);
  console.log(`   → File:      ${CONFIG_PATH}\n`);
  if (lazyVision) {
    console.log('   → Free Vision: Lazy mode (tự nạp khi cần để tiết kiệm RAM trên Render Free)\n');
  } else {
    warmupFreeVision().catch(() => {});
  }

  const keepAliveUrl = String(process.env.PUBLIC_KEEPALIVE_URL || '').trim();
  if (keepAliveUrl) {
    console.log(`   → KeepAlive: ${keepAliveUrl} (mỗi 40s)\n`);
    setInterval(() => {
      fetch(keepAliveUrl).catch(() => {});
    }, 40000).unref();
  }
});
