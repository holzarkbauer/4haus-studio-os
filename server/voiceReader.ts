// Lector interno de Voces: divide textos largos en bloques y guarda audios en una caché en memoria.
//
// La caché vive solo en la memoria del proceso (Render free duerme y borra el disco): tiene límite
// de cantidad, de tamaño y de tiempo (LRU + TTL), así que nunca crece sin control.
import crypto from 'crypto';

export const READER_BLOCK_MIN = 1500;
export const READER_BLOCK_MAX = 2500;
/** Texto máximo que se acepta para dividir de una vez. */
export const READER_TEXT_MAX = 60_000;

/** Caracteres que se cobran: puntos de código Unicode del texto sin espacios al inicio y al final. */
export function countChars(text: string): number {
  return [...text.trim()].length;
}

/** Corta un trozo demasiado largo por el último espacio antes del máximo. */
function hardSplit(piece: string, max: number): string[] {
  const out: string[] = [];
  let rest = piece.trim();
  while ([...rest].length > max) {
    const chars = [...rest];
    const head = chars.slice(0, max).join('');
    const cut = head.lastIndexOf(' ');
    const at = cut > max * 0.5 ? cut : head.length;
    out.push(rest.slice(0, at).trim());
    rest = rest.slice(at).trim();
  }
  if (rest) out.push(rest);
  return out;
}

/** Oraciones de un párrafo (terminan en . ! ? … seguidos de espacio). */
function sentences(paragraph: string): string[] {
  const parts = paragraph.match(/[^.!?…]+(?:[.!?…]+["'”’)»]*|$)\s*/g) || [paragraph];
  return parts.map((s) => s.trim()).filter(Boolean);
}

/**
 * Divide el texto en bloques de 1.500 a 2.500 caracteres, respetando párrafos y oraciones.
 * Un bloque solo queda por debajo de 1.500 si es el último, o si la siguiente oración no cabe.
 */
export function splitIntoBlocks(text: string, min = READER_BLOCK_MIN, max = READER_BLOCK_MAX): string[] {
  const paragraphs = text
    .replace(/\r\n?/g, '\n')
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s*\n\s*/g, ' ').trim())
    .filter(Boolean);

  // Unidades: oraciones (cortadas a la fuerza si una sola supera el máximo), marcando fin de párrafo.
  const units: { text: string; endsParagraph: boolean }[] = [];
  for (const p of paragraphs) {
    const sents = sentences(p).flatMap((s) => hardSplit(s, max));
    sents.forEach((s, i) => units.push({ text: s, endsParagraph: i === sents.length - 1 }));
  }

  const blocks: string[] = [];
  let cur = '';
  const len = (s: string) => [...s].length;
  for (let i = 0; i < units.length; i++) {
    const u = units[i];
    const joiner = cur ? (units[i - 1]?.endsParagraph ? '\n\n' : ' ') : '';
    if (len(cur) + len(joiner) + len(u.text) <= max) {
      cur += joiner + u.text;
    } else {
      if (cur) blocks.push(cur);
      cur = u.text;
    }
    // En un fin de párrafo, si el bloque ya tiene el mínimo, se cierra aquí para no cortar el siguiente.
    if (u.endsParagraph && len(cur) >= min) {
      blocks.push(cur);
      cur = '';
    }
  }
  if (cur) blocks.push(cur);
  return blocks;
}

// ---------------------------------------------------------------- caché LRU + TTL

const CACHE_MAX_ENTRIES = Number(process.env.VOICE_CACHE_MAX_ENTRIES || 300);
const CACHE_MAX_BYTES = Number(process.env.VOICE_CACHE_MAX_MB || 40) * 1024 * 1024;
const CACHE_TTL_MS = Number(process.env.VOICE_CACHE_TTL_MIN || 360) * 60_000;

interface CacheEntry {
  audio: Buffer;
  expires: number;
}

const cache = new Map<string, CacheEntry>();
let cacheBytes = 0;

export function audioCacheKey(parts: { voiceId: string; provider: string; providerVoice: string; stylePrompt: string; speed: number; text: string }): string {
  return crypto
    .createHash('sha256')
    .update(JSON.stringify([parts.provider, parts.voiceId, parts.providerVoice, parts.stylePrompt, parts.speed, parts.text.trim()]))
    .digest('hex');
}

export function cacheGet(key: string): Buffer | null {
  const e = cache.get(key);
  if (!e) return null;
  if (e.expires < Date.now()) {
    cache.delete(key);
    cacheBytes -= e.audio.length;
    return null;
  }
  // Marca como usado recientemente (Map conserva el orden de inserción).
  cache.delete(key);
  cache.set(key, e);
  return e.audio;
}

export function cacheSet(key: string, audio: Buffer) {
  if (audio.length > CACHE_MAX_BYTES) return;
  const old = cache.get(key);
  if (old) {
    cache.delete(key);
    cacheBytes -= old.audio.length;
  }
  cache.set(key, { audio, expires: Date.now() + CACHE_TTL_MS });
  cacheBytes += audio.length;
  // Saca los más antiguos hasta volver a los límites.
  for (const [k, e] of cache) {
    if (cache.size <= CACHE_MAX_ENTRIES && cacheBytes <= CACHE_MAX_BYTES) break;
    cache.delete(k);
    cacheBytes -= e.audio.length;
  }
}

export function cacheStats() {
  return { entries: cache.size, bytes: cacheBytes };
}

// ---------------------------------------------------------------- límite de peticiones

const hits = new Map<string, number[]>();

/** true si el usuario aún puede hacer otra petición en la ventana (por defecto 40 por minuto). */
export function allowRequest(key: string, limit = 40, windowMs = 60_000): boolean {
  const now = Date.now();
  const list = (hits.get(key) || []).filter((t) => now - t < windowMs);
  if (list.length >= limit) {
    hits.set(key, list);
    return false;
  }
  list.push(now);
  hits.set(key, list);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => now - t < windowMs)) hits.delete(k);
  return true;
}

export function _resetReaderForTests() {
  cache.clear();
  cacheBytes = 0;
  hits.clear();
}
