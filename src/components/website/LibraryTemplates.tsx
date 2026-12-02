import React, { useEffect, useState } from 'react';
import { ArrowRight, Check, Copy, Download, ExternalLink, Loader2, Sparkles, X } from 'lucide-react';
import { ui } from '../../ui/tokens';
import type { StudioTemplateCard } from './WebComposer';

// Estilos que el equipo de 4haus agrega desde el CRM.
// - "Usar este estilo" abre "Crear web" con ese estilo ya elegido (la IA lo adapta).
// - "Descargar prompt" entrega el prompt para construir la web en Google AI Studio:
//   7 gratis por cuenta; los premium y los siguientes se pagan con descargas del saldo.

const CATEGORY: Record<string, [string, string]> = {
  portada: ['Portada', 'Hero'],
  fondo: ['Fondo animado', 'Animated background'],
  seccion: ['Sección', 'Section'],
  'web-completa': ['Web completa', 'Full website'],
};

interface Mine {
  unlocked: string[];
  freeLeft: number;
  freeTotal: number;
  descargas: number;
  unlimited: boolean;
}

export function LibraryTemplates({ isDark, isEn, onUse, onOpenPlans }: { isDark: boolean; isEn: boolean; onUse: (templateId: string) => void; onOpenPlans?: () => void }) {
  const s = ui(isDark);
  const t = (es: string, en: string) => (isEn ? en : es);
  const [items, setItems] = useState<StudioTemplateCard[] | null>(null);
  const [mine, setMine] = useState<Mine | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<{ id: string; text: string; upgrade: boolean } | null>(null);
  const [open, setOpen] = useState<{ name: string; prompt: string } | null>(null);
  const [copied, setCopied] = useState(false);

  function load() {
    fetch('/api/studio/templates')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        setItems(Array.isArray(d?.templates) ? d.templates : []);
        setMine(d?.mine || null);
      })
      .catch(() => setItems([]));
  }
  useEffect(load, []);

  async function getPrompt(tp: StudioTemplateCard) {
    setBusy(tp.id);
    setError(null);
    try {
      const res = await fetch(`/api/studio/templates/${tp.id}/prompt`, { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError({ id: tp.id, text: String((data as any).error || t('No pude descargar el prompt.', 'Could not download the prompt.')), upgrade: res.status === 402 });
        return;
      }
      setOpen({ name: String((data as any).name), prompt: String((data as any).prompt) });
      setCopied(false);
      load();
    } finally {
      setBusy(null);
    }
  }

  function saveFile() {
    if (!open) return;
    const url = URL.createObjectURL(new Blob([open.prompt], { type: 'text/plain;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `prompt-${open.name.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'plantilla'}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function copy() {
    if (!open) return;
    try {
      await navigator.clipboard.writeText(open.prompt);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  if (!items || items.length === 0) return null;

  const priceLabel = (tp: StudioTemplateCard) => {
    if (mine?.unlocked.includes(tp.id)) return t('Ya es tuyo', 'Already yours');
    if (tp.price) return t(`${tp.price} descarga(s)`, `${tp.price} download(s)`);
    return t('Gratis', 'Free');
  };

  return (
    <div className="max-w-6xl mx-auto w-full space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-zinc-900'}`}>{t('Estilos 3D', '3D styles')}</h3>
          <p className={`text-sm ${s.muted}`}>{t('Úsalo aquí con IA, o descarga su prompt y construye la web en Google AI Studio.', 'Use it here with AI, or download its prompt and build the site in Google AI Studio.')}</p>
        </div>
        {mine && !mine.unlimited && (
          <p className={`text-xs ${s.faint}`}>
            {t(`Prompts gratis: ${mine.freeLeft} de ${mine.freeTotal} · Descargas: ${mine.descargas}`, `Free prompts: ${mine.freeLeft} of ${mine.freeTotal} · Downloads: ${mine.descargas}`)}
          </p>
        )}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {items.map((tp) => (
          <article key={tp.id} className={`${s.card} overflow-hidden flex flex-col`}>
            <div className={`aspect-[16/10] ${isDark ? 'bg-white/5' : 'bg-black/[0.04]'} flex items-center justify-center`}>
              {tp.preview ? <img src={tp.preview} alt={tp.name} className="w-full h-full object-cover" loading="lazy" /> : <Sparkles className={`w-6 h-6 ${s.faint}`} />}
            </div>
            <div className="p-4 flex-1 flex flex-col gap-2">
              <span className={`text-[11px] ${s.faint}`}>
                {(CATEGORY[tp.category] || CATEGORY.portada)[isEn ? 1 : 0]}
                {tp.hasPrompt ? ` · ${t('prompt', 'prompt')}: ${priceLabel(tp)}` : ''}
              </span>
              <h4 className={`text-sm font-semibold ${isDark ? 'text-white' : 'text-zinc-900'}`}>{tp.name}</h4>
              {tp.description && <p className={`text-xs ${s.muted}`}>{tp.description}</p>}
              <div className="mt-auto flex flex-wrap gap-2 pt-1">
                <button type="button" onClick={() => onUse(tp.id)} className={s.primaryButton}>
                  {t('Usar este estilo', 'Use this style')} <ArrowRight className="w-3.5 h-3.5" />
                </button>
                {tp.hasPrompt && (
                  <button type="button" onClick={() => getPrompt(tp)} disabled={busy === tp.id} className={s.secondaryButton}>
                    {busy === tp.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                    {t('Descargar prompt', 'Download prompt')}
                  </button>
                )}
              </div>
              {error?.id === tp.id && (
                <div className="space-y-2 pt-1" role="alert">
                  <p className="text-xs text-red-600">{error.text}</p>
                  {error.upgrade && onOpenPlans && (
                    <button type="button" onClick={onOpenPlans} className={s.secondaryButton}>
                      {t('Ver planes', 'See plans')}
                    </button>
                  )}
                </div>
              )}
            </div>
          </article>
        ))}
      </div>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setOpen(null)}>
          <div role="dialog" aria-modal="true" aria-labelledby="prompt-title" onClick={(e) => e.stopPropagation()} className="flex max-h-[88vh] w-full max-w-2xl flex-col rounded-3xl bg-white p-6 text-left text-zinc-900 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 id="prompt-title" className="text-lg font-semibold">{t(`Prompt: ${open.name}`, `Prompt: ${open.name}`)}</h3>
                <p className="text-sm text-zinc-600">{t('Cópialo, ábrelo en Google AI Studio y cambia los datos por los del negocio.', 'Copy it, open Google AI Studio and replace the details with the business’s.')}</p>
              </div>
              <button type="button" onClick={() => setOpen(null)} aria-label={t('Cerrar', 'Close')} className="rounded-full p-2 hover:bg-zinc-100 cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>
            <pre className="mt-4 flex-1 overflow-auto whitespace-pre-wrap rounded-2xl bg-zinc-50 p-4 text-xs leading-relaxed">{open.prompt}</pre>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" onClick={copy} className="inline-flex items-center gap-1.5 rounded-full bg-zinc-900 px-4 py-2.5 text-sm font-semibold text-white cursor-pointer">
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied ? t('Copiado', 'Copied') : t('Copiar prompt', 'Copy prompt')}
              </button>
              <button type="button" onClick={saveFile} className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 px-4 py-2.5 text-sm font-semibold cursor-pointer">
                <Download className="h-4 w-4" /> {t('Guardar como archivo', 'Save as file')}
              </button>
              <a href="https://aistudio.google.com" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 px-4 py-2.5 text-sm font-semibold">
                {t('Abrir Google AI Studio', 'Open Google AI Studio')} <ExternalLink className="h-4 w-4" />
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
