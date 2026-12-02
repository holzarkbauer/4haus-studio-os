import React, { useState } from 'react';
import { Loader2, Search } from 'lucide-react';
import { ui } from '../../ui/tokens';

// CRM → Saldos: mientras Mercado Pago no esté conectado, José confirma el pago y aquí le agrega
// el plan a la persona escribiendo su correo de Google.

type T = (es: string, en: string) => string;

interface Status {
  left: number;
  freeLeft: number;
  maquetas: number;
  descargas: number;
  freePromptsLeft: number;
  everPaid: boolean;
}
interface Purchase {
  pack: string;
  at: string;
  by: string;
}

const PACKS: { id: string; es: string; en: string }[] = [
  { id: 'pack-inicial', es: 'Pack Inicial · 7 USD · 7 maquetas + 2 descargas', en: 'Starter Pack · 7 USD · 7 mockups + 2 downloads' },
  { id: 'plan-creador', es: 'Plan Creador · 27 USD · 30 maquetas + 10 descargas', en: 'Creator Plan · 27 USD · 30 mockups + 10 downloads' },
  { id: 'comunidad', es: 'Comunidad (1 mes) · 47 USD · 15 maquetas + 5 descargas', en: 'Community (1 month) · 47 USD · 15 mockups + 5 downloads' },
];

export function WalletsView({ isDark, t }: { isDark: boolean; t: T }) {
  const s = ui(isDark);
  const [email, setEmail] = useState('');
  const [pack, setPack] = useState(PACKS[0].id);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [found, setFound] = useState<{ email: string; status: Status; purchases: Purchase[] } | null>(null);

  async function call(method: 'GET' | 'POST') {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res =
        method === 'GET'
          ? await fetch(`/api/studio/admin/wallet?email=${encodeURIComponent(email.trim())}`)
          : await fetch('/api/studio/admin/wallet/grant', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: email.trim(), pack }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error((data as any).error || t('No pude completar la acción.', 'Could not complete the action.'));
      setFound({ email: (data as any).email, status: (data as any).status, purchases: (data as any).purchases || [] });
      if (method === 'POST') setNotice(t('Listo: saldo agregado.', 'Done: balance added.'));
    } catch (e) {
      setFound(null);
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function grant() {
    const label = PACKS.find((p) => p.id === pack)?.es || pack;
    if (!window.confirm(t(`¿Confirmas que ${email.trim()} pagó y quieres agregarle "${label}"?`, `Confirm ${email.trim()} paid and add "${label}"?`))) return;
    await call('POST');
  }

  return (
    <div className="space-y-5 max-w-2xl">
      <div>
        <h2 className={s.heading}>{t('Saldos de creadores', 'Creator balances')}</h2>
        <p className={`text-sm ${s.muted}`}>
          {t('Cuando confirmes un pago, escribe el correo de Google de la persona y agrégale su plan. Debe haber entrado al menos una vez a 4haus Studio.', 'When you confirm a payment, enter the person’s Google email and add their plan. They must have signed in to 4haus Studio at least once.')}
        </p>
      </div>

      <form
        className={`${s.card} p-4 space-y-3`}
        onSubmit={(e) => {
          e.preventDefault();
          if (email.trim()) call('GET');
        }}
      >
        <label className="block text-xs space-y-1">
          <span className={s.muted}>{t('Correo de Google', 'Google email')}</span>
          <div className="flex gap-2">
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nombre@gmail.com" className={`${s.input} flex-1`} />
            <button type="submit" disabled={busy || !email.trim()} className={s.secondaryButton}>
              {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />} {t('Buscar', 'Find')}
            </button>
          </div>
        </label>
      </form>

      {error && <p className="text-sm text-red-600" role="alert">{error}</p>}
      {notice && <p className="text-sm text-emerald-700" role="status">{notice}</p>}

      {found && (
        <div className={`${s.card} p-4 space-y-4`}>
          <p className={`text-sm font-semibold ${isDark ? 'text-white' : 'text-[#1D1D1F]'}`}>{found.email}</p>
          <dl className="grid grid-cols-3 gap-3 text-sm">
            <div>
              <dt className={s.faint}>{t('Maquetas', 'Mockups')}</dt>
              <dd className="text-xl font-semibold">{found.status.left}</dd>
            </div>
            <div>
              <dt className={s.faint}>{t('Descargas', 'Downloads')}</dt>
              <dd className="text-xl font-semibold">{found.status.descargas}</dd>
            </div>
            <div>
              <dt className={s.faint}>{t('Prompts gratis', 'Free prompts')}</dt>
              <dd className="text-xl font-semibold">{found.status.freePromptsLeft}</dd>
            </div>
          </dl>
          <div className="flex flex-wrap items-end gap-2">
            <label className="block text-xs space-y-1 flex-1 min-w-[240px]">
              <span className={s.muted}>{t('Plan pagado', 'Paid plan')}</span>
              <select value={pack} onChange={(e) => setPack(e.target.value)} className={s.input}>
                {PACKS.map((p) => (
                  <option key={p.id} value={p.id}>{t(p.es, p.en)}</option>
                ))}
              </select>
            </label>
            <button type="button" onClick={grant} disabled={busy} className={s.primaryButton}>
              {t('Agregar saldo', 'Add balance')}
            </button>
          </div>
          {found.purchases.length > 0 && (
            <div>
              <p className={`text-xs font-semibold ${s.muted}`}>{t('Historial', 'History')}</p>
              <ul className={`mt-1 space-y-1 text-xs ${s.muted}`}>
                {[...found.purchases].reverse().map((p) => (
                  <li key={p.at}>
                    {new Date(p.at).toLocaleString('es-PE')} · {p.pack} · {p.by}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
