import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type OrderStatus = 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';
type PaymentMethod = 'cod' | 'bkash' | 'card';
type UserRole = 'super_admin' | 'manager' | 'editor' | 'customer';
type PermissionKey =
  | 'dashboard'
  | 'products'
  | 'categories'
  | 'orders'
  | 'reviews'
  | 'settings'
  | 'users'
  | 'access';

interface ProductLocale {
  name: string;
  catLabel: string;
  short: string;
  details: string;
  material: string;
}

interface Product {
  id: string;
  category: string;
  price: number;
  image: string;
  inStock: boolean;
  active: boolean;
  featured: boolean;
  en: ProductLocale;
  bn: ProductLocale;
  createdAt: string;
  updatedAt: string;
}

interface CategoryRecord {
  id: string;
  image: string;
  en: { name: string; chipLabel: string };
  bn: { name: string; chipLabel: string };
  order: number;
}

interface StoreSettings {
  brandName: string;
  brandNameBn: string;
  announcementEnabled: boolean;
  announcementEn: string;
  announcementBn: string;
  heroImage: string;
  heroEyebrowEn: string;
  heroEyebrowBn: string;
  heroTitleEn: string;
  heroTitleBn: string;
  heroSubtitleEn: string;
  heroSubtitleBn: string;
  heroCtaEn: string;
  heroCtaBn: string;
  heroSecondaryEn: string;
  heroSecondaryBn: string;
  deliveryCharge: number;
  showroomHoursEn: string;
  showroomHoursBn: string;
  contactEmail: string;
  contactPhone: string;
  footerDescEn: string;
  footerDescBn: string;
}

interface OrderItem {
  id: string;
  nameEn: string;
  nameBn: string;
  price: number;
  qty: number;
}

interface OrderRecord {
  orderNumber: string;
  userId: string | null;
  customerName: string;
  phone: string;
  address: string;
  paymentMethod: PaymentMethod;
  status: OrderStatus;
  items: OrderItem[];
  subtotal: number;
  delivery: number;
  total: number;
  createdAt: string;
  updatedAt: string;
}

interface ReviewRecord {
  id: string;
  productId: string;
  authorName: string;
  rating: number;
  comment: string;
  approved: boolean;
  createdAt: string;
}

interface StoredUser {
  id: string;
  name: string;
  email: string;
  passwordSalt: string;
  passwordHash: string;
  passwordChangedAt?: number;
  role: UserRole;
  active: boolean;
  createdAt: string;
  lastLoginAt: string | null;
}

interface StoreDB {
  settings: StoreSettings;
  categories: CategoryRecord[];
  products: Product[];
  orders: OrderRecord[];
  reviews: ReviewRecord[];
  users: StoredUser[];
  rolePermissions: Record<UserRole, PermissionKey[]>;
}

const VALID_ROLES: UserRole[] = ['super_admin', 'manager', 'editor', 'customer'];
const VALID_PERMISSIONS: PermissionKey[] = [
  'dashboard',
  'products',
  'categories',
  'orders',
  'reviews',
  'settings',
  'users',
  'access',
];
const VALID_ORDER_STATUSES: OrderStatus[] = [
  'pending',
  'confirmed',
  'shipped',
  'delivered',
  'cancelled',
];
const VALID_PAYMENT_METHODS: PaymentMethod[] = ['cod', 'bkash', 'card'];

const DATA_DIR = path.resolve(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'store.json');

// Signing secret stays server-side only; falls back to random in-memory bytes when unset
const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

const SESSION_TTL_MS = 1000 * 60 * 60 * 24; // 24h
const RESET_CODE_TTL_MS = 1000 * 60 * 15; // 15 min
const LOGIN_OTP_TTL_MS = 1000 * 60 * 5; // 5 min
const CAPTCHA_TTL_MS = 1000 * 60 * 5; // 5 min
const revokedTokenIds = new Map<string, number>();

// Hashed 6-digit password reset codes (email -> record)
interface ResetCodeEntry {
  userId: string;
  codeHash: string;
  expiresAt: number;
  attempts: number;
}
const resetCodes = new Map<string, ResetCodeEntry>();

// Hashed 6-digit one-time login codes (email -> record)
const loginOtps = new Map<string, ResetCodeEntry>();

// Single-use SVG CAPTCHA challenges (captchaId -> record)
interface CaptchaEntry {
  answerHash: string;
  expiresAt: number;
}
const captchaChallenges = new Map<string, CaptchaEntry>();
const CAPTCHA_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function hashResetCode(email: string, code: string): string {
  return crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(`reset:${email.toLowerCase()}:${code}`)
    .digest('hex');
}

function hashLoginOtp(email: string, code: string): string {
  return crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(`otp:${email.toLowerCase()}:${code}`)
    .digest('hex');
}

function hashCaptchaAnswer(captchaId: string, answer: string): string {
  return crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(`captcha:${captchaId}:${answer.trim().toUpperCase()}`)
    .digest('hex');
}

function createCaptchaChallenge(): { captchaId: string; imageDataUrl: string; expiresInSeconds: number } {
  // Evict expired or excess entries to bound memory
  const now = Date.now();
  if (captchaChallenges.size > 500) {
    for (const [id, entry] of captchaChallenges.entries()) {
      if (now > entry.expiresAt) captchaChallenges.delete(id);
    }
    if (captchaChallenges.size > 500) {
      const firstKey = captchaChallenges.keys().next().value;
      if (firstKey) captchaChallenges.delete(firstKey);
    }
  }

  let code = '';
  for (let i = 0; i < 5; i += 1) {
    code += CAPTCHA_CHARS[crypto.randomInt(0, CAPTCHA_CHARS.length)];
  }
  const captchaId = crypto.randomBytes(12).toString('hex');
  captchaChallenges.set(captchaId, {
    answerHash: hashCaptchaAnswer(captchaId, code),
    expiresAt: now + CAPTCHA_TTL_MS,
  });

  // Build distorted SVG entirely from fixed charset + CSPRNG numbers (no user input)
  const palette = ['#5E1E24', '#763338', '#4A2B2E', '#6B3E2E', '#51292C'];
  const lines: string[] = [];
  for (let i = 0; i < 5; i += 1) {
    const x1 = crypto.randomInt(0, 180);
    const y1 = crypto.randomInt(0, 56);
    const x2 = crypto.randomInt(0, 180);
    const y2 = crypto.randomInt(0, 56);
    const opacity = (crypto.randomInt(18, 35) / 100).toFixed(2);
    lines.push(
      `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#8B5A5E" stroke-width="1.2" opacity="${opacity}" />`
    );
  }
  for (let i = 0; i < 24; i += 1) {
    const cx = crypto.randomInt(4, 176);
    const cy = crypto.randomInt(4, 52);
    const r = (crypto.randomInt(8, 18) / 10).toFixed(1);
    const opacity = (crypto.randomInt(15, 32) / 100).toFixed(2);
    lines.push(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="#5E1E24" opacity="${opacity}" />`);
  }
  const glyphs = code
    .split('')
    .map((ch, idx) => {
      const x = 22 + idx * 30 + crypto.randomInt(-3, 4);
      const y = 36 + crypto.randomInt(-5, 6);
      const rotate = crypto.randomInt(-20, 21);
      const fill = palette[crypto.randomInt(0, palette.length)];
      const fontSize = crypto.randomInt(24, 30);
      return `<text x="${x}" y="${y}" font-family="monospace" font-size="${fontSize}" font-weight="700" fill="${fill}" transform="rotate(${rotate} ${x} ${y})">${ch}</text>`;
    })
    .join('');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="56" viewBox="0 0 180 56"><rect width="180" height="56" rx="8" fill="#F8ECEA"/>${lines.join('')}${glyphs}</svg>`;
  const imageDataUrl = `data:image/svg+xml;base64,${Buffer.from(svg, 'utf-8').toString('base64')}`;

  return { captchaId, imageDataUrl, expiresInSeconds: Math.floor(CAPTCHA_TTL_MS / 1000) };
}

function consumeAndVerifyCaptcha(captchaId: unknown, captchaAnswer: unknown): boolean {
  const id = isSafeString(captchaId, 64);
  const answer = isSafeString(captchaAnswer, 16);
  if (!id || !answer) return false;
  const entry = captchaChallenges.get(id);
  // Single-use: remove immediately whether correct or incorrect to block replay attacks
  captchaChallenges.delete(id);
  if (!entry || Date.now() > entry.expiresAt) return false;
  const candidate = Buffer.from(hashCaptchaAnswer(id, answer), 'hex');
  const expected = Buffer.from(entry.answerHash, 'hex');
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

// Basic sliding-window rate limiter per IP
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(key: string, max = 15, windowMs = 60_000): boolean {
  const now = Date.now();
  const entry = rateBuckets.get(key);
  if (!entry || now > entry.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= max) return false;
  entry.count += 1;
  return true;
}

function defaultSeedData(): StoreDB {
  const now = new Date().toISOString();
  return {
    settings: {
      brandName: 'AALOY',
      brandNameBn: 'আলোয়',
      announcementEnabled: false,
      announcementEn: 'Complimentary gift wrapping on orders over ৳ 3,000 across Dhaka.',
      announcementBn: 'ঢাকায় ৳ ৩,০০০ এর বেশি অর্ডারে বিনামূল্যে গিফট র‍্যাপিং সুবিধা।',
      heroImage: '/src/assets/images/hero_vases_clean.jpg',
      heroEyebrowEn: 'Home & Living Collection',
      heroEyebrowBn: 'হোম ও লাইফস্টাইল কালেকশন',
      heroTitleEn: 'Objects That Create Atmosphere',
      heroTitleBn: 'ঘরের আবহে নান্দনিকতার ছোঁয়া',
      heroSubtitleEn:
        'Curated stoneware ceramics, botanical soy candles, and tactile linen pieces crafted for calm everyday spaces.',
      heroSubtitleBn:
        'হাতে তৈরি সিরামিক, প্রাকৃতিক সুগন্ধি মোমবাতি এবং খাঁটি লিনেনের আধুনিক হোম ডেকোর কালেকশন।',
      heroCtaEn: 'Explore Collection',
      heroCtaBn: 'কালেকশন দেখুন',
      heroSecondaryEn: 'Browse Categories',
      heroSecondaryBn: 'ক্যাটাগরি ব্রাউজ করুন',
      deliveryCharge: 80,
      showroomHoursEn: 'Dhaka Showroom: Sat – Thu, 10 AM – 8 PM',
      showroomHoursBn: 'ঢাকা শোরুম: শনি – বৃহস্পতি, সকাল ১০টা – রাত ৮টা',
      contactEmail: 'hello@aaloy.store',
      contactPhone: '+880 1711-000412',
      footerDescEn:
        'Modern homeware and artisanal living objects designed in Dhaka for warm, unhurried spaces.',
      footerDescBn: 'ঢাকায় ডিজাইনকৃত আধুনিক হোমওয়্যার ও নান্দনিক জীবনযাপনের পণ্যসম্ভার।',
    },
    categories: [
      {
        id: 'ceramics',
        image: '/src/assets/images/prod_vase_sculpted_1798688182610.jpg',
        en: { name: 'Vases & Ceramics', chipLabel: 'Ceramics' },
        bn: { name: 'ফুলদানি ও সিরামিক', chipLabel: 'সিরামিক' },
        order: 1,
      },
      {
        id: 'candles',
        image: '/src/assets/images/prod_candle_amber_1798688182889.jpg',
        en: { name: 'Candles & Scents', chipLabel: 'Candles & Scents' },
        bn: { name: 'সুগন্ধি মোমবাতি', chipLabel: 'মোমবাতি ও সুগন্ধি' },
        order: 2,
      },
      {
        id: 'coffee',
        image: '/src/assets/images/prod_coffee_set_1798688182932.jpg',
        en: { name: 'Coffee & Tea Ware', chipLabel: 'Coffee & Tea' },
        bn: { name: 'কফি ও চা সেট', chipLabel: 'কফি ও চা' },
        order: 3,
      },
      {
        id: 'textiles',
        image: '/src/assets/images/prod_linen_throw_1798688183484.jpg',
        en: { name: 'Soft Textiles', chipLabel: 'Soft Textiles' },
        bn: { name: 'হোম টেক্সটাইল', chipLabel: 'টেক্সটাইল' },
        order: 4,
      },
    ],
    products: [
      {
        id: 'p1',
        category: 'ceramics',
        price: 1850,
        image: '/src/assets/images/prod_vase_sculpted_1798688182610.jpg',
        inStock: true,
        active: true,
        featured: true,
        en: {
          name: 'Sculpted Matte Vase',
          catLabel: 'Vases & Ceramics',
          short: 'Hand-thrown cream stoneware vessel for dried or fresh stems.',
          details:
            'Crafted from high-fired stoneware clay with a velvety matte mineral glaze. Watertight interior, 24 cm tall.',
          material: 'Matte Stoneware Clay · 24 cm × 12 cm',
        },
        bn: {
          name: 'স্কাল্পটেড ম্যাট ফুলদানি',
          catLabel: 'ফুলদানি ও সিরামিক',
          short: 'তাজা বা শুকনো ফুলের জন্য হাতে তৈরি ক্রিম স্টোনওয়্যার ফুলদানি।',
          details:
            'উচ্চ তাপমাত্রায় পোড়ানো স্টোনওয়্যার ক্লে এবং মসৃণ ম্যাট গ্লেজ দিয়ে তৈরি। ভেতরে জলরোধী আবরণ, উচ্চতা ২৪ সেমি।',
          material: 'ম্যাট স্টোনওয়্যার ক্লে · ২৪ × ১২ সেমি',
        },
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'p2',
        category: 'candles',
        price: 1250,
        image: '/src/assets/images/prod_candle_amber_1798688182889.jpg',
        inStock: true,
        active: true,
        featured: true,
        en: {
          name: 'Amber Cedarwood Candle',
          catLabel: 'Candles & Scents',
          short: 'Hand-poured soy wax with warm cedarwood and cardamom notes.',
          details:
            '100% natural soy wax in a reusable apothecary amber glass jar. 45-hour clean burn time with cotton wick.',
          material: 'Natural Soy Wax · 220g · 45h Burn',
        },
        bn: {
          name: 'অ্যাম্বার সিডারউড ক্যান্ডেল',
          catLabel: 'সুগন্ধি মোমবাতি',
          short: 'সিডারউড ও এলাচের উষ্ণ সুবাসযুক্ত হাতে তৈরি সয়া মোমবাতি।',
          details:
            '১০০% প্রাকৃতিক সয়া ওয়াক্স এবং পুনর্ব্যবহারযোগ্য অ্যাম্বার গ্লাস জার। কটন উইকসহ ৪৫ ঘণ্টা জ্বলে।',
          material: 'প্রাকৃতিক সয়া ওয়াক্স · ২২০ গ্রাম',
        },
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'p3',
        category: 'candles',
        price: 1490,
        image: '/src/assets/images/prod_diffuser_reed_1798688183097.jpg',
        inStock: true,
        active: true,
        featured: true,
        en: {
          name: 'Ceramic Reed Diffuser',
          catLabel: 'Candles & Scents',
          short: 'Spherical matte diffuser with white tea and bergamot oil.',
          details:
            'Includes a matte ceramic vessel, 150 ml botanical fragrance oil, and 6 natural rattan reeds for lasting freshness.',
          material: 'Ceramic Vessel · 150 ml Oil + 6 Reeds',
        },
        bn: {
          name: 'সিরামিক রিড ডিফিউজার',
          catLabel: 'সুগন্ধি মোমবাতি',
          short: 'হোয়াইট টি ও বার্গামট সুবাসের গোলাকার ম্যাট ডিফিউজার।',
          details:
            'ম্যাট সিরামিক পাত্রের সাথে থাকছে ১৫০ মিলি প্রাকৃতিক সুগন্ধি তেল এবং ৬টি র্যাটান কাঠি।',
          material: 'সিরামিক পাত্র · ১৫০ মিলি তেল',
        },
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'p4',
        category: 'coffee',
        price: 2450,
        image: '/src/assets/images/prod_coffee_set_1798688182932.jpg',
        inStock: true,
        active: true,
        featured: true,
        en: {
          name: 'Charcoal Pour-Over Set',
          catLabel: 'Coffee & Tea Ware',
          short: 'Matte charcoal ceramic dripper and mug for slow morning brews.',
          details:
            'Two-piece artisanal coffee server and matching cup designed to retain heat and highlight single-origin roasts.',
          material: 'Glazed Ceramic · 450 ml Server + Mug',
        },
        bn: {
          name: 'চারকোল পোর-ওভার কফি সেট',
          catLabel: 'কফি ও চা সেট',
          short: 'সকালের কফির জন্য ম্যাট চারকোল সিরামিক ড্রিপার ও মগ।',
          details:
            'হাতে তৈরি সিরামিক কফি সার্ভার এবং ম্যাচিং মগ, যা দীর্ঘক্ষণ কফির উষ্ণতা ধরে রাখে।',
          material: 'গ্লেজড সিরামিক · ৪৫০ মিলি সার্ভার',
        },
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'p5',
        category: 'textiles',
        price: 2800,
        image: '/src/assets/images/prod_linen_throw_1798688183484.jpg',
        inStock: true,
        active: true,
        featured: true,
        en: {
          name: 'Oatmeal Linen Throw',
          catLabel: 'Soft Textiles',
          short: 'Breathable stone-washed pure linen throw with soft fringe.',
          details:
            'Loomed from 100% European flax linen and pre-washed for a relaxed drape across sofas or beds.',
          material: '100% Stone-Washed Linen · 140 × 200 cm',
        },
        bn: {
          name: 'ওটমিল লিনেন থ্রো কম্বল',
          catLabel: 'হোম টেক্সটাইল',
          short: 'নরম ও আরামদায়ক স্টোন-ওয়াশড খাঁটি লিনেন থ্রো।',
          details:
            '১০০% প্রাকৃতিক ফ্ল্যাক্স লিনেন থেকে বোনা, যা সোফা বা বিছানায় নান্দনিকতা যোগ করে।',
          material: '১০০% লিনেন · ১৪০ × ২০০ সেমি',
        },
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'p6',
        category: 'ceramics',
        price: 1950,
        image: '/src/assets/images/prod_burgundy_bowl.jpg',
        inStock: true,
        active: true,
        featured: true,
        en: {
          name: 'Burgundy Pedestal Bowl',
          catLabel: 'Vases & Ceramics',
          short: 'Deep burgundy glazed centerpiece bowl for dining tables.',
          details:
            'Elevated foot profile with a rich oxblood glaze. Food-safe and ideal for seasonal fruit or sculptural display.',
          material: 'Oxblood Glazed Ceramic · 26 cm Diameter',
        },
        bn: {
          name: 'বারগান্ডি পেডেস্টাল বোল',
          catLabel: 'ফুলদানি ও সিরামিক',
          short: 'ডাইনিং টেবিলের জন্য গাঢ় বারগান্ডি গ্লেজড সেন্টারপিস বাটি।',
          details:
            'ফুড-সেফ গভীর বারগান্ডি গ্লেজ। ফল রাখা বা টেবিল সাজানোর জন্য চমৎকার।',
          material: 'গ্লেজড সিরামিক · ২৬ সেমি ব্যাস',
        },
        createdAt: now,
        updatedAt: now,
      },
    ],
    orders: [],
    reviews: [],
    users: [],
    rolePermissions: {
      super_admin: [
        'dashboard',
        'products',
        'categories',
        'orders',
        'reviews',
        'settings',
        'users',
        'access',
      ],
      manager: ['dashboard', 'products', 'categories', 'orders', 'reviews'],
      editor: ['dashboard', 'products', 'categories', 'reviews', 'settings'],
      customer: [],
    },
  };
}

function ensureStoreFile(): StoreDB {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DATA_FILE)) {
    const initial = defaultSeedData();
    saveStore(initial);
    return initial;
  }
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as StoreDB;
    if (!parsed || !parsed.settings || !Array.isArray(parsed.products)) {
      throw new Error('Malformed store file');
    }
    // Backfill new fields gracefully for existing store.json files
    if (!Array.isArray(parsed.reviews)) {
      parsed.reviews = [];
    }
    if (parsed.rolePermissions) {
      if (!parsed.rolePermissions.super_admin.includes('reviews')) {
        parsed.rolePermissions.super_admin.push('reviews');
      }
      if (
        Array.isArray(parsed.rolePermissions.manager) &&
        !parsed.rolePermissions.manager.includes('reviews')
      ) {
        parsed.rolePermissions.manager.push('reviews');
      }
      if (
        Array.isArray(parsed.rolePermissions.editor) &&
        !parsed.rolePermissions.editor.includes('reviews')
      ) {
        parsed.rolePermissions.editor.push('reviews');
      }
    }
    return parsed;
  } catch {
    const initial = defaultSeedData();
    saveStore(initial);
    return initial;
  }
}

function saveStore(db: StoreDB) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = `${DATA_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf-8');
  fs.renameSync(tmpFile, DATA_FILE);
}

let db: StoreDB = ensureStoreFile();

// Password hashing helpers (scrypt + per-user random salt)
function hashPassword(password: string, saltHex?: string): { salt: string; hash: string } {
  const salt = saltHex ?? crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash: derived };
}

function verifyPassword(password: string, salt: string, storedHash: string): boolean {
  const candidate = crypto.scryptSync(password, salt, 64);
  const stored = Buffer.from(storedHash, 'hex');
  if (candidate.length !== stored.length) return false;
  return crypto.timingSafeEqual(candidate, stored);
}

// HMAC-SHA256 stateless signed tokens with revocation + passwordChangedAt check
function signSessionToken(userId: string): string {
  const payload = {
    sub: userId,
    jti: crypto.randomBytes(16).toString('hex'),
    iat: Date.now(),
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySessionToken(
  token: string
): { sub: string; jti: string; iat?: number; exp: number } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf-8');
  const expBuf = Buffer.from(expectedSig, 'utf-8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as {
      sub: string;
      jti: string;
      iat?: number;
      exp: number;
    };
    if (!payload.sub || !payload.jti || typeof payload.exp !== 'number') return null;
    if (Date.now() > payload.exp) return null;
    if (revokedTokenIds.has(payload.jti)) return null;
    return payload;
  } catch {
    return null;
  }
}

function sanitizeUser(u: StoredUser) {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    active: u.active,
    createdAt: u.createdAt,
    lastLoginAt: u.lastLoginAt,
  };
}

function getEffectivePermissions(role: UserRole): PermissionKey[] {
  if (role === 'super_admin') return [...VALID_PERMISSIONS];
  return db.rolePermissions[role] ?? [];
}

function isSafeString(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 160;
}

function isSafeUrl(val: unknown): string {
  if (typeof val !== 'string') return '';
  const trimmed = val.trim();
  if (!trimmed || trimmed.length > 1000) return '';
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
  try {
    const u = new URL(trimmed);
    if (u.protocol === 'https:' || u.protocol === 'http:') return trimmed;
  } catch {
    return '';
  }
  return '';
}

function slugifyId(input: string): string {
  const cleaned = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return cleaned || `item-${Date.now()}`;
}

interface AuthedRequest extends Request {
  authUser?: StoredUser;
  authTokenJti?: string;
  authTokenExp?: number;
}

function extractBearer(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice(7).trim() || null;
}

function isTokenFreshForUser(
  payload: { iat?: number },
  user: StoredUser
): boolean {
  if (user.passwordChangedAt && (payload.iat ?? 0) < user.passwordChangedAt) {
    return false;
  }
  return true;
}

function attachOptionalUser(req: AuthedRequest, _res: Response, next: NextFunction) {
  const token = extractBearer(req);
  if (token) {
    const payload = verifySessionToken(token);
    if (payload) {
      const user = db.users.find((u) => u.id === payload.sub && u.active);
      if (user && isTokenFreshForUser(payload, user)) {
        req.authUser = user;
        req.authTokenJti = payload.jti;
        req.authTokenExp = payload.exp;
      }
    }
  }
  next();
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const token = extractBearer(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const payload = verifySessionToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }
  const user = db.users.find((u) => u.id === payload.sub);
  if (!user || !user.active) {
    res.status(403).json({ error: 'Account is disabled or not found.' });
    return;
  }
  if (!isTokenFreshForUser(payload, user)) {
    res.status(401).json({ error: 'Password was changed. Please sign in again.' });
    return;
  }
  req.authUser = user;
  req.authTokenJti = payload.jti;
  req.authTokenExp = payload.exp;
  next();
}

function requirePermission(perm: PermissionKey) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    requireAuth(req, res, () => {
      const user = req.authUser!;
      const perms = getEffectivePermissions(user.role);
      if (!perms.includes(perm)) {
        res.status(403).json({ error: 'You do not have permission to access this resource.' });
        return;
      }
      next();
    });
  };
}

function requireSuperAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  requireAuth(req, res, () => {
    if (req.authUser!.role !== 'super_admin') {
      res.status(403).json({ error: 'Super Admin access is required.' });
      return;
    }
    next();
  });
}

function hasAnyAdmin(): boolean {
  return db.users.some((u) => u.role === 'super_admin');
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '512kb' }));

  // Clean up expired revoked tokens, CAPTCHAs, reset codes, OTPs, and rate buckets periodically
  setInterval(() => {
    const now = Date.now();
    for (const [jti, exp] of revokedTokenIds.entries()) {
      if (now > exp) revokedTokenIds.delete(jti);
    }
    for (const [id, entry] of captchaChallenges.entries()) {
      if (now > entry.expiresAt) captchaChallenges.delete(id);
    }
    for (const [email, entry] of resetCodes.entries()) {
      if (now > entry.expiresAt) resetCodes.delete(email);
    }
    for (const [email, entry] of loginOtps.entries()) {
      if (now > entry.expiresAt) loginOtps.delete(email);
    }
    for (const [key, bucket] of rateBuckets.entries()) {
      if (now > bucket.resetAt) rateBuckets.delete(key);
    }
  }, 5 * 60_000).unref();

function computeReviewStats(): Record<string, { average: number; count: number }> {
  const totals: Record<string, { sum: number; count: number }> = {};
  for (const r of db.reviews) {
    if (!r.approved) continue;
    if (!totals[r.productId]) totals[r.productId] = { sum: 0, count: 0 };
    totals[r.productId].sum += r.rating;
    totals[r.productId].count += 1;
  }
  const stats: Record<string, { average: number; count: number }> = {};
  for (const [productId, { sum, count }] of Object.entries(totals)) {
    stats[productId] = {
      average: Math.round((sum / count) * 10) / 10,
      count,
    };
  }
  return stats;
}

  // --- Public Storefront API ---
  app.get('/api/store', (_req, res) => {
    const sortedCats = [...db.categories].sort((a, b) => a.order - b.order);
    const activeProducts = db.products.filter((p) => p.active);
    res.json({
      settings: db.settings,
      categories: sortedCats,
      products: activeProducts,
      reviewStats: computeReviewStats(),
    });
  });

  // --- Public Product Reviews API ---
  app.get('/api/products/:id/reviews', (req, res) => {
    const productId = isSafeString(req.params.id, 60);
    const approved = db.reviews
      .filter((r) => r.productId === productId && r.approved)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const count = approved.length;
    const average =
      count > 0
        ? Math.round((approved.reduce((sum, r) => sum + r.rating, 0) / count) * 10) / 10
        : 0;
    res.json({ reviews: approved, stats: { average, count } });
  });

  app.post('/api/products/:id/reviews', (req, res) => {
    const ip = req.ip || 'unknown';
    if (!checkRateLimit(`review:${ip}`, 10, 60_000)) {
      res.status(429).json({ error: 'Too many reviews submitted. Please wait a minute.' });
      return;
    }

    const productId = isSafeString(req.params.id, 60);
    const product = db.products.find((p) => p.id === productId && p.active);
    if (!product) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    const authorName = isSafeString(req.body?.authorName, 80);
    const comment = isSafeString(req.body?.comment, 800);
    const rating = Math.round(Number(req.body?.rating));

    if (!authorName || authorName.length < 2) {
      res.status(400).json({ error: 'Please enter your name (at least 2 characters).' });
      return;
    }
    if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
      res.status(400).json({ error: 'Please select a star rating between 1 and 5.' });
      return;
    }
    if (!comment || comment.length < 4) {
      res.status(400).json({ error: 'Please write a short review comment.' });
      return;
    }

    const review: ReviewRecord = {
      id: `rev_${crypto.randomBytes(5).toString('hex')}`,
      productId,
      authorName,
      rating,
      comment,
      approved: true,
      createdAt: new Date().toISOString(),
    };

    db.reviews.unshift(review);
    saveStore(db);

    const approved = db.reviews.filter((r) => r.productId === productId && r.approved);
    const count = approved.length;
    const average =
      Math.round((approved.reduce((sum, r) => sum + r.rating, 0) / count) * 10) / 10;

    res.status(201).json({ review, stats: { average, count } });
  });

  app.post('/api/orders', attachOptionalUser, (req: AuthedRequest, res) => {
    const customerName = isSafeString(req.body?.customerName, 120);
    const phone = isSafeString(req.body?.phone, 40);
    const address = isSafeString(req.body?.address, 400);
    const rawPay = isSafeString(req.body?.paymentMethod, 20) as PaymentMethod;
    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];

    if (!customerName || !phone || !address) {
      res.status(400).json({ error: 'Please fill in your name, phone number, and address.' });
      return;
    }
    if (phone.replace(/\D/g, '').length < 7) {
      res.status(400).json({ error: 'Please enter a valid phone number.' });
      return;
    }
    if (!VALID_PAYMENT_METHODS.includes(rawPay)) {
      res.status(400).json({ error: 'Invalid payment method.' });
      return;
    }
    if (rawItems.length === 0 || rawItems.length > 50) {
      res.status(400).json({ error: 'Your cart is empty.' });
      return;
    }

    // Recompute totals strictly from server-side catalog prices
    const verifiedItems: OrderItem[] = [];
    for (const line of rawItems) {
      const id = isSafeString(line?.id, 60);
      const qty = Math.floor(Number(line?.qty));
      if (!id || !Number.isFinite(qty) || qty < 1 || qty > 99) continue;
      const prod = db.products.find((p) => p.id === id && p.active);
      if (!prod) continue;
      verifiedItems.push({
        id: prod.id,
        nameEn: prod.en.name,
        nameBn: prod.bn.name,
        price: prod.price,
        qty,
      });
    }

    if (verifiedItems.length === 0) {
      res.status(400).json({ error: 'Selected products are no longer available.' });
      return;
    }

    const subtotal = verifiedItems.reduce((sum, item) => sum + item.price * item.qty, 0);
    const delivery = db.settings.deliveryCharge;
    const now = new Date().toISOString();
    const orderNumber = `ALY-${Math.floor(1000 + crypto.randomInt(0, 9000))}`;

    const record: OrderRecord = {
      orderNumber,
      userId: req.authUser ? req.authUser.id : null,
      customerName,
      phone,
      address,
      paymentMethod: rawPay,
      status: 'pending',
      items: verifiedItems,
      subtotal,
      delivery,
      total: subtotal + delivery,
      createdAt: now,
      updatedAt: now,
    };

    db.orders.unshift(record);
    saveStore(db);
    res.status(201).json(record);
  });

  // --- Authentication API ---
  app.get('/api/auth/status', (_req, res) => {
    res.json({ initialized: hasAnyAdmin() });
  });

  app.post('/api/auth/setup', (req, res) => {
    if (hasAnyAdmin()) {
      res.status(403).json({ error: 'Admin account has already been configured.' });
      return;
    }
    const name = isSafeString(req.body?.name, 100);
    const email = isSafeString(req.body?.email, 160).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!name || !isValidEmail(email)) {
      res.status(400).json({ error: 'Please provide a valid name and email address.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters.' });
      return;
    }

    const { salt, hash } = hashPassword(password);
    const now = new Date().toISOString();
    const user: StoredUser = {
      id: `usr_${crypto.randomBytes(6).toString('hex')}`,
      name,
      email,
      passwordSalt: salt,
      passwordHash: hash,
      role: 'super_admin',
      active: true,
      createdAt: now,
      lastLoginAt: now,
    };
    db.users.push(user);
    saveStore(db);

    const token = signSessionToken(user.id);
    res.status(201).json({
      token,
      user: sanitizeUser(user),
      permissions: getEffectivePermissions(user.role),
    });
  });

  app.get('/api/auth/captcha', (req, res) => {
    const ip = req.ip || 'unknown';
    if (!checkRateLimit(`captcha:${ip}`, 40, 60_000)) {
      res.status(429).json({ error: 'Too many CAPTCHA requests. Please wait a minute.' });
      return;
    }
    res.setHeader('Cache-Control', 'no-store');
    res.json(createCaptchaChallenge());
  });

  app.post('/api/auth/register', (req, res) => {
    const ip = req.ip || 'unknown';
    if (!checkRateLimit(ip)) {
      res.status(429).json({ error: 'Too many attempts. Please try again in a minute.' });
      return;
    }
    if (!consumeAndVerifyCaptcha(req.body?.captchaId, req.body?.captchaAnswer)) {
      res.status(400).json({ error: 'Invalid or expired CAPTCHA code. Please try again.' });
      return;
    }
    const name = isSafeString(req.body?.name, 100);
    const email = isSafeString(req.body?.email, 160).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!name || !isValidEmail(email)) {
      res.status(400).json({ error: 'Please provide a valid name and email address.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters.' });
      return;
    }
    if (db.users.some((u) => u.email === email)) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const { salt, hash } = hashPassword(password);
    const now = new Date().toISOString();
    // Public registration always creates a customer account; admins promote roles inside the panel
    const user: StoredUser = {
      id: `usr_${crypto.randomBytes(6).toString('hex')}`,
      name,
      email,
      passwordSalt: salt,
      passwordHash: hash,
      role: 'customer',
      active: true,
      createdAt: now,
      lastLoginAt: now,
    };
    db.users.push(user);
    saveStore(db);

    const token = signSessionToken(user.id);
    res.status(201).json({
      token,
      user: sanitizeUser(user),
      permissions: getEffectivePermissions(user.role),
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const ip = req.ip || 'unknown';
    if (!checkRateLimit(ip)) {
      res.status(429).json({ error: 'Too many login attempts. Please wait a minute.' });
      return;
    }
    if (!consumeAndVerifyCaptcha(req.body?.captchaId, req.body?.captchaAnswer)) {
      res.status(400).json({ error: 'Invalid or expired CAPTCHA code. Please try again.' });
      return;
    }
    const email = isSafeString(req.body?.email, 160).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const user = db.users.find((u) => u.email === email);
    if (!user || !verifyPassword(password, user.passwordSalt, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    if (!user.active) {
      res.status(403).json({ error: 'This account has been suspended. Contact an administrator.' });
      return;
    }

    user.lastLoginAt = new Date().toISOString();
    saveStore(db);

    const token = signSessionToken(user.id);
    res.json({
      token,
      user: sanitizeUser(user),
      permissions: getEffectivePermissions(user.role),
    });
  });

  // --- Passwordless Login via 6-Digit OTP (requires CAPTCHA, 5-min TTL, hashed, single-use) ---
  app.post('/api/auth/login/otp/request', (req, res) => {
    const ip = req.ip || 'unknown';
    if (!checkRateLimit(`otp-req:${ip}`, 8, 60_000)) {
      res.status(429).json({ error: 'Too many OTP requests. Please wait a minute.' });
      return;
    }
    if (!consumeAndVerifyCaptcha(req.body?.captchaId, req.body?.captchaAnswer)) {
      res.status(400).json({ error: 'Invalid or expired CAPTCHA code. Please try again.' });
      return;
    }

    const email = isSafeString(req.body?.email, 160).toLowerCase();
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }

    const user = db.users.find((u) => u.email === email && u.active);
    if (user) {
      const code = String(crypto.randomInt(100000, 1000000));
      loginOtps.set(email, {
        userId: user.id,
        codeHash: hashLoginOtp(email, code),
        expiresAt: Date.now() + LOGIN_OTP_TTL_MS,
        attempts: 0,
      });
      // Without SMTP/SMS configured, emit the OTP to server logs for owner retrieval
      console.log(
        `[AALOY Login OTP] Email: ${email} | Code: ${code} (expires in 5 minutes)`
      );
    }

    // Generic non-enumerating response
    res.json({
      ok: true,
      message:
        'If an active account matches that email, a 6-digit login OTP has been generated and expires in 5 minutes.',
    });
  });

  app.post('/api/auth/login/otp/verify', (req, res) => {
    const ip = req.ip || 'unknown';
    if (!checkRateLimit(`otp-verify:${ip}`, 10, 60_000)) {
      res.status(429).json({ error: 'Too many verification attempts. Please wait a minute.' });
      return;
    }

    const email = isSafeString(req.body?.email, 160).toLowerCase();
    const otp = isSafeString(req.body?.otp, 12).replace(/\D/g, '');
    if (!isValidEmail(email) || otp.length !== 6) {
      res.status(400).json({ error: 'Please enter your email and the 6-digit OTP.' });
      return;
    }

    const entry = loginOtps.get(email);
    if (!entry || Date.now() > entry.expiresAt) {
      loginOtps.delete(email);
      res.status(400).json({ error: 'OTP is invalid or expired. Please request a new one.' });
      return;
    }

    if (entry.attempts >= 5) {
      loginOtps.delete(email);
      res.status(429).json({ error: 'Too many incorrect OTP attempts. Request a new OTP.' });
      return;
    }

    const candidateHash = Buffer.from(hashLoginOtp(email, otp), 'hex');
    const storedHash = Buffer.from(entry.codeHash, 'hex');
    if (
      candidateHash.length !== storedHash.length ||
      !crypto.timingSafeEqual(candidateHash, storedHash)
    ) {
      entry.attempts += 1;
      res.status(400).json({ error: 'Incorrect OTP code. Please check and try again.' });
      return;
    }

    // Single-use: consume OTP immediately after verification
    loginOtps.delete(email);
    const user = db.users.find((u) => u.id === entry.userId);
    if (!user || !user.active) {
      res.status(403).json({ error: 'This account has been suspended or not found.' });
      return;
    }

    user.lastLoginAt = new Date().toISOString();
    saveStore(db);

    const token = signSessionToken(user.id);
    res.json({
      token,
      user: sanitizeUser(user),
      permissions: getEffectivePermissions(user.role),
    });
  });

  app.post('/api/auth/logout', requireAuth, (req: AuthedRequest, res) => {
    if (req.authTokenJti && req.authTokenExp) {
      revokedTokenIds.set(req.authTokenJti, req.authTokenExp);
    }
    res.json({ ok: true });
  });

  // --- Forgot & Reset Password API (15-min hashed 6-digit code) ---
  app.post('/api/auth/forgot-password', (req, res) => {
    const ip = req.ip || 'unknown';
    if (!checkRateLimit(`forgot:${ip}`, 8, 60_000)) {
      res.status(429).json({ error: 'Too many requests. Please wait a minute.' });
      return;
    }

    const email = isSafeString(req.body?.email, 160).toLowerCase();
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }

    const user = db.users.find((u) => u.email === email && u.active);
    if (user) {
      const code = String(crypto.randomInt(100000, 1000000));
      resetCodes.set(email, {
        userId: user.id,
        codeHash: hashResetCode(email, code),
        expiresAt: Date.now() + RESET_CODE_TTL_MS,
        attempts: 0,
      });
      // Without SMTP configured, emit the reset code to server logs for owner retrieval
      console.log(
        `[AALOY Password Reset] Email: ${email} | Code: ${code} (expires in 15 minutes)`
      );
    }

    // Always return the same generic message to prevent email enumeration
    res.json({
      ok: true,
      message:
        'If an active account matches that email, a 6-digit reset code has been generated and expires in 15 minutes.',
    });
  });

  app.post('/api/auth/reset-password', (req, res) => {
    const ip = req.ip || 'unknown';
    if (!checkRateLimit(`reset:${ip}`, 10, 60_000)) {
      res.status(429).json({ error: 'Too many reset attempts. Please wait a minute.' });
      return;
    }

    const email = isSafeString(req.body?.email, 160).toLowerCase();
    const code = isSafeString(req.body?.code, 12).replace(/\D/g, '');
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (!isValidEmail(email) || code.length !== 6) {
      res.status(400).json({ error: 'Please enter your email and the 6-digit reset code.' });
      return;
    }
    if (newPassword.length < 8) {
      res.status(400).json({ error: 'New password must be at least 8 characters.' });
      return;
    }

    const entry = resetCodes.get(email);
    if (!entry || Date.now() > entry.expiresAt) {
      resetCodes.delete(email);
      res.status(400).json({ error: 'Reset code is invalid or expired. Please request a new one.' });
      return;
    }

    if (entry.attempts >= 5) {
      resetCodes.delete(email);
      res.status(429).json({ error: 'Too many incorrect attempts. Request a new reset code.' });
      return;
    }

    const candidateHash = Buffer.from(hashResetCode(email, code), 'hex');
    const storedHash = Buffer.from(entry.codeHash, 'hex');
    if (candidateHash.length !== storedHash.length || !crypto.timingSafeEqual(candidateHash, storedHash)) {
      entry.attempts += 1;
      res.status(400).json({ error: 'Incorrect reset code. Please check and try again.' });
      return;
    }

    const user = db.users.find((u) => u.id === entry.userId && u.active);
    if (!user) {
      resetCodes.delete(email);
      res.status(400).json({ error: 'Account not found or suspended.' });
      return;
    }

    const { salt, hash } = hashPassword(newPassword);
    user.passwordSalt = salt;
    user.passwordHash = hash;
    user.passwordChangedAt = Date.now();
    resetCodes.delete(email);
    saveStore(db);

    res.json({ ok: true, message: 'Password updated successfully. You can now sign in.' });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    res.json({
      user: sanitizeUser(user),
      permissions: getEffectivePermissions(user.role),
    });
  });

  app.get('/api/my-orders', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.authUser!.id;
    res.json(db.orders.filter((o) => o.userId === userId));
  });

  // --- Admin Overview ---
  app.get('/api/admin/overview', requirePermission('dashboard'), (_req, res) => {
    const statusCounts: Record<OrderStatus, number> = {
      pending: 0,
      confirmed: 0,
      shipped: 0,
      delivered: 0,
      cancelled: 0,
    };
    let totalRevenue = 0;
    for (const o of db.orders) {
      statusCounts[o.status] = (statusCounts[o.status] || 0) + 1;
      if (o.status !== 'cancelled') {
        totalRevenue += o.total;
      }
    }

    res.json({
      totalRevenue,
      pendingOrders: statusCounts.pending,
      totalOrders: db.orders.length,
      activeProducts: db.products.filter((p) => p.active).length,
      totalProducts: db.products.length,
      outOfStockProducts: db.products.filter((p) => !p.inStock).length,
      totalCategories: db.categories.length,
      totalUsers: db.users.length,
      totalReviews: db.reviews.length,
      statusCounts,
      recentOrders: db.orders.slice(0, 6),
    });
  });

  // --- Admin Reviews Moderation ---
  app.get('/api/admin/reviews', requirePermission('reviews'), (_req, res) => {
    const enriched = [...db.reviews]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((r) => {
        const prod = db.products.find((p) => p.id === r.productId);
        return {
          ...r,
          productNameEn: prod?.en.name ?? r.productId,
          productNameBn: prod?.bn.name ?? r.productId,
        };
      });
    res.json(enriched);
  });

  app.patch('/api/admin/reviews/:id', requirePermission('reviews'), (req, res) => {
    const review = db.reviews.find((r) => r.id === req.params.id);
    if (!review) {
      res.status(404).json({ error: 'Review not found.' });
      return;
    }
    if (typeof req.body?.approved === 'boolean') {
      review.approved = req.body.approved;
    }
    saveStore(db);
    res.json(review);
  });

  app.delete('/api/admin/reviews/:id', requirePermission('reviews'), (req, res) => {
    const idx = db.reviews.findIndex((r) => r.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Review not found.' });
      return;
    }
    db.reviews.splice(idx, 1);
    saveStore(db);
    res.json({ ok: true });
  });

  // --- Admin Products CRUD ---
  app.get('/api/admin/products', requirePermission('products'), (_req, res) => {
    res.json(db.products);
  });

  app.post('/api/admin/products', requirePermission('products'), (req, res) => {
    const category = isSafeString(req.body?.category, 60);
    const price = Math.round(Number(req.body?.price));
    const image = isSafeUrl(req.body?.image);
    const nameEn = isSafeString(req.body?.en?.name, 120);
    const nameBn = isSafeString(req.body?.bn?.name, 120) || nameEn;

    if (!nameEn || !category || !Number.isFinite(price) || price < 1) {
      res.status(400).json({ error: 'Product name, category, and valid price are required.' });
      return;
    }
    if (!image) {
      res.status(400).json({ error: 'Please provide a valid image URL (https:// or /src/...).' });
      return;
    }

    const catRecord = db.categories.find((c) => c.id === category);
    const now = new Date().toISOString();
    const id = `p_${crypto.randomBytes(4).toString('hex')}`;

    const product: Product = {
      id,
      category,
      price,
      image,
      inStock: req.body?.inStock !== false,
      active: req.body?.active !== false,
      featured: Boolean(req.body?.featured),
      en: {
        name: nameEn,
        catLabel: isSafeString(req.body?.en?.catLabel, 80) || catRecord?.en.name || category,
        short: isSafeString(req.body?.en?.short, 240),
        details: isSafeString(req.body?.en?.details, 800),
        material: isSafeString(req.body?.en?.material, 160),
      },
      bn: {
        name: nameBn,
        catLabel: isSafeString(req.body?.bn?.catLabel, 80) || catRecord?.bn.name || nameBn,
        short: isSafeString(req.body?.bn?.short, 240) || isSafeString(req.body?.en?.short, 240),
        details:
          isSafeString(req.body?.bn?.details, 800) || isSafeString(req.body?.en?.details, 800),
        material:
          isSafeString(req.body?.bn?.material, 160) || isSafeString(req.body?.en?.material, 160),
      },
      createdAt: now,
      updatedAt: now,
    };

    db.products.unshift(product);
    saveStore(db);
    res.status(201).json(product);
  });

  app.put('/api/admin/products/:id', requirePermission('products'), (req, res) => {
    const id = req.params.id;
    const idx = db.products.findIndex((p) => p.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    const existing = db.products[idx];
    const category = isSafeString(req.body?.category ?? existing.category, 60);
    const price = Math.round(Number(req.body?.price ?? existing.price));
    const image = req.body?.image !== undefined ? isSafeUrl(req.body.image) : existing.image;
    const nameEn = isSafeString(req.body?.en?.name ?? existing.en.name, 120);
    const nameBn = isSafeString(req.body?.bn?.name ?? existing.bn.name, 120) || nameEn;

    if (!nameEn || !category || !Number.isFinite(price) || price < 1 || !image) {
      res.status(400).json({ error: 'Invalid product fields or image URL.' });
      return;
    }

    const catRecord = db.categories.find((c) => c.id === category);
    const updated: Product = {
      ...existing,
      category,
      price,
      image,
      inStock: typeof req.body?.inStock === 'boolean' ? req.body.inStock : existing.inStock,
      active: typeof req.body?.active === 'boolean' ? req.body.active : existing.active,
      featured: typeof req.body?.featured === 'boolean' ? req.body.featured : existing.featured,
      en: {
        name: nameEn,
        catLabel:
          isSafeString(req.body?.en?.catLabel, 80) || catRecord?.en.name || existing.en.catLabel,
        short: isSafeString(req.body?.en?.short ?? existing.en.short, 240),
        details: isSafeString(req.body?.en?.details ?? existing.en.details, 800),
        material: isSafeString(req.body?.en?.material ?? existing.en.material, 160),
      },
      bn: {
        name: nameBn,
        catLabel:
          isSafeString(req.body?.bn?.catLabel, 80) || catRecord?.bn.name || existing.bn.catLabel,
        short: isSafeString(req.body?.bn?.short ?? existing.bn.short, 240),
        details: isSafeString(req.body?.bn?.details ?? existing.bn.details, 800),
        material: isSafeString(req.body?.bn?.material ?? existing.bn.material, 160),
      },
      updatedAt: new Date().toISOString(),
    };

    db.products[idx] = updated;
    saveStore(db);
    res.json(updated);
  });

  app.delete('/api/admin/products/:id', requirePermission('products'), (req, res) => {
    const idx = db.products.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    db.products.splice(idx, 1);
    saveStore(db);
    res.json({ ok: true });
  });

  // --- Admin Categories CRUD ---
  app.get('/api/admin/categories', requirePermission('categories'), (_req, res) => {
    res.json([...db.categories].sort((a, b) => a.order - b.order));
  });

  app.post('/api/admin/categories', requirePermission('categories'), (req, res) => {
    const nameEn = isSafeString(req.body?.en?.name, 80);
    const nameBn = isSafeString(req.body?.bn?.name, 80) || nameEn;
    const chipEn = isSafeString(req.body?.en?.chipLabel, 50) || nameEn;
    const chipBn = isSafeString(req.body?.bn?.chipLabel, 50) || nameBn;
    const image = isSafeUrl(req.body?.image);

    if (!nameEn || !image) {
      res.status(400).json({ error: 'Category name and valid image URL are required.' });
      return;
    }

    let id = slugifyId(req.body?.id ? String(req.body.id) : nameEn);
    if (id === 'all' || db.categories.some((c) => c.id === id)) {
      id = `${id}-${crypto.randomBytes(2).toString('hex')}`;
    }

    const cat: CategoryRecord = {
      id,
      image,
      en: { name: nameEn, chipLabel: chipEn },
      bn: { name: nameBn, chipLabel: chipBn },
      order: db.categories.length + 1,
    };

    db.categories.push(cat);
    saveStore(db);
    res.status(201).json(cat);
  });

  app.put('/api/admin/categories/:id', requirePermission('categories'), (req, res) => {
    const idx = db.categories.findIndex((c) => c.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Category not found.' });
      return;
    }
    const existing = db.categories[idx];
    const nameEn = isSafeString(req.body?.en?.name ?? existing.en.name, 80);
    const nameBn = isSafeString(req.body?.bn?.name ?? existing.bn.name, 80) || nameEn;
    const image = req.body?.image !== undefined ? isSafeUrl(req.body.image) : existing.image;
    const order = Number.isFinite(Number(req.body?.order))
      ? Math.max(1, Math.round(Number(req.body.order)))
      : existing.order;

    if (!nameEn || !image) {
      res.status(400).json({ error: 'Valid name and image URL are required.' });
      return;
    }

    const updated: CategoryRecord = {
      ...existing,
      image,
      order,
      en: {
        name: nameEn,
        chipLabel: isSafeString(req.body?.en?.chipLabel ?? existing.en.chipLabel, 50) || nameEn,
      },
      bn: {
        name: nameBn,
        chipLabel: isSafeString(req.body?.bn?.chipLabel ?? existing.bn.chipLabel, 50) || nameBn,
      },
    };

    db.categories[idx] = updated;
    // Sync category labels onto products belonging to this category
    for (const p of db.products) {
      if (p.category === updated.id) {
        p.en.catLabel = updated.en.name;
        p.bn.catLabel = updated.bn.name;
      }
    }
    saveStore(db);
    res.json(updated);
  });

  app.delete('/api/admin/categories/:id', requirePermission('categories'), (req, res) => {
    const id = req.params.id;
    const hasProducts = db.products.some((p) => p.category === id);
    if (hasProducts) {
      res.status(409).json({
        error: 'Cannot delete a category that still has products. Move or delete those products first.',
      });
      return;
    }
    const idx = db.categories.findIndex((c) => c.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Category not found.' });
      return;
    }
    db.categories.splice(idx, 1);
    saveStore(db);
    res.json({ ok: true });
  });

  // --- Admin Orders ---
  app.get('/api/admin/orders', requirePermission('orders'), (_req, res) => {
    res.json(db.orders);
  });

  app.patch('/api/admin/orders/:orderNumber/status', requirePermission('orders'), (req, res) => {
    const status = isSafeString(req.body?.status, 20) as OrderStatus;
    if (!VALID_ORDER_STATUSES.includes(status)) {
      res.status(400).json({ error: 'Invalid order status.' });
      return;
    }
    const order = db.orders.find((o) => o.orderNumber === req.params.orderNumber);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    order.status = status;
    order.updatedAt = new Date().toISOString();
    saveStore(db);
    res.json(order);
  });

  app.delete('/api/admin/orders/:orderNumber', requirePermission('orders'), (req, res) => {
    const idx = db.orders.findIndex((o) => o.orderNumber === req.params.orderNumber);
    if (idx === -1) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    db.orders.splice(idx, 1);
    saveStore(db);
    res.json({ ok: true });
  });

  // --- Admin Storefront Settings ---
  app.get('/api/admin/settings', requirePermission('settings'), (_req, res) => {
    res.json(db.settings);
  });

  app.put('/api/admin/settings', requirePermission('settings'), (req, res) => {
    const cur = db.settings;
    const heroImage =
      req.body?.heroImage !== undefined ? isSafeUrl(req.body.heroImage) : cur.heroImage;
    const deliveryCharge =
      req.body?.deliveryCharge !== undefined
        ? Math.max(0, Math.round(Number(req.body.deliveryCharge)))
        : cur.deliveryCharge;

    if (!heroImage || !Number.isFinite(deliveryCharge)) {
      res.status(400).json({ error: 'Invalid hero image URL or delivery charge.' });
      return;
    }

    const updated: StoreSettings = {
      brandName: isSafeString(req.body?.brandName ?? cur.brandName, 40) || cur.brandName,
      brandNameBn: isSafeString(req.body?.brandNameBn ?? cur.brandNameBn, 40) || cur.brandNameBn,
      announcementEnabled:
        typeof req.body?.announcementEnabled === 'boolean'
          ? req.body.announcementEnabled
          : cur.announcementEnabled,
      announcementEn: isSafeString(req.body?.announcementEn ?? cur.announcementEn, 200),
      announcementBn: isSafeString(req.body?.announcementBn ?? cur.announcementBn, 200),
      heroImage,
      heroEyebrowEn: isSafeString(req.body?.heroEyebrowEn ?? cur.heroEyebrowEn, 80),
      heroEyebrowBn: isSafeString(req.body?.heroEyebrowBn ?? cur.heroEyebrowBn, 80),
      heroTitleEn: isSafeString(req.body?.heroTitleEn ?? cur.heroTitleEn, 120) || cur.heroTitleEn,
      heroTitleBn: isSafeString(req.body?.heroTitleBn ?? cur.heroTitleBn, 120) || cur.heroTitleBn,
      heroSubtitleEn: isSafeString(req.body?.heroSubtitleEn ?? cur.heroSubtitleEn, 320),
      heroSubtitleBn: isSafeString(req.body?.heroSubtitleBn ?? cur.heroSubtitleBn, 320),
      heroCtaEn: isSafeString(req.body?.heroCtaEn ?? cur.heroCtaEn, 40) || cur.heroCtaEn,
      heroCtaBn: isSafeString(req.body?.heroCtaBn ?? cur.heroCtaBn, 40) || cur.heroCtaBn,
      heroSecondaryEn: isSafeString(req.body?.heroSecondaryEn ?? cur.heroSecondaryEn, 40),
      heroSecondaryBn: isSafeString(req.body?.heroSecondaryBn ?? cur.heroSecondaryBn, 40),
      deliveryCharge,
      showroomHoursEn: isSafeString(req.body?.showroomHoursEn ?? cur.showroomHoursEn, 120),
      showroomHoursBn: isSafeString(req.body?.showroomHoursBn ?? cur.showroomHoursBn, 120),
      contactEmail: isSafeString(req.body?.contactEmail ?? cur.contactEmail, 120),
      contactPhone: isSafeString(req.body?.contactPhone ?? cur.contactPhone, 40),
      footerDescEn: isSafeString(req.body?.footerDescEn ?? cur.footerDescEn, 260),
      footerDescBn: isSafeString(req.body?.footerDescBn ?? cur.footerDescBn, 260),
    };

    db.settings = updated;
    saveStore(db);
    res.json(updated);
  });

  // --- Admin Users & Accounts ---
  app.get('/api/admin/users', requirePermission('users'), (_req, res) => {
    res.json(db.users.map(sanitizeUser));
  });

  app.post('/api/admin/users', requirePermission('users'), (req: AuthedRequest, res) => {
    const name = isSafeString(req.body?.name, 100);
    const email = isSafeString(req.body?.email, 160).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const requestedRole = isSafeString(req.body?.role, 30) as UserRole;

    if (!name || !isValidEmail(email)) {
      res.status(400).json({ error: 'Valid name and email are required.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters.' });
      return;
    }
    if (!VALID_ROLES.includes(requestedRole)) {
      res.status(400).json({ error: 'Invalid role selected.' });
      return;
    }
    if (requestedRole === 'super_admin' && req.authUser!.role !== 'super_admin') {
      res.status(403).json({ error: 'Only a Super Admin can create another Super Admin.' });
      return;
    }
    if (db.users.some((u) => u.email === email)) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const { salt, hash } = hashPassword(password);
    const user: StoredUser = {
      id: `usr_${crypto.randomBytes(6).toString('hex')}`,
      name,
      email,
      passwordSalt: salt,
      passwordHash: hash,
      role: requestedRole,
      active: req.body?.active !== false,
      createdAt: new Date().toISOString(),
      lastLoginAt: null,
    };

    db.users.push(user);
    saveStore(db);
    res.status(201).json(sanitizeUser(user));
  });

  app.patch('/api/admin/users/:id', requirePermission('users'), (req: AuthedRequest, res) => {
    const target = db.users.find((u) => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    const actor = req.authUser!;
    if (target.role === 'super_admin' && actor.role !== 'super_admin') {
      res.status(403).json({ error: 'Only a Super Admin can modify another Super Admin.' });
      return;
    }

    const nextRole =
      req.body?.role !== undefined
        ? (isSafeString(req.body.role, 30) as UserRole)
        : target.role;
    const nextActive = typeof req.body?.active === 'boolean' ? req.body.active : target.active;

    if (!VALID_ROLES.includes(nextRole)) {
      res.status(400).json({ error: 'Invalid role.' });
      return;
    }
    if (nextRole === 'super_admin' && actor.role !== 'super_admin') {
      res.status(403).json({ error: 'Only a Super Admin can assign the Super Admin role.' });
      return;
    }

    // Prevent locking out the last active super_admin
    const activeSuperAdmins = db.users.filter((u) => u.role === 'super_admin' && u.active);
    if (
      target.role === 'super_admin' &&
      target.active &&
      activeSuperAdmins.length <= 1 &&
      (nextRole !== 'super_admin' || !nextActive)
    ) {
      res.status(409).json({ error: 'Cannot demote or suspend the last active Super Admin.' });
      return;
    }

    target.role = nextRole;
    target.active = nextActive;
    if (req.body?.name) {
      target.name = isSafeString(req.body.name, 100) || target.name;
    }
    saveStore(db);
    res.json(sanitizeUser(target));
  });

  app.delete('/api/admin/users/:id', requirePermission('users'), (req: AuthedRequest, res) => {
    const idx = db.users.findIndex((u) => u.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const target = db.users[idx];
    if (target.id === req.authUser!.id) {
      res.status(409).json({ error: 'You cannot delete your own active account.' });
      return;
    }
    if (target.role === 'super_admin' && req.authUser!.role !== 'super_admin') {
      res.status(403).json({ error: 'Only a Super Admin can delete another Super Admin.' });
      return;
    }
    const activeSuperAdmins = db.users.filter((u) => u.role === 'super_admin' && u.active);
    if (target.role === 'super_admin' && activeSuperAdmins.length <= 1) {
      res.status(409).json({ error: 'Cannot delete the last active Super Admin.' });
      return;
    }
    db.users.splice(idx, 1);
    saveStore(db);
    res.json({ ok: true });
  });

  // Admin generates a 15-minute reset code OR sets a temporary password for a user
  app.post('/api/admin/users/:id/reset-code', requirePermission('users'), (req: AuthedRequest, res) => {
    const target = db.users.find((u) => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    if (target.role === 'super_admin' && req.authUser!.role !== 'super_admin') {
      res.status(403).json({ error: 'Only a Super Admin can reset a Super Admin password.' });
      return;
    }

    const expiresAt = Date.now() + RESET_CODE_TTL_MS;
    const code = String(crypto.randomInt(100000, 1000000));
    resetCodes.set(target.email, {
      userId: target.id,
      codeHash: hashResetCode(target.email, code),
      expiresAt,
      attempts: 0,
    });
    res.json({
      email: target.email,
      code,
      expiresInMinutes: 15,
      expiresAt: new Date(expiresAt).toISOString(),
    });
  });

  app.post('/api/admin/users/:id/password', requirePermission('users'), (req: AuthedRequest, res) => {
    const target = db.users.find((u) => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    if (target.role === 'super_admin' && req.authUser!.role !== 'super_admin') {
      res.status(403).json({ error: 'Only a Super Admin can change a Super Admin password.' });
      return;
    }
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    if (newPassword.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters.' });
      return;
    }
    const { salt, hash } = hashPassword(newPassword);
    target.passwordSalt = salt;
    target.passwordHash = hash;
    target.passwordChangedAt = Date.now();
    resetCodes.delete(target.email);
    saveStore(db);
    res.json({ ok: true });
  });

  // --- Role Permissions Matrix (Super Admin only) ---
  app.get('/api/admin/permissions', requireSuperAdmin, (_req, res) => {
    res.json(db.rolePermissions);
  });

  app.put('/api/admin/permissions', requireSuperAdmin, (req, res) => {
    const nextMatrix: Record<UserRole, PermissionKey[]> = {
      super_admin: [...VALID_PERMISSIONS],
      manager: [],
      editor: [],
      customer: [],
    };
    for (const role of ['manager', 'editor', 'customer'] as UserRole[]) {
      const incoming = Array.isArray(req.body?.[role]) ? req.body[role] : [];
      nextMatrix[role] = incoming.filter(
        (p: unknown): p is PermissionKey =>
          typeof p === 'string' &&
          p !== 'access' &&
          VALID_PERMISSIONS.includes(p as PermissionKey)
      );
    }
    db.rolePermissions = nextMatrix;
    saveStore(db);
    res.json(db.rolePermissions);
  });

  // Unknown API route fallback
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // --- Static / Vite Dev Middleware ---
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`AALOY server running on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
