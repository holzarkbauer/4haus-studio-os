import React, { useEffect, useState } from 'react';
import { X, Check, ArrowLeft } from 'lucide-react';
import { Language } from '../types';
import { PLANS, type PlanId } from './sales/offer';
import { CheckoutCard } from './sales/SalesParts';

interface PlansModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: Language;
}

// Los mismos planes que la página de ventas (sales/offer.ts) y el servidor (siteCredits.ts).
export function PlansModal({ isOpen, onClose, lang }: PlansModalProps) {
  const l = lang === 'en' ? 'en' : 'es';
  const t = (es: string, en: string) => (l === 'en' ? en : es);
  const [chosen, setChosen] = useState<PlanId | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setChosen(null);
      return;
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="plans-title"
        onClick={(e) => e.stopPropagation()}
        className="sales relative flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl bg-white text-left text-[#161616] shadow-2xl"
      >
        <div className="flex items-center justify-between gap-4 border-b border-[#ececee] px-6 py-5 sm:px-8">
          <div className="flex items-center gap-3">
            {chosen && (
              <button type="button" onClick={() => setChosen(null)} aria-label={t('Volver a los planes', 'Back to plans')} className="rounded-full p-2 hover:bg-[#f3f3f4] cursor-pointer">
                <ArrowLeft className="h-5 w-5" />
              </button>
            )}
            <div>
              <h3 id="plans-title" className="s-display text-xl font-semibold sm:text-2xl">{t('Elige cómo seguir', 'Choose how to continue')}</h3>
              <p className="text-sm text-[#5c5c62]">{t('Pagos únicos, salvo la Comunidad. Lo que cobras a tus clientes es 100% tuyo.', 'One-time payments, except the Community. What you charge clients is 100% yours.')}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label={t('Cerrar', 'Close')} className="rounded-full p-2.5 hover:bg-[#f3f3f4] cursor-pointer">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-5 sm:p-8">
          {chosen ? (
            <div className="mx-auto max-w-md">
              <CheckoutCard lang={l} id="plans-checkout" planId={chosen} />
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {PLANS.map((p) => {
                const featured = p.id === 'pack-inicial';
                return (
                  <article key={p.id} className={`flex flex-col rounded-2xl border p-5 ${featured ? 'border-[#E5383B]' : 'border-[#ececee]'}`}>
                    <h4 className="text-lg font-semibold">{p.name[l]}</h4>
                    <p className="s-display mt-3 text-3xl font-bold">{p.price} USD</p>
                    <p className="text-xs text-[#5c5c62]">{p.note[l]}</p>
                    <ul className="mt-5 flex-1 space-y-2 text-sm text-[#3a3a3f]">
                      {p.items.map((it) => (
                        <li key={it.es} className="flex gap-2">
                          <Check className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2.5} />
                          {it[l]}
                        </li>
                      ))}
                    </ul>
                    {p.price > 0 ? (
                      <button
                        type="button"
                        onClick={() => setChosen(p.id)}
                        className={`mt-6 w-full rounded-full py-3 text-sm font-semibold cursor-pointer ${featured ? 'bg-[#E5383B] text-white hover:brightness-95' : 'bg-[#161616] text-white hover:bg-black'}`}
                      >
                        {t(`Elegir ${p.name.es}`, `Choose ${p.name.en}`)}
                      </button>
                    ) : (
                      <p className="mt-6 py-3 text-center text-sm text-[#5c5c62]">{t('Ya lo tienes al entrar', 'Included when you sign in')}</p>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
