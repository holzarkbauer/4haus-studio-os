// Rutas del add-on de Voces (/api/voces/*). Aislado: no usa ni modifica datos de otras partes.
// Solo usuarios reales de Firebase Auth; los visitantes anon_… reciben 401.
import type { Express, Request, Response, NextFunction } from 'express';
import {
  assertRealUid,
  debitVoiceChars,
  ensureVoiceWallet,
  getVoice,
  getVoiceWallet,
  hasVoiceAccess,
  InsufficientCharsError,
  listUserVoiceAccess,
  listVoiceCatalog,
  logVoiceUsage,
  seedVoiceCatalog,
  voiceStorageMode,
  VoiceAuthError,
} from './voiceStore.ts';
import { VOICE_RECIPES } from './voiceRecipes.ts';
import { synthesizeSpeech, ttsProviderName } from './ttsProvider.ts';
import {
  allowRequest,
  audioCacheKey,
  cacheGet,
  cacheSet,
  countChars,
  READER_BLOCK_MAX,
  READER_BLOCK_MIN,
  READER_TEXT_MAX,
  splitIntoBlocks,
} from './voiceReader.ts';

/** Exige sesión real de Firebase. Deja el uid verificado en res.locals.voiceUid. */
export function requireVoiceUser(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.auth?.verified) throw new VoiceAuthError();
    res.locals.voiceUid = assertRealUid(req.auth.uid);
    next();
  } catch (err) {
    const e = err as VoiceAuthError;
    res.status(e.status || 401).json({ error: e.message, authRequired: true });
  }
}

let seeded: Promise<unknown> | null = null;
function ensureSeeded() {
  if (!seeded) {
    seeded = seedVoiceCatalog(VOICE_RECIPES).catch((err) => {
      seeded = null; // se reintenta en la próxima petición
      throw err;
    });
  }
  return seeded;
}

// Si llegan dos pedidos iguales a la vez, el segundo espera el audio del primero (y no se cobra).
const inflight = new Map<string, Promise<Buffer>>();

const EXPOSED = 'X-Chars-Used, X-Chars-Remaining, X-Cache';

export function registerVocesRoutes(app: Express) {
  // Carga inicial del catálogo al arrancar (idempotente; si falla, se reintenta al pedirlo).
  void ensureSeeded().catch((err) => console.error('[voces] No se pudo cargar el catálogo:', (err as Error).message));

  // Temporal: comprobar que las 10 voces están cargadas.
  app.get('/api/voces/catalog', requireVoiceUser, async (_req: Request, res: Response) => {
    try {
      await ensureSeeded();
      const voices = await listVoiceCatalog();
      res.json({ count: voices.length, storage: voiceStorageMode(), provider: ttsProviderName(), voices });
    } catch (err) {
      console.error('[voces] catálogo:', (err as Error).message);
      res.status(500).json({ error: 'No se pudo leer el catálogo de voces.' });
    }
  });

  // Estado de cuenta: saldo, voces (con desbloqueadas) y límites del lector.
  // La primera vez crea la billetera con el saldo de regalo y la voz de bienvenida.
  app.get('/api/voces/state', requireVoiceUser, async (_req: Request, res: Response) => {
    const uid = res.locals.voiceUid as string;
    try {
      await ensureSeeded();
      const { wallet, created } = await ensureVoiceWallet(uid);
      const [voices, unlocked] = await Promise.all([listVoiceCatalog(), listUserVoiceAccess(uid)]);
      const open = new Set(unlocked);
      res.json({
        char_balance: wallet.char_balance,
        welcome: created,
        voices: voices.map((v) => ({
          id: v.id,
          name: v.name,
          use_case: v.use_case,
          sample_url: v.sample_url,
          unlocked: open.has(v.id),
        })),
        reader: { block_min: READER_BLOCK_MIN, block_max: READER_BLOCK_MAX, text_max: READER_TEXT_MAX },
      });
    } catch (err) {
      console.error('[voces] estado:', (err as Error).message);
      res.status(500).json({ error: 'No se pudo leer tu cuenta de Voces.' });
    }
  });

  // Divide un texto largo en bloques (no cuesta nada).
  app.post('/api/voces/reader/blocks', requireVoiceUser, (req: Request, res: Response) => {
    const text = String(req.body?.text || '');
    if (!text.trim()) return res.status(400).json({ error: 'Escribe o pega un texto.' });
    if (countChars(text) > READER_TEXT_MAX) return res.status(400).json({ error: `El texto es muy largo (máximo ${READER_TEXT_MAX.toLocaleString('es')} caracteres por vez).` });
    const blocks = splitIntoBlocks(text);
    res.json({ blocks: blocks.map((t) => ({ text: t, chars: countChars(t) })), total_chars: blocks.reduce((n, b) => n + countChars(b), 0) });
  });

  // Convierte un bloque en audio. Cobra solo si el audio no estaba en caché.
  app.post('/api/voces/reader/speak', requireVoiceUser, async (req: Request, res: Response) => {
    const uid = res.locals.voiceUid as string;
    res.setHeader('Access-Control-Expose-Headers', EXPOSED);
    if (!allowRequest(`reader:${uid}`)) return res.status(429).json({ error: 'Demasiadas peticiones seguidas. Espera un minuto.' });

    const voiceId = String(req.body?.voice_id || '');
    const text = String(req.body?.text || '').trim();
    const chars = countChars(text);
    if (!text) return res.status(400).json({ error: 'El bloque está vacío.' });
    if (chars > READER_BLOCK_MAX) return res.status(400).json({ error: `Cada bloque puede tener hasta ${READER_BLOCK_MAX} caracteres.` });

    try {
      await ensureSeeded();
      const voice = /^[a-z0-9_]{1,64}$/.test(voiceId) ? await getVoice(voiceId) : null;
      if (!voice || !voice.is_active) return res.status(404).json({ error: 'Esa voz no existe.' });
      await ensureVoiceWallet(uid);
      if (!(await hasVoiceAccess(uid, voice.id))) return res.status(403).json({ error: 'Esta voz está bloqueada para tu cuenta.', locked: true });

      const provider = ttsProviderName();
      const key = audioCacheKey({ voiceId: voice.id, provider, providerVoice: voice.provider_voice, stylePrompt: voice.style_prompt, speed: voice.speed, text });

      // 1) Caché o pedido igual en curso: no se cobra.
      let audio = cacheGet(key);
      if (!audio && inflight.has(key)) audio = await inflight.get(key)!.catch(() => null);
      if (audio) {
        const w = await getVoiceWallet(uid);
        await logVoiceUsage({ uid, voice_id: voice.id, channel: 'reader', chars, cached: true });
        res.setHeader('Content-Type', 'audio/mpeg');
        res.setHeader('X-Chars-Used', '0');
        res.setHeader('X-Chars-Remaining', String(w.char_balance));
        res.setHeader('X-Cache', 'HIT');
        return res.send(audio);
      }

      // 2) Revisa saldo antes de generar (para no gastar en el proveedor si no alcanza).
      const before = await getVoiceWallet(uid);
      if (before.char_balance < chars) {
        return res.status(402).json({ error: `Saldo insuficiente: este bloque usa ${chars} caracteres y tienes ${before.char_balance}.`, needed: chars, balance: before.char_balance });
      }

      // 3) Genera. Si el proveedor falla, no se cobra nada.
      const job = synthesizeSpeech({ text, providerVoice: voice.provider_voice, stylePrompt: voice.style_prompt, speed: voice.speed }).then((r) => r.audio);
      inflight.set(key, job);
      let generated: Buffer;
      try {
        generated = await job;
      } catch (err) {
        console.error('[voces] proveedor de voz:', (err as Error).message);
        return res.status(502).json({ error: 'No se pudo generar el audio. No se descontó saldo; intenta de nuevo.' });
      } finally {
        inflight.delete(key);
      }

      // 4) Cobra de forma atómica. Si otro pedido gastó el saldo en el camino, no se entrega.
      let remaining: number;
      try {
        remaining = await debitVoiceChars(uid, chars);
      } catch (err) {
        if (err instanceof InsufficientCharsError) {
          return res.status(402).json({ error: err.message, needed: err.needed, balance: err.balance });
        }
        throw err;
      }
      cacheSet(key, generated);
      await logVoiceUsage({ uid, voice_id: voice.id, channel: 'reader', chars, cached: false });
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('X-Chars-Used', String(chars));
      res.setHeader('X-Chars-Remaining', String(remaining));
      res.setHeader('X-Cache', 'MISS');
      return res.send(generated);
    } catch (err) {
      console.error('[voces] lector:', (err as Error).message);
      return res.status(500).json({ error: 'No se pudo leer este bloque. Intenta de nuevo.' });
    }
  });
}
