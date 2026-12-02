import React from 'react';
import { Play, ExternalLink } from 'lucide-react';
import { LEARN, OFFER } from '../sales/offer';

// Zona Aprender: solo videos reales publicados en YouTube (lista en sales/offer.ts).
export function LearnVideos({ isDark, isEn }: { isDark: boolean; isEn: boolean }) {
  const t = (es: string, en: string) => (isEn ? en : es);
  const l = isEn ? 'en' : 'es';
  const videos = [
    ...(OFFER.tutorialUrl ? [{ title: { es: 'Cómo usar 4haus Studio', en: 'How to use 4haus Studio' }, url: OFFER.tutorialUrl, minutes: undefined as number | undefined }] : []),
    ...LEARN,
  ];
  const card = isDark ? 'bg-[#1D1D1F] border-white/10' : 'bg-white border-black/[0.08]';
  const muted = isDark ? 'text-zinc-400' : 'text-zinc-600';
  const strong = isDark ? 'text-white' : 'text-zinc-900';

  if (videos.length === 0) {
    return (
      <div className={`rounded-2xl border p-6 ${card}`}>
        <p className={`text-base font-semibold ${strong}`}>{t('Tutoriales: próximamente', 'Tutorials: coming soon')}</p>
        <p className={`mt-1 text-sm ${muted}`}>
          {t(
            'Estamos grabando los videos paso a paso: cómo crear tu web 3D, cómo usar los prompts en Google AI Studio y cómo ofrecerla a un negocio. Aparecerán aquí.',
            'We are recording step-by-step videos: creating your 3D website, using the prompts in Google AI Studio and offering it to a business. They will show up here.'
          )}
        </p>
      </div>
    );
  }

  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {videos.map((v) => (
        <li key={v.url}>
          <a href={v.url} target="_blank" rel="noopener noreferrer" className={`flex items-center gap-3 rounded-2xl border p-4 transition-colors hover:border-current ${card}`}>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#E5383B] text-white">
              <Play className="h-4 w-4" fill="currentColor" />
            </span>
            <span className="min-w-0 flex-1">
              <span className={`block text-sm font-semibold ${strong}`}>{v.title[l]}</span>
              {v.minutes ? <span className={`text-xs ${muted}`}>{v.minutes} min</span> : null}
            </span>
            <ExternalLink className={`h-4 w-4 ${muted}`} />
          </a>
        </li>
      ))}
    </ul>
  );
}
