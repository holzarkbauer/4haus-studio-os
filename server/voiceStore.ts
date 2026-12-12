// Datos del add-on de Voces, aislados del resto de la app.
//
// Colecciones propias en Firestore (no toca serverWorkspaces ni serverState):
//   voice_catalog/{voiceId}               catálogo de voces
//   voice_wallets/{uid}                   saldo de caracteres por usuario
//   voice_user_access/{uid}_{voiceId}     voces habilitadas para cada usuario
//   voice_usage_logs/{autoId}             registro de uso
//
// Sin cuenta de servicio de Firebase (desarrollo), todo vive en memoria del proceso y se pierde al
// reiniciar. Solo usuarios reales de Firebase Auth: los visitantes anon_… se rechazan siempre.
import { FieldValue } from 'firebase-admin/firestore';
import { serverDb } from './firebaseAdmin.ts';

export type VoiceUseCase = 'agent' | 'book';
export type VoiceChannel = 'reader' | 'api';

export interface VoiceCatalogEntry {
  id: string;
  name: string;
  use_case: VoiceUseCase;
  provider_voice: string;
  style_prompt: string;
  speed: number;
  sample_url: string;
  is_active: boolean;
}

export interface VoiceWallet {
  uid: string;
  char_balance: number;
  updated_at: string;
}

export interface VoiceUserAccess {
  uid: string;
  voice_id: string;
  granted_at: string;
}

export interface VoiceUsageLog {
  uid: string;
  voice_id: string;
  channel: VoiceChannel;
  chars: number;
  cached: boolean;
  created_at: string;
}

export const VOICE_COLLECTIONS = {
  catalog: 'voice_catalog',
  wallets: 'voice_wallets',
  access: 'voice_user_access',
  usage: 'voice_usage_logs',
} as const;

// ---------------------------------------------------------------- errores

export class VoiceAuthError extends Error {
  readonly status = 401;
  constructor(message = 'Inicia sesión con Google para usar Voces.') {
    super(message);
    this.name = 'VoiceAuthError';
  }
}

export class InsufficientCharsError extends Error {
  readonly status = 402;
  constructor(
    readonly needed: number,
    readonly balance: number,
  ) {
    super(`Saldo insuficiente: necesitas ${needed} caracteres y tienes ${balance}.`);
    this.name = 'InsufficientCharsError';
  }
}

// ---------------------------------------------------------------- identidad

/**
 * Devuelve el uid si es un usuario real de Firebase Auth; lanza VoiceAuthError si no.
 * Rechaza vacíos, visitantes anon_… y valores que no sirven como ID de documento.
 */
export function assertRealUid(uid: unknown): string {
  if (typeof uid !== 'string') throw new VoiceAuthError();
  const u = uid.trim();
  if (!u || u.startsWith('anon_') || u.length > 128 || u.includes('/') || u === '.' || u === '..') throw new VoiceAuthError();
  return u;
}

function assertVoiceId(voiceId: unknown): string {
  if (typeof voiceId !== 'string' || !/^[a-z0-9_]{1,64}$/.test(voiceId)) throw new Error('Voz no válida.');
  return voiceId;
}

function assertChars(n: unknown): number {
  if (typeof n !== 'number' || !Number.isInteger(n) || n <= 0) throw new Error('La cantidad de caracteres debe ser un entero mayor que cero.');
  return n;
}

const nowIso = () => new Date().toISOString();
const accessId = (uid: string, voiceId: string) => `${uid}_${voiceId}`;

// ---------------------------------------------------------------- respaldo en memoria

const mem = {
  catalog: new Map<string, VoiceCatalogEntry>(),
  wallets: new Map<string, VoiceWallet>(),
  access: new Map<string, VoiceUserAccess>(),
  usage: [] as VoiceUsageLog[],
};

export function voiceStorageMode(): 'firestore' | 'memory' {
  return serverDb() ? 'firestore' : 'memory';
}

// ---------------------------------------------------------------- catálogo

/** Carga idempotente: crea solo las voces que no existen y nunca pisa ediciones previas. */
export async function seedVoiceCatalog(recipes: VoiceCatalogEntry[]): Promise<{ created: number; existing: number }> {
  const db = serverDb();
  let created = 0;
  let existing = 0;
  for (const r of recipes) {
    const id = assertVoiceId(r.id);
    if (!db) {
      if (mem.catalog.has(id)) existing++;
      else {
        mem.catalog.set(id, { ...r });
        created++;
      }
      continue;
    }
    try {
      await db.collection(VOICE_COLLECTIONS.catalog).doc(id).create({ ...r });
      created++;
    } catch (err: any) {
      if (err?.code === 6 || /already exists/i.test(String(err?.message))) existing++;
      else throw err;
    }
  }
  return { created, existing };
}

export async function listVoiceCatalog(opts: { includeInactive?: boolean } = {}): Promise<VoiceCatalogEntry[]> {
  const db = serverDb();
  const all = db
    ? (await db.collection(VOICE_COLLECTIONS.catalog).get()).docs.map((d) => d.data() as VoiceCatalogEntry)
    : [...mem.catalog.values()].map((v) => ({ ...v }));
  return all.filter((v) => opts.includeInactive || v.is_active).sort((a, b) => a.use_case.localeCompare(b.use_case) || a.id.localeCompare(b.id));
}

export async function getVoice(voiceId: string): Promise<VoiceCatalogEntry | null> {
  const id = assertVoiceId(voiceId);
  const db = serverDb();
  if (!db) return mem.catalog.has(id) ? { ...mem.catalog.get(id)! } : null;
  const snap = await db.collection(VOICE_COLLECTIONS.catalog).doc(id).get();
  return snap.exists ? (snap.data() as VoiceCatalogEntry) : null;
}

// ---------------------------------------------------------------- saldo

export async function getVoiceWallet(uid: string): Promise<VoiceWallet> {
  const u = assertRealUid(uid);
  const db = serverDb();
  if (!db) return mem.wallets.get(u) ? { ...mem.wallets.get(u)! } : { uid: u, char_balance: 0, updated_at: '' };
  const snap = await db.collection(VOICE_COLLECTIONS.wallets).doc(u).get();
  return snap.exists ? (snap.data() as VoiceWallet) : { uid: u, char_balance: 0, updated_at: '' };
}

/** Saldo de regalo al crear la billetera (una sola vez, solo usuarios reales). */
export const VOICE_WELCOME_CHARS = 1000;
/** Voz que queda desbloqueada al crear la billetera. */
export const VOICE_WELCOME_VOICE = 'valeria_soporte';

/**
 * Crea voice_wallets/{uid} la primera vez (con VOICE_WELCOME_CHARS) y desbloquea solo
 * VOICE_WELCOME_VOICE. Si ya existe, no cambia nada. Atómico: dos peticiones a la vez no regalan
 * el saldo dos veces.
 */
export async function ensureVoiceWallet(uid: string): Promise<{ wallet: VoiceWallet; created: boolean }> {
  const u = assertRealUid(uid);
  const db = serverDb();
  const now = nowIso();
  const fresh: VoiceWallet = { uid: u, char_balance: VOICE_WELCOME_CHARS, updated_at: now };
  const welcomeAccess: VoiceUserAccess = { uid: u, voice_id: VOICE_WELCOME_VOICE, granted_at: now };
  if (!db) {
    const existing = mem.wallets.get(u);
    if (existing) return { wallet: { ...existing }, created: false };
    mem.wallets.set(u, fresh);
    if (!mem.access.has(accessId(u, VOICE_WELCOME_VOICE))) mem.access.set(accessId(u, VOICE_WELCOME_VOICE), welcomeAccess);
    return { wallet: { ...fresh }, created: true };
  }
  const walletRef = db.collection(VOICE_COLLECTIONS.wallets).doc(u);
  const accessRef = db.collection(VOICE_COLLECTIONS.access).doc(accessId(u, VOICE_WELCOME_VOICE));
  return db.runTransaction(async (t) => {
    const [w, a] = await Promise.all([t.get(walletRef), t.get(accessRef)]);
    if (w.exists) return { wallet: w.data() as VoiceWallet, created: false };
    t.set(walletRef, { ...fresh, created_at: now });
    if (!a.exists) t.set(accessRef, welcomeAccess);
    return { wallet: fresh, created: true };
  });
}

/**
 * Descuenta caracteres de forma atómica. Si no alcanza, lanza InsufficientCharsError y no cambia
 * nada (nunca deja saldos negativos). Devuelve el saldo resultante.
 */
export async function debitVoiceChars(uid: string, chars: number): Promise<number> {
  const u = assertRealUid(uid);
  const n = assertChars(chars);
  const db = serverDb();
  if (!db) {
    // Sin await entre leer y escribir: en un solo proceso de Node esto no se puede intercalar.
    const w = mem.wallets.get(u);
    const balance = w?.char_balance ?? 0;
    if (balance < n) throw new InsufficientCharsError(n, balance);
    mem.wallets.set(u, { uid: u, char_balance: balance - n, updated_at: nowIso() });
    return balance - n;
  }
  const ref = db.collection(VOICE_COLLECTIONS.wallets).doc(u);
  return db.runTransaction(async (t) => {
    const snap = await t.get(ref);
    const balance = snap.exists ? Number(snap.get('char_balance')) || 0 : 0;
    if (balance < n) throw new InsufficientCharsError(n, balance);
    t.set(ref, { uid: u, char_balance: balance - n, updated_at: nowIso() }, { merge: true });
    return balance - n;
  });
}

/** Suma caracteres de forma atómica (para recargas). Devuelve el saldo resultante. */
export async function creditVoiceChars(uid: string, chars: number): Promise<number> {
  const u = assertRealUid(uid);
  const n = assertChars(chars);
  const db = serverDb();
  if (!db) {
    const balance = mem.wallets.get(u)?.char_balance ?? 0;
    mem.wallets.set(u, { uid: u, char_balance: balance + n, updated_at: nowIso() });
    return balance + n;
  }
  const ref = db.collection(VOICE_COLLECTIONS.wallets).doc(u);
  return db.runTransaction(async (t) => {
    const snap = await t.get(ref);
    const balance = snap.exists ? Number(snap.get('char_balance')) || 0 : 0;
    t.set(ref, { uid: u, char_balance: balance + n, updated_at: nowIso() }, { merge: true });
    return balance + n;
  });
}

// ---------------------------------------------------------------- acceso a voces

export async function grantVoiceAccess(uid: string, voiceId: string): Promise<VoiceUserAccess> {
  const u = assertRealUid(uid);
  const v = assertVoiceId(voiceId);
  const doc: VoiceUserAccess = { uid: u, voice_id: v, granted_at: nowIso() };
  const db = serverDb();
  if (!db) {
    if (!mem.access.has(accessId(u, v))) mem.access.set(accessId(u, v), doc);
    return { ...mem.access.get(accessId(u, v))! };
  }
  const ref = db.collection(VOICE_COLLECTIONS.access).doc(accessId(u, v));
  try {
    await ref.create(doc);
    return doc;
  } catch (err: any) {
    if (err?.code === 6 || /already exists/i.test(String(err?.message))) return (await ref.get()).data() as VoiceUserAccess;
    throw err;
  }
}

/** IDs de las voces que el usuario tiene desbloqueadas. */
export async function listUserVoiceAccess(uid: string): Promise<string[]> {
  const u = assertRealUid(uid);
  const db = serverDb();
  if (!db) return [...mem.access.values()].filter((a) => a.uid === u).map((a) => a.voice_id);
  const snap = await db.collection(VOICE_COLLECTIONS.access).where('uid', '==', u).get();
  return snap.docs.map((d) => String(d.get('voice_id')));
}

export async function hasVoiceAccess(uid: string, voiceId: string): Promise<boolean> {
  const u = assertRealUid(uid);
  const v = assertVoiceId(voiceId);
  const db = serverDb();
  if (!db) return mem.access.has(accessId(u, v));
  return (await db.collection(VOICE_COLLECTIONS.access).doc(accessId(u, v)).get()).exists;
}

// ---------------------------------------------------------------- registro de uso

export async function logVoiceUsage(entry: Omit<VoiceUsageLog, 'created_at'>): Promise<void> {
  const log: VoiceUsageLog = {
    uid: assertRealUid(entry.uid),
    voice_id: assertVoiceId(entry.voice_id),
    channel: entry.channel === 'api' ? 'api' : 'reader',
    chars: Math.max(0, Math.floor(Number(entry.chars) || 0)),
    cached: Boolean(entry.cached),
    created_at: nowIso(),
  };
  const db = serverDb();
  if (!db) {
    mem.usage.push(log);
    return;
  }
  await db.collection(VOICE_COLLECTIONS.usage).add({ ...log, server_time: FieldValue.serverTimestamp() });
}

/** Solo para pruebas en modo memoria. */
export function _resetVoiceMemoryForTests() {
  mem.catalog.clear();
  mem.wallets.clear();
  mem.access.clear();
  mem.usage.length = 0;
}
