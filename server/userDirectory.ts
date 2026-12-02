// Directorio correo → cuenta, para que José pueda recargar el saldo de alguien escribiendo su
// correo. Se llena solo: cada vez que una persona entra con Google, su token verificado trae el
// correo y aquí se guarda una vez.
import { loadServerDoc, saveServerDoc } from './storage.ts';

const DOC = 'userDirectory';
let byEmail: Record<string, string> | null = null;
let byUid: Record<string, string> = {};

async function load() {
  if (byEmail) return;
  const saved = (await loadServerDoc<{ emails?: Record<string, string> }>(DOC)) || {};
  byEmail = { ...(saved.emails || {}) };
  byUid = Object.fromEntries(Object.entries(byEmail).map(([e, u]) => [u, e]));
}

export async function rememberUser(uid: string, email: string | undefined) {
  const e = String(email || '').trim().toLowerCase();
  if (!uid || !e) return;
  await load();
  if (byEmail![e] === uid) return;
  byEmail![e] = uid;
  byUid[uid] = e;
  saveServerDoc(DOC, { emails: byEmail!, updatedAt: new Date().toISOString() });
}

export async function findUidByEmail(email: string): Promise<string | null> {
  await load();
  return byEmail![email.trim().toLowerCase()] || null;
}

export function emailOf(uid: string): string | null {
  return byUid[uid] || null;
}

export function _resetDirectoryForTests() {
  byEmail = null;
  byUid = {};
}
