import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { initialSettings, initialCategories, initialProducts } from './seed.mjs';
import { applyCatalogUpdates } from './catalog-updates.mjs';
import { applyCatalogTranslations } from './catalog-translations.mjs';

const scrypt = promisify(scryptCallback);
export async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const derived = await scrypt(password, salt, 64);
  return `${salt}:${derived.toString('hex')}`;
}
export async function verifyPassword(password, stored) {
  const [salt, hash] = stored.split(':');
  const actual = await scrypt(password, salt, 64);
  const expected = Buffer.from(hash, 'hex');
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export async function openDatabase(dataDirectory = process.env.ARON_DATA_DIR || resolve('data')) {
  mkdirSync(dataDirectory, { recursive: true });
  const db = new DatabaseSync(resolve(dataDirectory, 'aron.sqlite'));
  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS admins (id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL, must_change INTEGER NOT NULL DEFAULT 1);
    CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, admin_id INTEGER NOT NULL REFERENCES admins(id) ON DELETE CASCADE, csrf TEXT NOT NULL, expires_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS categories (id TEXT PRIMARY KEY, name TEXT NOT NULL, slug TEXT NOT NULL UNIQUE, description TEXT NOT NULL DEFAULT '', active INTEGER NOT NULL DEFAULT 1, sort_order INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS collections (id TEXT PRIMARY KEY, name TEXT NOT NULL, slug TEXT NOT NULL UNIQUE, description TEXT NOT NULL DEFAULT '', active INTEGER NOT NULL DEFAULT 1, featured INTEGER NOT NULL DEFAULT 1, sort_order INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS products (id TEXT PRIMARY KEY, name TEXT NOT NULL, slug TEXT NOT NULL UNIQUE, description TEXT NOT NULL, price REAL, category_id TEXT REFERENCES categories(id) ON DELETE RESTRICT, images TEXT NOT NULL, highlights TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 0, featured INTEGER NOT NULL DEFAULT 0, stock INTEGER, badge TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS collection_products (collection_id TEXT NOT NULL REFERENCES collections(id) ON DELETE CASCADE, product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE, PRIMARY KEY(collection_id,product_id));
    CREATE TABLE IF NOT EXISTS settings (id INTEGER PRIMARY KEY CHECK(id=1), value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS orders (id TEXT PRIMARY KEY, reference TEXT NOT NULL UNIQUE, customer TEXT NOT NULL, items TEXT NOT NULL, subtotal REAL NOT NULL, shipping_fee REAL, total REAL NOT NULL, status TEXT NOT NULL DEFAULT 'new', payment_method TEXT NOT NULL DEFAULT 'cod', notes TEXT NOT NULL DEFAULT '', stock_released INTEGER NOT NULL DEFAULT 0, idempotency_key TEXT NOT NULL UNIQUE, fingerprint TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
  `);
  if (!db.prepare('SELECT id FROM settings WHERE id=1').get()) {
    const now = new Date().toISOString();
    db.exec('BEGIN IMMEDIATE');
    try {
      db.prepare('INSERT INTO settings(id,value) VALUES(1,?)').run(JSON.stringify(initialSettings));
      for (const c of initialCategories) db.prepare('INSERT INTO categories(id,name,slug,description) VALUES(?,?,?,?)').run(c.id, c.name, c.slug, c.description);
      for (const p of initialProducts) db.prepare('INSERT INTO products(id,name,slug,description,price,category_id,images,highlights,active,featured,stock,badge,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(p.id,p.name,p.slug,p.description,p.price,p.categoryId,JSON.stringify(p.images),JSON.stringify(p.highlights),Number(p.active),Number(p.featured),p.stock,p.badge,now,now);
      db.prepare('INSERT INTO collections(id,name,slug,description) VALUES(?,?,?,?)').run('signature','تشكيلة Signature','signature','ثلاث روايح مختلفة، ولمسة وحدة كتجمعهم: الأناقة.');
      db.prepare('INSERT INTO collection_products(collection_id,product_id) VALUES(?,?)').run('signature','aron-parfum-pack');
      db.exec('COMMIT');
    } catch (error) { db.exec('ROLLBACK'); throw error; }
  }
  applyCatalogUpdates(db);
  applyCatalogTranslations(db);
  if (!db.prepare('SELECT id FROM admins LIMIT 1').get()) {
    const email = process.env.ARON_ADMIN_EMAIL || 'admin@aron.ma';
    const password = process.env.ARON_ADMIN_PASSWORD || randomBytes(18).toString('base64url');
    if (password.length < 12) throw new Error('ARON_ADMIN_PASSWORD must contain at least 12 characters.');
    db.prepare('INSERT INTO admins(email,password_hash,must_change) VALUES(?,?,?)').run(email, await hashPassword(password), process.env.ARON_ADMIN_PASSWORD ? 0 : 1);
    if (!process.env.ARON_ADMIN_PASSWORD) writeFileSync(resolve(dataDirectory, 'initial-admin.txt'), `ARON — private initial administrator credentials\n\nLogin: ${email}\nPassword: ${password}\n\nThe private admin address is saved in admin-path.txt in this directory. Change this password after signing in.\nThis file is excluded from Git and is never served by the website.\n`, { mode: 0o600 });
  }
  return { db, dataDirectory };
}

export const getSettings = db => JSON.parse(db.prepare('SELECT value FROM settings WHERE id=1').get().value);
export function productFromRow(db, row) {
  return { id:row.id, name:row.name, slug:row.slug, description:row.description, price:row.price, categoryId:row.category_id, images:JSON.parse(row.images), highlights:JSON.parse(row.highlights), active:Boolean(row.active), featured:Boolean(row.featured), stock:row.stock, badge:row.badge, translations:JSON.parse(row.translations||'{}'), collectionIds:db.prepare('SELECT collection_id FROM collection_products WHERE product_id=?').all(row.id).map(r=>r.collection_id), createdAt:row.created_at, updatedAt:row.updated_at };
}
export function taxonomyFromRow(db, row, collection = false) {
  return { id:row.id, name:row.name, slug:row.slug, description:row.description, translations:JSON.parse(row.translations||'{}'), active:Boolean(row.active), sortOrder:row.sort_order, ...(collection ? { featured:Boolean(row.featured), productIds:db.prepare('SELECT product_id FROM collection_products WHERE collection_id=?').all(row.id).map(r=>r.product_id) } : {}) };
}
export function orderFromRow(row) {
  return { id:row.id, reference:row.reference, customer:JSON.parse(row.customer), items:JSON.parse(row.items), subtotal:row.subtotal, shippingFee:row.shipping_fee, total:row.total, status:row.status, paymentMethod:row.payment_method, notes:row.notes, createdAt:row.created_at, updatedAt:row.updated_at };
}
