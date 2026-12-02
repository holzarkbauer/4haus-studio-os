// Saldo de cada usuario: maquetas (webs creadas con IA) y descargas.
//
// Planes (pago único hasta agotar el saldo, salvo la Comunidad que es mensual):
//   - Gratis:        1 maqueta con IA (con marca de agua) + 7 prompts de plantillas.
//   - Pack Inicial:  7 USD  → 7 maquetas + 2 descargas de webs finales.
//   - Plan Creador:  27 USD → 30 maquetas + 10 descargas.
//   - Comunidad:     47 USD al mes → 15 maquetas + 5 descargas cada mes, más las clases.
//
// Una web básica o completa usa 1 maqueta; una avanzada usa 2 (gasta más IA).
// Una descarga sirve para bajar una web final (sin marca de agua) o un prompt premium.
//
// Mientras Mercado Pago no esté conectado, José agrega el saldo a mano desde su panel cuando
// confirma un pago (POST /api/studio/admin/wallet/grant).
//
// Freno de dinero de lo gratis (TRIAL_MAX_USD, 0,50 USD por defecto): quien no ha pagado nunca
// no puede gastar en IA más que eso. Los administradores (ADMIN_UIDS) no gastan saldo; siguen
// contando contra el tope diario de la plataforma.
import type { Express, Request, Response } from 'express';
import { loadServerDoc, saveServerDoc } from './storage.ts';
import { isAdmin } from './crm.ts';
import { findUidByEmail, emailOf } from './userDirectory.ts';

export type SiteLevel = 'basica' | 'completa' | 'avanzada';

export const LEVELS: Record<SiteLevel, { credits: number; firstTokens: number; maxTokens: number; label: string }> = {
  basica: { credits: 1, firstTokens: 12000, maxTokens: 16000, label: 'Básica' },
  completa: { credits: 1, firstTokens: 20000, maxTokens: 28000, label: 'Completa' },
  avanzada: { credits: 2, firstTokens: 30000, maxTokens: 40000, label: 'Avanzada' },
};

export function parseLevel(v: unknown): SiteLevel {
  return v === 'basica' || v === 'avanzada' ? v : 'completa';
}

export const PACKS = {
  'pack-inicial': { label: 'Pack Inicial', priceUsd: 7, maquetas: 7, descargas: 2, monthly: false },
  'plan-creador': { label: 'Plan Creador', priceUsd: 27, maquetas: 30, descargas: 10, monthly: false },
  comunidad: { label: 'Comunidad (1 mes)', priceUsd: 47, maquetas: 15, descargas: 5, monthly: true },
} as const;
export type PackId = keyof typeof PACKS;

const FREE_MAQUETAS = () => Number(process.env.FREE_MAQUETAS || 1);
export const FREE_PROMPTS = () => Number(process.env.FREE_PROMPTS || 7);
const FREE_MAX_USD = () => Number(process.env.TRIAL_MAX_USD || 0.5);

interface Purchase {
  pack: PackId;
  at: string;
  by: string;
}

interface Wallet {
  startedAt: string | null;
  /** Maquetas gratis usadas. */
  used: number;
  /** Gasto de IA mientras no ha pagado (freno de lo gratis). */
  spentUsd: number;
  maquetas: number;
  descargas: number;
  /** Plantillas cuyo prompt ya desbloqueó (no se cobra dos veces). */
  prompts: string[];
  freePromptsUsed: number;
  purchases: Purchase[];
}

const wallets = new Map<string, Wallet>();

async function walletFor(uid: string): Promise<Wallet> {
  const cached = wallets.get(uid);
  if (cached) return cached;
  const s = (await loadServerDoc<Partial<Wallet>>(`siteCredits-${uid}`)) || {};
  const w: Wallet = {
    startedAt: s.startedAt || null,
    used: Number(s.used) || 0,
    spentUsd: Number(s.spentUsd) || 0,
    maquetas: Number(s.maquetas) || 0,
    descargas: Number(s.descargas) || 0,
    prompts: Array.isArray(s.prompts) ? s.prompts.map(String) : [],
    freePromptsUsed: Number(s.freePromptsUsed) || 0,
    purchases: Array.isArray(s.purchases) ? (s.purchases as Purchase[]) : [],
  };
  wallets.set(uid, w);
  return w;
}

function save(uid: string, w: Wallet) {
  saveServerDoc(`siteCredits-${uid}`, { ...w, updatedAt: new Date().toISOString() } as unknown as Record<string, unknown>);
}

const everPaid = (w: Wallet) => w.purchases.length > 0;
const freeLeft = (w: Wallet) => (!everPaid(w) && w.spentUsd >= FREE_MAX_USD() ? 0 : Math.max(0, FREE_MAQUETAS() - w.used));

export interface CreditStatus {
  unlimited: boolean;
  /** Maquetas que puede usar ahora (gratis + pagadas). */
  left: number;
  freeLeft: number;
  freeTotal: number;
  maquetas: number;
  descargas: number;
  freePromptsLeft: number;
  freePromptsTotal: number;
  everPaid: boolean;
  /** Se alcanzó el freno de dinero de lo gratis. */
  overBudget: boolean;
}

export async function creditStatus(uid: string, unlimited: boolean): Promise<CreditStatus> {
  const base = { freeTotal: FREE_MAQUETAS(), freePromptsTotal: FREE_PROMPTS() };
  if (unlimited) {
    return { ...base, unlimited: true, left: 0, freeLeft: 0, maquetas: 0, descargas: 0, freePromptsLeft: 0, everPaid: true, overBudget: false };
  }
  const w = await walletFor(uid);
  const free = freeLeft(w);
  return {
    ...base,
    unlimited: false,
    left: free + w.maquetas,
    freeLeft: free,
    maquetas: w.maquetas,
    descargas: w.descargas,
    freePromptsLeft: Math.max(0, FREE_PROMPTS() - w.freePromptsUsed),
    everPaid: everPaid(w),
    overBudget: !everPaid(w) && w.spentUsd >= FREE_MAX_USD(),
  };
}

const NO_MAQUETAS_FREE = 'Usaste tu maqueta gratis. Con el Pack Inicial de 7 USD tienes 7 maquetas y 2 descargas de webs finales.';
const NO_MAQUETAS_PAID = 'Se te acabaron las maquetas. Renueva tu plan o únete a la Comunidad para seguir creando.';

/** Mensaje para mejorar el plan si no puede crear una web de este nivel; null si sí puede. */
export async function upgradeReason(uid: string, unlimited: boolean, level: SiteLevel): Promise<string | null> {
  const s = await creditStatus(uid, unlimited);
  if (s.unlimited) return null;
  const need = LEVELS[level].credits;
  if (s.left >= need) return null;
  if (s.left > 0) return `Te queda ${s.left} maqueta y una web avanzada usa ${need}. Elige el nivel básico o completo, o recarga tu saldo.`;
  return s.everPaid ? NO_MAQUETAS_PAID : NO_MAQUETAS_FREE;
}

/** Si puede pedir cambios con IA a sus webs; null si sí puede. */
export async function editBlockReason(uid: string, unlimited: boolean): Promise<string | null> {
  const s = await creditStatus(uid, unlimited);
  if (s.unlimited || s.everPaid || !s.overBudget) return null;
  return 'Usaste todo lo incluido gratis. Con el Pack Inicial de 7 USD sigues creando y ajustando tus webs.';
}

export interface Charge {
  free: number;
  paid: number;
}

/** Descuenta al empezar (primero lo gratis). Devuelve lo cobrado para poder devolverlo si falla. */
export async function chargeCredits(uid: string, unlimited: boolean, level: SiteLevel): Promise<Charge> {
  if (unlimited) return { free: 0, paid: 0 };
  const w = await walletFor(uid);
  if (!w.startedAt) w.startedAt = new Date().toISOString();
  let need = LEVELS[level].credits;
  const free = Math.min(need, freeLeft(w));
  need -= free;
  const paid = Math.min(need, w.maquetas);
  w.used += free;
  w.maquetas -= paid;
  save(uid, w);
  return { free, paid };
}

export async function refundCredits(uid: string, unlimited: boolean, charge: Charge | undefined) {
  if (unlimited || !charge) return;
  const w = await walletFor(uid);
  w.used = Math.max(0, w.used - charge.free);
  w.maquetas += charge.paid;
  save(uid, w);
}

/** Suma lo que costó en IA (webs y cambios) para el freno de lo gratis. */
export async function addCreditSpend(uid: string, unlimited: boolean, costUsd: number) {
  if (unlimited || !costUsd) return;
  const w = await walletFor(uid);
  w.spentUsd += costUsd;
  save(uid, w);
}

/** La maqueta hecha como visitante cuenta como su maqueta gratis al registrarse. */
export async function markGuestSampleClaimed(uid: string) {
  const w = await walletFor(uid);
  if (w.used >= FREE_MAQUETAS()) return;
  w.used = FREE_MAQUETAS();
  save(uid, w);
}

/** Usa 1 descarga para bajar una web final. false si no tiene descargas. */
export async function useDownload(uid: string): Promise<boolean> {
  const w = await walletFor(uid);
  if (w.descargas < 1) return false;
  w.descargas -= 1;
  save(uid, w);
  return true;
}

export type PromptUnlock = { ok: true; charged: 'ya-tenia' | 'gratis' | number } | { ok: false; error: string };

/**
 * Desbloquea el prompt de una plantilla.
 * price = 0: gratis mientras le queden prompts gratis; después cuesta 1 descarga.
 * price > 0: cuesta esa cantidad de descargas.
 */
export async function unlockPrompt(uid: string, unlimited: boolean, templateId: string, price: number): Promise<PromptUnlock> {
  if (unlimited) return { ok: true, charged: 'gratis' };
  const w = await walletFor(uid);
  if (w.prompts.includes(templateId)) return { ok: true, charged: 'ya-tenia' };
  if (price <= 0 && w.freePromptsUsed < FREE_PROMPTS()) {
    w.freePromptsUsed += 1;
    w.prompts.push(templateId);
    save(uid, w);
    return { ok: true, charged: 'gratis' };
  }
  const cost = Math.max(1, Math.round(price));
  if (w.descargas < cost) {
    return {
      ok: false,
      error: everPaid(w)
        ? `Este prompt cuesta ${cost} descarga(s) y te quedan ${w.descargas}. Renueva tu plan o únete a la Comunidad.`
        : price > 0
          ? `Este prompt es premium (${cost} descarga(s)). Con el Plan Creador de 27 USD tienes 10 descargas.`
          : `Ya usaste tus ${FREE_PROMPTS()} prompts gratis. Con el Plan Creador de 27 USD tienes 10 descargas.`,
    };
  }
  w.descargas -= cost;
  w.prompts.push(templateId);
  save(uid, w);
  return { ok: true, charged: cost };
}

export async function unlockedPrompts(uid: string): Promise<string[]> {
  return [...(await walletFor(uid)).prompts];
}

async function grantPack(uid: string, pack: PackId, by: string) {
  const w = await walletFor(uid);
  const p = PACKS[pack];
  w.maquetas += p.maquetas;
  w.descargas += p.descargas;
  w.purchases.push({ pack, at: new Date().toISOString(), by });
  save(uid, w);
}

/** Panel de José: ver y recargar el saldo de un usuario por su correo. */
export function registerWalletRoutes(app: Express) {
  const findUser = async (req: Request) => {
    const email = String(req.query.email || req.body?.email || '').trim().toLowerCase();
    const uid = email ? await findUidByEmail(email) : null;
    return { email, uid };
  };

  app.get('/api/studio/admin/wallet', async (req: Request, res: Response) => {
    if (!isAdmin(req)) return res.status(403).json({ error: 'Solo para el equipo de 4haus.' });
    const { email, uid } = await findUser(req);
    if (!email) return res.status(400).json({ error: 'Escribe el correo de la persona.' });
    if (!uid) return res.status(404).json({ error: 'No encontré ese correo. La persona debe entrar al menos una vez a 4haus Studio con Google.' });
    const w = await walletFor(uid);
    res.json({ email, uid, status: await creditStatus(uid, false), purchases: w.purchases, packs: PACKS });
  });

  app.post('/api/studio/admin/wallet/grant', async (req: Request, res: Response) => {
    if (!isAdmin(req)) return res.status(403).json({ error: 'Solo para el equipo de 4haus.' });
    const pack = String(req.body?.pack || '') as PackId;
    if (!(pack in PACKS)) return res.status(400).json({ error: 'Elige un plan válido.' });
    const { email, uid } = await findUser(req);
    if (!uid) return res.status(404).json({ error: 'No encontré ese correo. La persona debe entrar al menos una vez a 4haus Studio con Google.' });
    await grantPack(uid, pack, emailOf(req.auth?.uid || '') || req.auth?.uid || 'admin');
    const w = await walletFor(uid);
    res.json({ email, uid, status: await creditStatus(uid, false), purchases: w.purchases });
  });
}

/** Para las pruebas automáticas. */
export function _resetCreditsForTests() {
  wallets.clear();
}
