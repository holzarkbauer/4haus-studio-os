import React, { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { ArrowLeft, Loader2, Lock, Pause, Play, Square } from 'lucide-react';
import { auth, googleSignIn } from '../../services/firebaseAuth';

// 4haus.us/voces — lector interno del add-on de Voces.
// Divide el texto en bloques en el servidor y los lee uno tras otro; cada bloque descuenta
// caracteres del saldo solo si no estaba ya generado (caché).

type L = 'es' | 'en';

interface VoiceItem {
  id: string;
  name: string;
  use_case: 'agent' | 'book';
  sample_url: string;
  unlocked: boolean;
}

interface State {
  char_balance: number;
  welcome: boolean;
  voices: VoiceItem[];
  reader: { block_min: number; block_max: number; text_max: number };
}

interface Block {
  text: string;
  chars: number;
}

async function errorOf(res: Response, fallback: string) {
  const d = await res.json().catch(() => ({}));
  return String((d as any).error || fallback);
}

export function VocesPage({ lang }: { lang: L }) {
  const t = (es: string, en: string) => (lang === 'en' ? en : es);
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [state, setState] = useState<State | null>(null);
  const [voiceId, setVoiceId] = useState('');
  const [text, setText] = useState('');
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [current, setCurrent] = useState(-1);
  const [busy, setBusy] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastCache, setLastCache] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const stopRef = useRef(false);
  const urlRef = useRef<string | null>(null);

  useEffect(() => onAuthStateChanged(auth, (u) => setUser(u)), []);

  const loadState = useCallback(async () => {
    const res = await fetch('/api/voces/state');
    if (!res.ok) return setError(await errorOf(res, t('No pude cargar tu cuenta de Voces.', 'Could not load your Voices account.')));
    const d = (await res.json()) as State;
    setState(d);
    setVoiceId((prev) => prev || d.voices.find((v) => v.unlocked)?.id || '');
  }, [lang]);

  useEffect(() => {
    if (user) loadState();
    else setState(null);
  }, [user, loadState]);

  useEffect(() => () => stop(), []);

  function stop() {
    stopRef.current = true;
    audioRef.current?.pause();
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = null;
    setPlaying(false);
    setBusy(false);
  }

  async function speakBlock(block: Block): Promise<Blob> {
    const res = await fetch('/api/voces/reader/speak', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ voice_id: voiceId, text: block.text }),
    });
    if (!res.ok) throw new Error(await errorOf(res, t('No se pudo leer este bloque.', 'Could not read this block.')));
    const remaining = Number(res.headers.get('X-Chars-Remaining'));
    if (Number.isFinite(remaining)) setState((s) => (s ? { ...s, char_balance: remaining } : s));
    setLastCache(res.headers.get('X-Cache'));
    return res.blob();
  }

  function playBlob(blob: Blob): Promise<void> {
    return new Promise((resolve, reject) => {
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      const url = URL.createObjectURL(blob);
      urlRef.current = url;
      const a = audioRef.current || new Audio();
      audioRef.current = a;
      a.src = url;
      a.onended = () => resolve();
      a.onerror = () => reject(new Error(t('El navegador no pudo reproducir el audio.', 'The browser could not play the audio.')));
      a.play().then(() => setPlaying(true), reject);
    });
  }

  async function read() {
    setError(null);
    if (!text.trim()) return setError(t('Escribe o pega un texto.', 'Type or paste some text.'));
    stopRef.current = false;
    setBusy(true);
    try {
      const res = await fetch('/api/voces/reader/blocks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      });
      if (!res.ok) throw new Error(await errorOf(res, t('No pude dividir el texto.', 'Could not split the text.')));
      const list = ((await res.json()) as { blocks: Block[] }).blocks;
      setBlocks(list);
      // Lee bloque por bloque; mientras suena uno, se pide el siguiente.
      let next: Promise<Blob> | null = list.length ? speakBlock(list[0]) : null;
      for (let i = 0; i < list.length && next && !stopRef.current; i++) {
        setCurrent(i);
        const blob = await next;
        next = i + 1 < list.length ? speakBlock(list[i + 1]) : null;
        next?.catch(() => undefined); // el error se muestra cuando le toque
        if (stopRef.current) break;
        await playBlob(blob);
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setPlaying(false);
      setBusy(false);
      setCurrent(-1);
    }
  }

  function togglePause() {
    const a = audioRef.current;
    if (!a) return;
    if (a.paused) a.play().then(() => setPlaying(true));
    else {
      a.pause();
      setPlaying(false);
    }
  }

  const voice = state?.voices.find((v) => v.id === voiceId);
  const chars = [...text.trim()].length;

  return (
    <main className="min-h-screen bg-white text-zinc-900">
      <header className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-4 py-5 sm:px-6">
        <a href="/" className="inline-flex items-center gap-2 text-sm text-zinc-600 hover:text-zinc-900">
          <ArrowLeft className="h-4 w-4" /> 4haus
        </a>
        {state && (
          <p className="text-sm text-zinc-600" aria-live="polite">
            {t('Saldo', 'Balance')}: <strong className="text-zinc-900">{state.char_balance.toLocaleString('es')}</strong> {t('caracteres', 'characters')}
          </p>
        )}
      </header>

      <section className="mx-auto max-w-3xl px-4 pb-16 sm:px-6">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{t('Voces', 'Voices')}</h1>
        <p className="mt-2 text-zinc-600">{t('Pega un texto y escúchalo con una voz de 4haus. Se cobra por carácter leído; repetir un bloque ya generado no cobra.', 'Paste text and listen with a 4haus voice. You pay per character read; replaying a generated block is free.')}</p>

        {user === undefined ? (
          <p className="mt-10 flex items-center gap-2 text-sm text-zinc-500"><Loader2 className="h-4 w-4 animate-spin" /> {t('Cargando…', 'Loading…')}</p>
        ) : !user ? (
          <div className="mt-10 rounded-2xl border border-zinc-200 p-6">
            <p className="font-medium">{t('Entra con Google para usar Voces.', 'Sign in with Google to use Voices.')}</p>
            <p className="mt-1 text-sm text-zinc-600">{t('Tu primera vez recibes 1.000 caracteres de regalo y la voz Valeria.', 'On your first visit you get 1,000 free characters and the Valeria voice.')}</p>
            <button type="button" onClick={() => googleSignIn().catch(() => undefined)} className="mt-4 rounded-full bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white cursor-pointer">
              {t('Entrar con Google', 'Sign in with Google')}
            </button>
          </div>
        ) : (
          <div className="mt-8 space-y-5">
            {state?.welcome && (
              <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800" role="status">
                {t('Bienvenido: te regalamos 1.000 caracteres y la voz Valeria · Soporte.', 'Welcome: you got 1,000 free characters and the Valeria · Support voice.')}
              </p>
            )}

            <fieldset>
              <legend className="text-sm font-medium">{t('Elige una voz', 'Choose a voice')}</legend>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {(state?.voices || []).map((v) => (
                  <label
                    key={v.id}
                    className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-sm ${v.unlocked ? 'cursor-pointer' : 'cursor-not-allowed opacity-60'} ${voiceId === v.id ? 'border-zinc-900' : 'border-zinc-200'}`}
                  >
                    <span className="flex items-center gap-2">
                      <input type="radio" name="voz" value={v.id} disabled={!v.unlocked || busy} checked={voiceId === v.id} onChange={() => setVoiceId(v.id)} />
                      {v.name}
                    </span>
                    <span className="flex items-center gap-1 text-xs text-zinc-500">
                      {v.use_case === 'agent' ? t('Agente', 'Agent') : t('Libro', 'Book')}
                      {!v.unlocked && <Lock className="h-3.5 w-3.5" aria-label={t('Bloqueada', 'Locked')} />}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            <label className="block">
              <span className="text-sm font-medium">{t('Texto', 'Text')}</span>
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                rows={10}
                disabled={busy}
                placeholder={t('Pega aquí el capítulo, el guion o el mensaje…', 'Paste the chapter, script or message here…')}
                className="mt-2 w-full rounded-2xl border border-zinc-200 p-4 text-[15px] leading-relaxed outline-none focus:border-zinc-900"
              />
              <span className="mt-1 block text-xs text-zinc-500">
                {chars.toLocaleString('es')} {t('caracteres', 'characters')}
                {state && chars > state.char_balance ? ` · ${t('más que tu saldo', 'more than your balance')}` : ''}
              </span>
            </label>

            <div className="flex flex-wrap items-center gap-2">
              {!busy ? (
                <button type="button" onClick={read} disabled={!voice?.unlocked || !text.trim()} className="inline-flex items-center gap-2 rounded-full bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-40 cursor-pointer">
                  <Play className="h-4 w-4" /> {t('Leer en voz alta', 'Read aloud')}
                </button>
              ) : (
                <>
                  <button type="button" onClick={togglePause} className="inline-flex items-center gap-2 rounded-full border border-zinc-300 px-4 py-2.5 text-sm font-semibold cursor-pointer">
                    {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />} {playing ? t('Pausar', 'Pause') : t('Seguir', 'Resume')}
                  </button>
                  <button type="button" onClick={stop} className="inline-flex items-center gap-2 rounded-full border border-zinc-300 px-4 py-2.5 text-sm font-semibold cursor-pointer">
                    <Square className="h-4 w-4" /> {t('Detener', 'Stop')}
                  </button>
                </>
              )}
              {busy && current >= 0 && (
                <span className="text-sm text-zinc-600" aria-live="polite">
                  {t(`Bloque ${current + 1} de ${blocks.length}`, `Block ${current + 1} of ${blocks.length}`)}
                  {lastCache === 'HIT' ? ` · ${t('ya generado, sin costo', 'already generated, free')}` : ''}
                </span>
              )}
            </div>

            {error && <p className="text-sm text-red-600" role="alert">{error}</p>}
          </div>
        )}
      </section>
    </main>
  );
}
