// Las 10 recetas iniciales del catálogo de Voces (se cargan una sola vez si no existen).
//
// provider_voice es una clave lógica de voz, no un ID de un proveedor concreto: cuando se conecte
// un proveedor real se mapea en server/ttsProvider.ts. sample_url queda vacío hasta grabar
// muestras reales (no se inventan enlaces).
import type { VoiceCatalogEntry } from './voiceStore.ts';

type Recipe = Omit<VoiceCatalogEntry, 'is_active' | 'sample_url'>;

const AGENT: Recipe[] = [
  { id: 'valeria_soporte', name: 'Valeria · Soporte', use_case: 'agent', provider_voice: 'es-latam-f-calida', style_prompt: 'Atención al cliente paciente y clara; frases cortas, tono amable y resolutivo.', speed: 1 },
  { id: 'mateo_ventas', name: 'Mateo · Ventas', use_case: 'agent', provider_voice: 'es-latam-m-energico', style_prompt: 'Vendedor seguro y cercano; entusiasta sin exagerar, invita a dar el siguiente paso.', speed: 1.05 },
  { id: 'camila_clinica', name: 'Camila · Clínica', use_case: 'agent', provider_voice: 'es-latam-f-serena', style_prompt: 'Recepción de clínica: serena, empática y profesional; transmite confianza y calma.', speed: 0.95 },
  { id: 'diego_cobranza', name: 'Diego · Cobranza', use_case: 'agent', provider_voice: 'es-latam-m-firme', style_prompt: 'Cobranza respetuosa y firme; claro con montos y fechas, nunca agresivo.', speed: 0.98 },
  { id: 'sofia_recepcion', name: 'Sofía · Recepción', use_case: 'agent', provider_voice: 'es-latam-f-alegre', style_prompt: 'Recepcionista alegre y ordenada; saluda, agenda citas y confirma datos con calidez.', speed: 1 },
];

const BOOK: Recipe[] = [
  { id: 'lucia_novela', name: 'Lucía · Novela', use_case: 'book', provider_voice: 'es-latam-f-narradora', style_prompt: 'Narración de novela expresiva; matiza emociones y diálogos con pausas naturales.', speed: 0.95 },
  { id: 'tomas_cronica', name: 'Tomás · Crónica', use_case: 'book', provider_voice: 'es-latam-m-periodista', style_prompt: 'Crónica periodística; ritmo ágil, dicción precisa y tono informativo.', speed: 1 },
  { id: 'elena_ensayo', name: 'Elena · Ensayo', use_case: 'book', provider_voice: 'es-latam-f-reflexiva', style_prompt: 'Ensayo y no ficción; voz reflexiva y pausada que facilita seguir ideas complejas.', speed: 0.92 },
  { id: 'bruno_suspenso', name: 'Bruno · Suspenso', use_case: 'book', provider_voice: 'es-latam-m-grave', style_prompt: 'Suspenso y misterio; voz grave, tensión contenida y silencios dramáticos.', speed: 0.9 },
  { id: 'ines_infantil', name: 'Inés · Infantil', use_case: 'book', provider_voice: 'es-latam-f-dulce', style_prompt: 'Cuentos infantiles; dulce, juguetona y muy clara, con personajes bien diferenciados.', speed: 0.95 },
];

export const VOICE_RECIPES: VoiceCatalogEntry[] = [...AGENT, ...BOOK].map((r) => ({ ...r, sample_url: '', is_active: true }));
