import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const VALID_PLANS = ['free', 'monthly', 'yearly', 'lifetime'];

const TOKEN_TTL_SECONDS = 30 * 24 * 60 * 60; // 30 days

function getAuthSecret() {
  return (
    process.env.AUTH_SECRET ||
    process.env.ADMIN_PASSWORD ||
    'caloviet-default-auth-secret-change-in-prod-2026'
  );
}

function getUsersFilePath(configDir) {
  return path.join(configDir, 'users.json');
}

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, expectedHex] = storedHash.split(':');
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function base64UrlEncode(input) {
  const buf = typeof input === 'string' ? Buffer.from(input, 'utf8') : input;
  return buf.toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function base64UrlDecode(str) {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  return Buffer.from(padded, 'base64').toString('utf8');
}

export function signAuthToken(userId, email) {
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const now = Math.floor(Date.now() / 1000);
  const payload = base64UrlEncode(
    JSON.stringify({
      sub: userId,
      email,
      iat: now,
      exp: now + TOKEN_TTL_SECONDS,
    })
  );
  const sig = base64UrlEncode(
    crypto.createHmac('sha256', getAuthSecret()).update(`${header}.${payload}`).digest()
  );
  return `${header}.${payload}.${sig}`;
}

export function verifyAuthToken(token) {
  try {
    if (!token || typeof token !== 'string') return null;
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [header, payload, sig] = parts;
    const expectedSig = base64UrlEncode(
      crypto.createHmac('sha256', getAuthSecret()).update(`${header}.${payload}`).digest()
    );
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const decoded = JSON.parse(base64UrlDecode(payload));
    const now = Math.floor(Date.now() / 1000);
    if (!decoded?.sub || !decoded?.exp || decoded.exp < now) return null;
    return decoded;
  } catch {
    return null;
  }
}

function readUsersDb(configDir) {
  const filePath = getUsersFilePath(configDir);
  try {
    if (!fs.existsSync(filePath)) return { users: [] };
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    return { users: Array.isArray(parsed?.users) ? parsed.users : [] };
  } catch {
    return { users: [] };
  }
}

function writeUsersDb(configDir, db) {
  fs.mkdirSync(configDir, { recursive: true });
  const filePath = getUsersFilePath(configDir);
  const tmpPath = `${filePath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpPath, filePath);
}

export function evaluateSubscription(sub) {
  const base = sub && typeof sub === 'object' ? sub : {};
  const plan = VALID_PLANS.includes(base.plan) ? base.plan : 'free';
  const startedAt = base.startedAt || null;
  const expiresAt = base.expiresAt || null;
  const source = base.source || 'free';
  const note = base.note || '';

  if (plan === 'free') {
    return { plan: 'free', status: 'active', startedAt: null, expiresAt: null, source: 'free', note };
  }
  if (plan === 'lifetime') {
    return { plan: 'lifetime', status: 'active', startedAt, expiresAt: null, source, note };
  }
  if (base.status === 'cancelled') {
    return { plan, status: 'cancelled', startedAt, expiresAt, source, note };
  }
  if (expiresAt && new Date(expiresAt).getTime() < Date.now()) {
    return { plan, status: 'expired', startedAt, expiresAt, source, note };
  }
  return { plan, status: 'active', startedAt, expiresAt, source, note };
}

export function toPublicUser(rawUser) {
  return {
    id: rawUser.id,
    email: rawUser.email,
    name: rawUser.name,
    createdAt: rawUser.createdAt,
    lastLoginAt: rawUser.lastLoginAt,
    subscription: evaluateSubscription(rawUser.subscription),
  };
}

export function registerUser(configDir, { name, email, password }) {
  const cleanEmail = normalizeEmail(email);
  const cleanName = String(name || '').trim().slice(0, 60);
  const cleanPass = String(password || '');

  if (!cleanName || cleanName.length < 2) {
    return { ok: false, status: 400, error: 'Vui lòng nhập họ tên (ít nhất 2 ký tự).' };
  }
  if (!isValidEmail(cleanEmail)) {
    return { ok: false, status: 400, error: 'Địa chỉ email chưa hợp lệ.' };
  }
  if (cleanPass.length < 6) {
    return { ok: false, status: 400, error: 'Mật khẩu cần ít nhất 6 ký tự.' };
  }

  const db = readUsersDb(configDir);
  if (db.users.some((u) => normalizeEmail(u.email) === cleanEmail)) {
    return { ok: false, status: 409, error: 'Email này đã được đăng ký. Vui lòng đăng nhập.' };
  }

  const now = new Date().toISOString();
  const newUser = {
    id: `usr_${crypto.randomBytes(8).toString('hex')}`,
    email: cleanEmail,
    name: cleanName,
    passwordHash: hashPassword(cleanPass),
    createdAt: now,
    lastLoginAt: now,
    subscription: {
      plan: 'free',
      status: 'active',
      startedAt: null,
      expiresAt: null,
      source: 'free',
      note: '',
    },
  };

  db.users.push(newUser);
  writeUsersDb(configDir, db);

  const token = signAuthToken(newUser.id, newUser.email);
  return { ok: true, status: 201, token, user: toPublicUser(newUser) };
}

export function loginUser(configDir, { email, password }) {
  const cleanEmail = normalizeEmail(email);
  const cleanPass = String(password || '');

  if (!isValidEmail(cleanEmail) || !cleanPass) {
    return { ok: false, status: 400, error: 'Vui lòng nhập đầy đủ email và mật khẩu.' };
  }

  const db = readUsersDb(configDir);
  const found = db.users.find((u) => normalizeEmail(u.email) === cleanEmail);
  if (!found || !verifyPassword(cleanPass, found.passwordHash)) {
    return { ok: false, status: 401, error: 'Email hoặc mật khẩu chưa chính xác.' };
  }

  found.lastLoginAt = new Date().toISOString();
  writeUsersDb(configDir, db);

  const token = signAuthToken(found.id, found.email);
  return { ok: true, status: 200, token, user: toPublicUser(found) };
}

export function getUserById(configDir, userId) {
  const db = readUsersDb(configDir);
  const found = db.users.find((u) => u.id === userId);
  return found ? toPublicUser(found) : null;
}

export function updateUserName(configDir, userId, name) {
  const cleanName = String(name || '').trim().slice(0, 60);
  if (!cleanName || cleanName.length < 2) {
    return { ok: false, status: 400, error: 'Tên hiển thị cần ít nhất 2 ký tự.' };
  }
  const db = readUsersDb(configDir);
  const found = db.users.find((u) => u.id === userId);
  if (!found) return { ok: false, status: 404, error: 'Không tìm thấy tài khoản.' };
  found.name = cleanName;
  writeUsersDb(configDir, db);
  return { ok: true, status: 200, user: toPublicUser(found) };
}

export function listUsersForAdmin(configDir) {
  const db = readUsersDb(configDir);
  const users = db.users
    .map(toPublicUser)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const stats = {
    total: users.length,
    proActive: users.filter((u) => u.subscription.plan !== 'free' && u.subscription.status === 'active').length,
    monthly: users.filter((u) => u.subscription.plan === 'monthly' && u.subscription.status === 'active').length,
    yearly: users.filter((u) => u.subscription.plan === 'yearly' && u.subscription.status === 'active').length,
    lifetime: users.filter((u) => u.subscription.plan === 'lifetime' && u.subscription.status === 'active').length,
  };
  return { users, stats };
}

export function setUserSubscription(configDir, userId, { plan, days, note }) {
  const cleanPlan = String(plan || '').trim().toLowerCase();
  if (!VALID_PLANS.includes(cleanPlan)) {
    return { ok: false, status: 400, error: 'Gói không hợp lệ (free, monthly, yearly, lifetime).' };
  }
  const db = readUsersDb(configDir);
  const found = db.users.find((u) => u.id === userId);
  if (!found) return { ok: false, status: 404, error: 'Không tìm thấy tài khoản.' };

  const now = new Date();
  let expiresAt = null;
  if (cleanPlan === 'monthly') {
    const d = Number(days) > 0 ? Number(days) : 30;
    expiresAt = new Date(now.getTime() + d * 24 * 60 * 60 * 1000).toISOString();
  } else if (cleanPlan === 'yearly') {
    const d = Number(days) > 0 ? Number(days) : 365;
    expiresAt = new Date(now.getTime() + d * 24 * 60 * 60 * 1000).toISOString();
  }

  found.subscription = {
    plan: cleanPlan,
    status: 'active',
    startedAt: cleanPlan === 'free' ? null : now.toISOString(),
    expiresAt,
    source: cleanPlan === 'free' ? 'free' : 'admin',
    note: String(note || '').trim().slice(0, 140),
  };
  writeUsersDb(configDir, db);
  return { ok: true, status: 200, user: toPublicUser(found) };
}

export function deleteUserById(configDir, userId) {
  const db = readUsersDb(configDir);
  const before = db.users.length;
  db.users = db.users.filter((u) => u.id !== userId);
  if (db.users.length === before) {
    return { ok: false, status: 404, error: 'Không tìm thấy tài khoản.' };
  }
  writeUsersDb(configDir, db);
  return { ok: true, status: 200 };
}
