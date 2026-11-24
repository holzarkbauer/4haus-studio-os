import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Pause, Play } from 'lucide-react';
import { LangSwitch, PreviewWindow } from './SalesParts';
import { FAQ, OFFER, SHOWCASE, TESTIMONIALS, type L } from './offer';

// Home de 4haus.us en estilo "Cinemática 4D": la casa de cristal de 4haus avanza cuadro a cuadro
// detrás de la página mientras haces scroll, con titulares grandes por capítulos y paneles de
// cristal encima. Diseñado para vender: cada bloque termina en una acción.

interface Props {
  lang: L;
  onSetLang: (l: L) => void;
  onOpenApp: () => void;
  onOpenBooking: () => void;
}

const FRAME_COUNT = 120;
const frameSrc = (i: number) => `/hero4d/f${String(i + 1).padStart(3, '0')}.jpg`;

function Arrow() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

function CineButton({ children, onClick, href, solid = false }: { children: React.ReactNode; onClick?: () => void; href?: string; solid?: boolean }) {
  const cls = `c-btn ${solid ? 'solid' : ''}`;
  const inner = (
    <>
      <span>{children}</span>
      <span><Arrow /></span>
    </>
  );
  return href ? <a href={href} className={cls}>{inner}</a> : <button type="button" onClick={onClick} className={cls}>{inner}</button>;
}

export function HomeSales({ lang, onSetLang, onOpenApp, onOpenBooking }: Props) {
  const t = (es: string, en: string) => (lang === 'en' ? en : es);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const trackRef = useRef<HTMLElement>(null);
  const [progress, setProgress] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [navSolid, setNavSolid] = useState(false);
  const [preview, setPreview] = useState<{ title: string; src: string } | null>(null);
  const [openFaq, setOpenFaq] = useState(0);
  const [business, setBusiness] = useState('');
  const [demoError, setDemoError] = useState('');

  // Demostración en vivo: escribe el negocio y entra a 4haus Studio con la maqueta ya creándose.
  const startDemo = (e: React.FormEvent) => {
    e.preventDefault();
    const b = business.trim();
    if (b.length < 3) {
      setDemoError(t('Escribe qué negocio es, por ejemplo: pizzería en Miraflores.', 'Type the business, for example: pizzeria in Miami.'));
      return;
    }
    const brief = t(
      `Web para ${b}. Portada 3D llamativa, servicios, por qué elegirlos y botón de contacto por WhatsApp.`,
      `Website for ${b}. Striking 3D hero, services, why choose them and a WhatsApp contact button.`
    );
    try {
      sessionStorage.setItem('4haus_pending_brief', brief);
    } catch {
      /* sin almacenamiento: entra a la app y escribe ahí */
    }
    onOpenApp();
  };
  const playingRef = useRef(true);
  playingRef.current = playing;

  useEffect(() => {
    document.title = t('4haus Studio — Crea webs con IA y véndelas', '4haus Studio — Create websites with AI and sell them');
  }, [lang]);

  const chapters = [
    { a: t('Crea Y Vende', 'Create And Sell'), b: t('Webs Con IA', 'Websites With AI') },
    { a: t('Te Mostramos', 'We Show You'), b: t('A Quién Ofrecerla', 'Who To Offer It To') },
    { a: t('En Minutos,', 'In Minutes,'), b: t('Sin Programar', 'No Coding') },
    { a: t('Lo Que Cobras', 'What You Charge'), b: t('Es Tuyo', 'Is Yours') },
  ];
  const chapter = Math.min(chapters.length - 1, Math.floor(progress * chapters.length * 0.999));

  // La escena: secuencia de cuadros que avanza con el scroll (y sola, despacio, si nadie hace scroll).
  useEffect(() => {
    const canvas = canvasRef.current;
    const track = trackRef.current;
    if (!canvas || !track) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const imgs = Array.from({ length: FRAME_COUNT }, (_, i) => {
      const im = new Image();
      im.src = frameSrc(i);
      return im;
    });
    let raf = 0;
    let last = 0;
    let drift = 0;
    let current = -1;
    let lastP = -1;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = canvas.clientWidth * dpr;
      canvas.height = canvas.clientHeight * dpr;
      current = -1;
    };
    const draw = (idx: number) => {
      const im = imgs[idx];
      if (!im?.complete || !im.naturalWidth) return false;
      const cw = canvas.width;
      const ch = canvas.height;
      // Un poco más chico que "cubrir" para que la forma completa se lea; el borde se funde con el fondo.
      const s = Math.max(cw / im.naturalWidth, ch / im.naturalHeight) * 0.82;
      const w = im.naturalWidth * s;
      const h = im.naturalHeight * s;
      // En pantallas anchas, el objeto se corre a la derecha para dejar el titular a la izquierda.
      const shift = cw > 900 ? cw * 0.12 : 0;
      ctx.fillStyle = '#09090b';
      ctx.fillRect(0, 0, cw, ch);
      ctx.drawImage(im, (cw - w) / 2 + shift, (ch - h) / 2, w, h);
      return true;
    };
    const tick = (now: number) => {
      const dt = last ? (now - last) / 1000 : 0;
      last = now;
      const r = track.getBoundingClientRect();
      const total = track.offsetHeight - window.innerHeight;
      const p = Math.min(1, Math.max(0, -r.top / total));
      if (playingRef.current && !reduce) drift = (drift + dt * 0.03) % 1;
      const pos = Math.min(0.999, Math.max(0, p * 0.97 + Math.sin(drift * Math.PI * 2) * 0.015));
      const idx = Math.max(0, Math.min(FRAME_COUNT - 1, Math.floor(pos * FRAME_COUNT)));
      if (idx !== current && draw(idx)) current = idx;
      canvas.style.transform = `translate3d(0, ${p * -2}%, 0) scale(${1.08 - p * 0.06})`;
      if (Math.abs(p - lastP) > 0.002) {
        lastP = p;
        setProgress(p);
      }
      setNavSolid(window.scrollY > total);
      raf = requestAnimationFrame(tick);
    };
    imgs[0].onload = () => {
      resize();
      draw(0);
    };
    resize();
    window.addEventListener('resize', resize);
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, []);

  const seek = (clientX: number, bar: HTMLElement) => {
    const track = trackRef.current;
    if (!track) return;
    const r = bar.getBoundingClientRect();
    const p = Math.min(1, Math.max(0, (clientX - r.left) / r.width));
    window.scrollTo({ top: track.offsetTop + p * (track.offsetHeight - window.innerHeight), behavior: 'smooth' });
  };

  const inside = [
    { tag: t('CREAR WEB', 'CREATE'), h: t('Una web con portada 3D en minutos', 'A 3D-hero website in minutes'), p: t('Describe el negocio y la IA arma la maqueta. Pides cambios en palabras simples y deshaces cuando quieras.', 'Describe the business and the AI builds the mockup. Ask for changes in plain words and undo anytime.') },
    { tag: t('PLANTILLAS', 'TEMPLATES'), h: t('Estilos nuevos cada día', 'New styles every day'), p: t('Portadas, fondos animados y secciones. Eliges uno y la IA lo adapta con las fotos del cliente.', 'Heroes, animated backgrounds and sections. Pick one and the AI adapts it with the client’s photos.') },
    { tag: t('REFERENCIAS', 'REFERENCES'), h: t('Trabaja con lo que ya tienes', 'Work with what you have'), p: t('Adjunta hasta 5 fotos, el zip de una página que te guste y los datos del negocio de Google Maps.', 'Attach up to 5 photos, the zip of a page you like and the business details from Google Maps.') },
    { tag: t('CAPTAR CLIENTES', 'FIND CLIENTS'), h: t('Negocios reales para ofrecer tu web', 'Real businesses to offer your site to'), p: t('Busca por ciudad y rubro. Cada resultado trae la página donde se encontró y por qué encaja.', 'Search by city and niche. Each result links to the page where it was found and why it fits.') },
    { tag: 'DANIEL', h: t('Tu asistente para vender', 'Your sales assistant'), p: t('Te ayuda a escribir tu oferta, tus mensajes y a preparar cada llamada.', 'Helps you write your offer, your messages and prepare every call.') },
    { tag: t('VOZ', 'VOICE'), h: t('Voces reales en MP3', 'Real voices in MP3'), p: t('Convierte textos en audio para anuncios, videos y asistentes.', 'Turn text into audio for ads, videos and assistants.') },
  ];

  const pad = 'px-[clamp(18px,4vw,48px)]';

  return (
    <div className="cine min-h-screen">
      {/* Escena fija detrás de toda la página */}
      <div className="fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
        <canvas ref={canvasRef} className="absolute -inset-[6%] h-[112%] w-[112%] will-change-transform" />
        <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg, rgba(0,0,0,.55) 0%, rgba(0,0,0,0) 24%, rgba(0,0,0,0) 55%, rgba(0,0,0,.8) 100%), radial-gradient(120% 90% at 50% 50%, transparent 55%, rgba(0,0,0,.55) 100%)' }} />
      </div>
      <div className="c-grain" aria-hidden="true" />

      {/* Barra superior */}
      <header className={`fixed inset-x-0 top-0 z-30 flex items-center justify-between gap-3 py-5 transition-colors ${pad} ${navSolid ? 'bg-[rgba(10,9,8,.72)] backdrop-blur-md border-b border-[var(--c-line)]' : ''}`}>
        <a href="/" className="mono text-[15px] font-medium tracking-[.32em]" aria-label="4haus">4HAUS</a>
        <nav className="hidden md:flex items-center gap-7 text-sm text-[var(--c-soft)]" aria-label={t('Principal', 'Main')}>
          <a href="#dentro" className="hover:text-[var(--c-ink)]">{t('Qué incluye', 'What’s inside')}</a>
          <a href="#ejemplos" className="hover:text-[var(--c-ink)]">{t('Ejemplos', 'Examples')}</a>
          <a href="#precios" className="hover:text-[var(--c-ink)]">{t('Precios', 'Pricing')}</a>
          <a href="/creadores" className="hover:text-[var(--c-ink)]">{t('Creadores', 'Creators')}</a>
        </nav>
        <div className="flex items-center gap-2">
          <LangSwitch lang={lang} onSetLang={onSetLang} tone="dark" />
          <button type="button" onClick={onOpenApp} className="mono border border-[var(--c-line)] px-4 py-2.5 text-[11px] transition-colors hover:bg-[var(--c-ink)] hover:text-black cursor-pointer">
            {t('ENTRAR', 'LOG IN')}
          </button>
        </div>
      </header>

      <main className="relative z-10">
        {/* Capítulos: el scroll recorre la escena */}
        <section ref={trackRef} className="relative h-[420vh]" aria-label={t('Presentación', 'Introduction')}>
          <div className={`sticky top-0 h-screen ${pad}`}>
            <p className="absolute right-[clamp(18px,4vw,48px)] top-[18vh] max-w-[400px] text-right text-[clamp(15px,1.25vw,18px)] leading-relaxed text-[var(--c-soft)] max-md:left-[clamp(18px,4vw,48px)] max-md:top-[14vh] max-md:text-left" style={{ textShadow: '0 2px 24px rgba(0,0,0,.45)' }}>
              {t('Aunque empieces desde cero. Te mostramos a quién ofrecerla y Daniel te ayuda con qué decirle.', 'Even if you start from zero. We show you who to offer it to and Daniel helps you with what to say.')}{' '}
              <b className="font-semibold text-[var(--c-ink)]">{t('Tu primera web es gratis.', 'Your first website is free.')}</b>
            </p>
            <div className="absolute bottom-[16vh] left-[clamp(18px,4vw,48px)] right-[34%] max-md:right-[clamp(18px,4vw,48px)] max-md:bottom-[30vh]" aria-live="polite">
              {chapters.map((c, i) => {
                const Tag = i === 0 ? 'h1' : 'p';
                return (
                  <Tag key={i} className={`c-title absolute bottom-0 left-0 font-medium text-[clamp(44px,7.4vw,116px)] leading-[.98] tracking-[-0.035em] ${i === chapter ? 'on' : ''}`} aria-hidden={i !== chapter}>
                    <span className="block">{c.a}</span>
                    <span className="block">{c.b}</span>
                  </Tag>
                );
              })}
            </div>
            <form onSubmit={startDemo} className="absolute bottom-[calc(16vh+6px)] right-[clamp(18px,4vw,48px)] w-[min(420px,40vw)] max-md:left-[clamp(18px,4vw,48px)] max-md:right-[clamp(18px,4vw,48px)] max-md:bottom-[13vh] max-md:w-auto" aria-label={t('Prueba en vivo', 'Live demo')}>
              <label htmlFor="demo-business" className="mono mb-2 block text-[10px] text-[var(--c-soft)]">{t('PRUÉBALO AHORA · ¿QUÉ NEGOCIO?', 'TRY IT NOW · WHAT BUSINESS?')}</label>
              <div className="flex">
                <input
                  id="demo-business"
                  value={business}
                  onChange={(e) => { setBusiness(e.target.value); setDemoError(''); }}
                  placeholder={t('Ej. pizzería en Miraflores', 'E.g. pizzeria in Miami')}
                  maxLength={120}
                  className="min-w-0 flex-1 border border-[var(--c-line)] bg-[rgba(10,9,8,.6)] px-4 py-3.5 text-[15px] text-[var(--c-ink)] placeholder:text-[var(--c-faint)] backdrop-blur-md outline-none focus:border-[var(--c-ink)]"
                />
                <button type="submit" className="c-btn solid shrink-0">
                  <span>{t('Ver mi web', 'See my site')}</span>
                  <span><Arrow /></span>
                </button>
              </div>
              {demoError ? (
                <p className="mt-2 text-xs text-[var(--c-accent)]" role="alert">{demoError}</p>
              ) : (
                <p className="mt-2 text-xs text-[var(--c-faint)]">{t('Gratis, sin registrarte. Está lista en 1 a 3 minutos.', 'Free, no sign-up. Ready in 1 to 3 minutes.')}</p>
              )}
            </form>
            <div className="absolute bottom-[5vh] left-[clamp(18px,4vw,48px)] right-[clamp(18px,4vw,48px)] flex items-center gap-4">
              <button type="button" onClick={() => setPlaying((v) => !v)} aria-pressed={!playing} aria-label={playing ? t('Pausar el movimiento', 'Pause motion') : t('Reanudar el movimiento', 'Resume motion')} className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-[var(--c-ink)] text-black transition-transform hover:scale-105 cursor-pointer">
                {playing ? <Pause className="h-5 w-5" fill="currentColor" /> : <Play className="h-5 w-5 translate-x-0.5" fill="currentColor" />}
              </button>
              <div
                role="slider"
                tabIndex={0}
                aria-label={t('Avance de la presentación', 'Presentation progress')}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(progress * 100)}
                onClick={(e) => seek(e.clientX, e.currentTarget)}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                    e.preventDefault();
                    window.scrollBy({ top: (e.key === 'ArrowRight' ? 1 : -1) * window.innerHeight * 0.5, behavior: 'smooth' });
                  }
                }}
                className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/85 cursor-pointer"
              >
                <i className="block h-full rounded-full bg-[var(--c-accent)]" style={{ width: `${progress * 100}%` }} />
              </div>
              <span className="mono min-w-[64px] text-right text-[11px] text-[var(--c-soft)]">0{chapter + 1} / 0{chapters.length}</span>
            </div>
          </div>
        </section>

        {/* De cero a la primera venta (es una secuencia real, por eso va numerada) */}
        <section className={`pt-[12vh] pb-[6vh] ${pad}`} aria-labelledby="camino-t">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-6">
            <h2 id="camino-t" className="max-w-2xl text-[clamp(34px,4.4vw,60px)] font-medium leading-[1.02] tracking-[-0.03em]">
              {t('De Cero A Tu Primera Venta', 'From Zero To Your First Sale')}
            </h2>
            <p className="max-w-sm text-[var(--c-soft)]">{t('Una guía para empezar, no una promesa: el resultado depende de tu trabajo y tu mercado.', 'A guide to get started, not a promise: results depend on your work and your market.')}</p>
          </div>
          <ol className="grid gap-px bg-[var(--c-line)] sm:grid-cols-2 lg:grid-cols-4">
            {[
              [t('Crea tu primera web', 'Create your first website'), t('Escribe el negocio y en minutos tienes la maqueta con portada 3D. Gratis.', 'Type the business and get a 3D-hero mockup in minutes. Free.')],
              [t('Elige 10 negocios', 'Pick 10 businesses'), t('Captar clientes te muestra negocios reales de tu ciudad que necesitan una web.', 'Find clients shows you real businesses in your city that need a website.')],
              [t('Envía tu mensaje', 'Send your message'), t('Daniel te ayuda a escribir qué decirle a cada uno, con su maqueta lista.', 'Daniel helps you write what to say to each one, with their mockup ready.')],
              [t('Cierra tu primera venta', 'Close your first sale'), t('Tú pones el precio. Lo que cobras es 100% tuyo.', 'You set the price. What you charge is 100% yours.')],
            ].map(([h, p], i) => (
              <li key={h} className="c-cell flex min-h-[220px] flex-col justify-between p-8">
                <span className="mono text-[11px] text-[var(--c-accent)]">{t('PASO', 'STEP')} 0{i + 1}</span>
                <div>
                  <h3 className="text-[24px] font-medium leading-tight tracking-[-0.02em]">{h}</h3>
                  <p className="mt-2 leading-relaxed text-[var(--c-soft)]">{p}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        {/* Sus miedos, respondidos */}
        <section className={`py-[6vh] ${pad}`} aria-labelledby="miedos-t">
          <h2 id="miedos-t" className="mb-10 max-w-3xl text-[clamp(34px,4.4vw,60px)] font-medium leading-[1.02] tracking-[-0.03em]">
            {t('Si Estás Pensando Esto, Es Para Ti', 'If You’re Thinking This, It’s For You')}
          </h2>
          <div className="grid gap-px bg-[var(--c-line)] md:grid-cols-2">
            {[
              [t('“No soy técnico.”', '“I’m not technical.”'), t('Si sabes escribir un WhatsApp, sabes usar 4haus. No hay que programar ni diseñar.', 'If you can write a WhatsApp message, you can use 4haus. No coding or design needed.')],
              [t('“No tengo tiempo.”', '“I don’t have time.”'), t('Una maqueta toma de 1 a 3 minutos. Puedes avanzar en ratos libres, a tu ritmo.', 'A mockup takes 1 to 3 minutes. You can move forward in spare moments, at your pace.')],
              [t('“No sé vender.”', '“I don’t know how to sell.”'), t('Llegas con la web ya hecha: el cliente la ve antes de pagar. Daniel te ayuda con el mensaje.', 'You arrive with the site already made: the client sees it before paying. Daniel helps with the message.')],
              [t('“¿Y si no me funciona?”', '“What if it doesn’t work for me?”'), t('Tu primera web es gratis y el plan se cancela cuando quieras. Pruebas sin arriesgar.', 'Your first site is free and the plan cancels anytime. Try it without risk.')],
            ].map(([q, a]) => (
              <article key={q} className="c-cell p-8 sm:p-10">
                <p className="text-[clamp(24px,2.4vw,32px)] font-medium tracking-[-0.02em]">{q}</p>
                <p className="mt-3 max-w-lg leading-relaxed text-[var(--c-soft)]">{a}</p>
              </article>
            ))}
          </div>
          <div className="mt-8"><CineButton solid onClick={() => { window.scrollTo({ top: 0, behavior: 'smooth' }); window.setTimeout(() => document.getElementById('demo-business')?.focus({ preventScroll: true }), 700); }}>{t('Crear mi primera web gratis', 'Create my first website free')}</CineButton></div>
        </section>

        {/* Qué hay dentro */}
        <section id="dentro" className={`py-[8vh] ${pad}`} aria-labelledby="dentro-t">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-6">
            <h2 id="dentro-t" className="max-w-2xl text-[clamp(34px,4.4vw,60px)] font-medium leading-[1.02] tracking-[-0.03em]">
              {t('Todo Para Crear, Mostrar Y Vender Webs', 'Everything To Create, Show And Sell Websites')}
            </h2>
            <CineButton onClick={onOpenApp}>{t('Probar gratis', 'Try it free')}</CineButton>
          </div>
          <div className="grid gap-px bg-[var(--c-line)] sm:grid-cols-2 lg:grid-cols-3">
            {inside.map((it) => (
              <article key={it.tag} className="c-cell flex min-h-[260px] flex-col justify-between p-8">
                <div>
                  <p className="mono text-[11px] text-[var(--c-accent)]">{it.tag}</p>
                  <h3 className="mt-4 text-[26px] font-medium leading-tight tracking-[-0.02em]">{it.h}</h3>
                  <p className="mt-3 leading-relaxed text-[var(--c-soft)]">{it.p}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Ejemplos en vivo */}
        <section id="ejemplos" className={`py-[8vh] ${pad}`} aria-labelledby="ej-t">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <h2 id="ej-t" className="text-[clamp(34px,4.4vw,60px)] font-medium leading-[1.02] tracking-[-0.03em]">{t('Mira Lo Que Puedes Crear', 'See What You Can Create')}</h2>
            <p className="max-w-sm text-[var(--c-soft)]">{t('Portadas hechas con 4haus Studio. Ábrelas, muévete por ellas y crea una igual.', 'Heroes made with 4haus Studio. Open them, move around and create one like it.')}</p>
          </div>
          <div className="flex snap-x gap-px overflow-x-auto bg-[var(--c-line)] pb-px">
            {SHOWCASE.map((s) => {
              const file = s.src.replace('/landing/tpl-', '/templates/').replace('.jpg', '.html');
              return (
                <button key={s.src} type="button" onClick={() => setPreview({ title: s.name[lang], src: file })} className="c-cell group w-[320px] shrink-0 snap-start text-left cursor-pointer">
                  <span className="block overflow-hidden">
                    <img src={s.src} alt="" className="aspect-[16/10] w-full object-cover transition-transform duration-500 group-hover:scale-105" />
                  </span>
                  <span className="flex items-center justify-between p-5">
                    <span className="font-medium">{s.name[lang]}</span>
                    <span className="mono text-[10px] text-[var(--c-faint)] group-hover:text-[var(--c-accent)]">{t('VER EN VIVO', 'VIEW LIVE')}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Fundador */}
        <section className={`py-[10vh] ${pad}`} aria-label={t('Fundador', 'Founder')}>
          <div className="c-panel grid overflow-hidden md:grid-cols-[1fr_1.6fr]">
            <img src="/images/founder.jpg" alt="José Trujillo" className="h-full min-h-[320px] w-full object-cover grayscale-[.2]" />
            <div className="flex flex-col justify-center p-8 sm:p-14">
              <p className="mono text-[11px] text-[var(--c-accent)]">{t('TU MENTOR', 'YOUR MENTOR')}</p>
              <h2 className="mt-3 text-[clamp(36px,4vw,56px)] font-medium leading-none tracking-[-0.03em]">José Trujillo</h2>
              <p className="mt-5 max-w-xl leading-relaxed text-[var(--c-soft)]">
                <b className="font-semibold text-[var(--c-ink)]">{t('Arquitecto y emprendedor.', 'Architect and entrepreneur.')}</b>{' '}
                {t('Construye negocios en paralelo: agencias web, sistemas de automatización con IA y proyectos de real estate. Creó 4haus para que cualquier persona pueda crear y vender webs profesionales sin un equipo detrás.', 'He builds businesses in parallel: web agencies, AI automation systems and real estate projects. He created 4haus so anyone can create and sell professional websites without a team behind them.')}
              </p>
              <div className="mt-8"><CineButton onClick={onOpenBooking}>{t('Agendar una llamada', 'Book a call')}</CineButton></div>
            </div>
          </div>
        </section>

        {TESTIMONIALS.length > 0 && (
          <section className={`py-[6vh] ${pad}`} aria-label={t('Testimonios', 'Testimonials')}>
            <div className="grid gap-px bg-[var(--c-line)] md:grid-cols-3">
              {TESTIMONIALS.map((tm) => (
                <figure key={tm.name} className="c-cell p-8">
                  <blockquote className="text-lg leading-relaxed">“{tm.quote[lang]}”</blockquote>
                  <figcaption className="mono mt-5 text-[11px] text-[var(--c-faint)]">{tm.name.toUpperCase()}</figcaption>
                </figure>
              ))}
            </div>
          </section>
        )}

        {/* Precios */}
        <section id="precios" className={`py-[10vh] ${pad}`} aria-labelledby="precios-t">
          <h2 id="precios-t" className="mb-10 text-[clamp(34px,4.4vw,60px)] font-medium leading-[1.02] tracking-[-0.03em]">{t('Elige Cómo Empezar', 'Choose How To Start')}</h2>
          <div className="grid gap-px bg-[var(--c-line)] lg:grid-cols-3">
            {[
              { tag: t('GRATIS', 'FREE'), name: t('Tu primera maqueta', 'Your first mockup'), price: '0 USD', note: t('sin registrarte', 'no sign-up'), items: [t('Una maqueta con portada 3D', 'One mockup with a 3D hero'), t('Mírala antes de pagar nada', 'See it before paying anything')], cta: t('Crear gratis', 'Create free'), action: onOpenApp, solid: false },
              { tag: t('PARA CREADORES', 'FOR CREATORS'), name: t('Plan Creador', 'Creator plan'), price: `${OFFER.price} USD`, note: t('al mes · cancela cuando quieras', 'a month · cancel anytime'), items: [t(`${OFFER.monthlyCredits} créditos al mes para crear webs`, `${OFFER.monthlyCredits} credits a month`), t('Todas las plantillas y estilos nuevos', 'All templates and new styles'), t('Captar clientes: 5 búsquedas al día', 'Find clients: 5 searches a day'), t('Daniel y el estudio de voz', 'Daniel and the voice studio')], cta: t('Elegir Plan Creador', 'Choose Creator plan'), href: '/landing', solid: true },
              { tag: t('PARA EMPRESAS', 'FOR BUSINESSES'), name: t('Te la hacemos', 'We build it for you'), price: t('desde 500 USD', 'from 500 USD'), note: t('pago único', 'one-time'), items: [t('Landing 3D: 500 USD', '3D landing: 500 USD'), t('Web profesional: 1.000 USD', 'Professional site: 1,000 USD'), t('Web + ventas: 2.000 USD', 'Website + sales: 2,000 USD'), t('Sistema completo: 3.000 USD', 'Complete system: 3,000 USD')], cta: t('Agendar una llamada', 'Book a call'), action: onOpenBooking, solid: false },
            ].map((pl) => (
              <article key={pl.name} className={`c-cell flex flex-col p-8 ${pl.solid ? 'outline outline-1 -outline-offset-1 outline-[var(--c-accent)]' : ''}`}>
                <p className="mono text-[11px] text-[var(--c-accent)]">{pl.tag}</p>
                <h3 className="mt-3 text-[28px] font-medium tracking-[-0.02em]">{pl.name}</h3>
                <p className="mt-4 text-[40px] font-medium leading-none tracking-[-0.03em]">{pl.price}</p>
                <p className="mt-1 text-sm text-[var(--c-faint)]">{pl.note}</p>
                <ul className="mt-6 flex-1 space-y-2.5 text-[15px] text-[var(--c-soft)]">
                  {pl.items.map((x) => (
                    <li key={x} className="flex gap-2.5"><Check className="mt-0.5 h-4 w-4 shrink-0 text-[var(--c-ink)]" strokeWidth={2.5} />{x}</li>
                  ))}
                </ul>
                <div className="mt-8">
                  {pl.href ? <CineButton href={pl.href} solid>{pl.cta}</CineButton> : <CineButton onClick={pl.action} solid={pl.solid}>{pl.cta}</CineButton>}
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Preguntas */}
        <section className={`py-[8vh] ${pad}`} aria-labelledby="faq-t">
          <div className="c-panel mx-auto max-w-5xl p-[clamp(24px,5vw,56px)]">
            <h2 id="faq-t" className="text-[clamp(30px,3.6vw,48px)] font-medium leading-[1.05] tracking-[-0.03em]">{t('Preguntas Frecuentes', 'Frequently Asked Questions')}</h2>
            <div className="mt-8 divide-y divide-[var(--c-line)] border-y border-[var(--c-line)]">
              {FAQ.map((f, i) => {
                const open = openFaq === i;
                return (
                  <div key={f.q.es}>
                    <button type="button" onClick={() => setOpenFaq(open ? -1 : i)} aria-expanded={open} className="flex w-full items-center justify-between gap-4 py-5 text-left text-[17px] font-medium cursor-pointer hover:text-white">
                      {f.q[lang]}
                      <ChevronDown className={`h-5 w-5 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
                    </button>
                    {open && <p className="pb-5 pr-8 leading-relaxed text-[var(--c-soft)]">{f.a[lang]}</p>}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Cierre en cristal (funciona como pie de página) */}
        <section className={`pb-[6vh] pt-[14vh] ${pad}`} aria-label={t('Empezar', 'Get started')}>
          <div className="c-panel mx-auto max-w-[1180px] p-[clamp(28px,5vw,64px)]">
            <div className="flex flex-wrap items-center justify-between gap-6 border-b border-[var(--c-line)] pb-12">
              <h2 className="text-[clamp(32px,4.2vw,56px)] font-medium leading-[1.02] tracking-[-0.03em]">
                {t('¿Listo Para Crear', 'Ready To Create')}
                <br />
                {t('Tu Primera Web?', 'Your First Website?')}
              </h2>
              <CineButton solid onClick={onOpenApp}>{t('Crear mi web gratis', 'Create my website free')}</CineButton>
            </div>
            <div className="grid grid-cols-2 gap-8 border-b border-[var(--c-line)] py-11 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
              <div className="col-span-2 md:col-span-1">
                <p className="mono text-[15px] font-medium tracking-[.32em]">4HAUS</p>
                <p className="mt-3 max-w-[260px] text-sm leading-relaxed text-[var(--c-soft)]">{t('Webs con IA que tú creas y vendes. Lo que cobras es tuyo.', 'AI websites you create and sell. What you charge is yours.')}</p>
              </div>
              <div>
                <p className="mono mb-4 text-[10px] text-[var(--c-faint)]">4HAUS</p>
                <a className="mb-2.5 block text-[15px] text-[var(--c-soft)] hover:text-[var(--c-ink)]" href="/app">4haus Studio</a>
                <a className="mb-2.5 block text-[15px] text-[var(--c-soft)] hover:text-[var(--c-ink)]" href="/landing">{t('Plan Creador', 'Creator plan')}</a>
                <a className="mb-2.5 block text-[15px] text-[var(--c-soft)] hover:text-[var(--c-ink)]" href="/creadores">{t('Creadores', 'Creators')}</a>
              </div>
              <div>
                <p className="mono mb-4 text-[10px] text-[var(--c-faint)]">{t('EMPRESAS', 'BUSINESSES')}</p>
                <button type="button" onClick={onOpenBooking} className="mb-2.5 block text-[15px] text-[var(--c-soft)] hover:text-[var(--c-ink)] cursor-pointer">{t('Agendar una llamada', 'Book a call')}</button>
                <a className="mb-2.5 block text-[15px] text-[var(--c-soft)] hover:text-[var(--c-ink)]" href="#precios">{t('Precios', 'Pricing')}</a>
              </div>
              <div>
                <p className="mono mb-4 text-[10px] text-[var(--c-faint)]">LEGAL</p>
                <a className="mb-2.5 block text-[15px] text-[var(--c-soft)] hover:text-[var(--c-ink)]" href="/condiciones">{t('Condiciones de venta', 'Terms of sale')}</a>
                <a className="mb-2.5 block text-[15px] text-[var(--c-soft)] hover:text-[var(--c-ink)]" href="/terminos-creadores">{t('Términos de creadores', 'Creator terms')}</a>
              </div>
            </div>
            <div className="mono flex flex-wrap justify-between gap-3 pt-6 text-[10px] leading-relaxed text-[var(--c-faint)]">
              <span>© {new Date().getFullYear()} 4HAUS STUDIO.</span>
              <span className="max-w-xl normal-case tracking-normal">{t('4haus no promete ingresos: tus resultados dependen de tu trabajo, tu mercado y tus clientes.', '4haus does not promise income: your results depend on your work, your market and your clients.')}</span>
            </div>
          </div>
        </section>
      </main>

      {preview && <PreviewWindow lang={lang} title={preview.title} src={preview.src} onClose={() => setPreview(null)} onUse={onOpenApp} />}
    </div>
  );
}
