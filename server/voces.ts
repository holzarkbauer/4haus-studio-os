// Rutas del add-on de Voces (/api/voces/*). Aislado: no usa ni modifica datos de otras partes.
// Solo usuarios reales de Firebase Auth; los visitantes anon_… reciben 401.
import type { Express, Request, Response, NextFunction } from 'express';
import { assertRealUid, listVoiceCatalog, seedVoiceCatalog, voiceStorageMode, VoiceAuthError } from './voiceStore.ts';
import { VOICE_RECIPES } from './voiceRecipes.ts';
import { ttsProviderName } from './ttsProvider.ts';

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
}
