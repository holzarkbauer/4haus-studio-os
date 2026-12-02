import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { Language } from '../types';
import { LearnVideos } from './website/LearnVideos';

interface TutorialsModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: Language;
}

// Tutoriales reales de la zona Aprender (lista en sales/offer.ts). Sin videos inventados.
export function TutorialsModal({ isOpen, onClose, lang }: TutorialsModalProps) {
  const isEn = lang === 'en';

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="tut-title" onClick={(e) => e.stopPropagation()} className="w-full max-w-2xl rounded-3xl bg-white p-6 text-left shadow-2xl sm:p-8">
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h3 id="tut-title" className="text-xl font-semibold text-zinc-900">{isEn ? 'Tutorials' : 'Tutoriales'}</h3>
            <p className="text-sm text-zinc-600">{isEn ? 'Step-by-step videos to create and sell 3D websites.' : 'Videos paso a paso para crear y vender webs 3D.'}</p>
          </div>
          <button type="button" onClick={onClose} aria-label={isEn ? 'Close' : 'Cerrar'} className="rounded-full p-2 text-zinc-500 hover:bg-zinc-100 cursor-pointer">
            <X className="h-5 w-5" />
          </button>
        </div>
        <LearnVideos isDark={false} isEn={isEn} />
      </div>
    </div>
  );
}
