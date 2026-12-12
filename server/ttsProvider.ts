// Adaptador aislado de texto a voz para el add-on de Voces.
//
// El resto del add-on solo llama a synthesizeSpeech(); el proveedor real se elige con la variable
// TTS_PROVIDER del hosting. Hoy solo existe el modo "mock" (también si la variable está vacía):
// devuelve un MP3 corto y válido de silencio, sin llamadas externas ni gasto. Así se pueden probar
// descuentos, permisos y registros de uso antes de conectar un proveedor de pago.
//
// Para conectar un proveedor real más adelante, agrega aquí otra rama (p. ej. "elevenlabs") que lea
// su clave de una variable de entorno. Las claves nunca van en el código.

export interface SynthesisRequest {
  text: string;
  /** Identificador de voz del proveedor (campo provider_voice del catálogo). */
  providerVoice: string;
  /** Instrucciones de estilo (campo style_prompt del catálogo). */
  stylePrompt?: string;
  /** Velocidad relativa: 1 = normal. */
  speed?: number;
}

export interface SynthesisResult {
  audio: Buffer;
  mimeType: 'audio/mpeg';
  provider: string;
}

export class TtsProviderError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TtsProviderError';
  }
}

export function ttsProviderName(): string {
  return String(process.env.TTS_PROVIDER || 'mock').trim().toLowerCase() || 'mock';
}

// MPEG-2 Layer III, 22 050 Hz, 32 kbps, mono, sin CRC. Cada cuadro mide 104 bytes:
// 4 de encabezado + 100 en cero (información lateral vacía = silencio). ~26 ms por cuadro.
const MOCK_FRAME_HEADER = [0xff, 0xf3, 0x40, 0xc0];
const MOCK_FRAME_BYTES = 104;
const MOCK_FRAMES = 20; // ~0,5 s

function mockMp3(): Buffer {
  const frame = Buffer.alloc(MOCK_FRAME_BYTES);
  Buffer.from(MOCK_FRAME_HEADER).copy(frame, 0);
  return Buffer.concat(Array.from({ length: MOCK_FRAMES }, () => frame));
}

export async function synthesizeSpeech(req: SynthesisRequest): Promise<SynthesisResult> {
  if (!req.text || !req.text.trim()) throw new TtsProviderError('No hay texto para convertir en voz.');
  const provider = ttsProviderName();
  if (provider === 'mock') return { audio: mockMp3(), mimeType: 'audio/mpeg', provider };
  throw new TtsProviderError(`El proveedor de voz "${provider}" aún no está conectado. Usa TTS_PROVIDER=mock.`);
}
