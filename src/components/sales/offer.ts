// Contenido editable de las páginas de venta (home y 4haus.us/landing).
// Cambia aquí precios, textos, el video y los testimonios sin tocar el diseño.
//
// REGLAS:
// - Solo funciones que la plataforma ya tiene.
// - Testimonios: solo reales y con permiso. Mientras la lista esté vacía, la sección no aparece.
// - Sin promesas de ingresos (ver Condiciones de venta).

export type L = 'es' | 'en';
export type T2 = Record<L, string>;

export const OFFER = {
  /** Precio de entrada de la sales page (Pack Inicial). */
  price: 7,
  /** Video de ventas (VSL). Pega aquí la dirección del video cuando esté grabado (mp4 o YouTube). */
  vslUrl: '',
  /** Video tutorial de la plataforma (mismo estilo). */
  tutorialUrl: '',
};

/**
 * Planes de 4haus Studio. Deben coincidir con server/siteCredits.ts (PACKS).
 * Una maqueta = una web creada con IA (con marca de agua). Una descarga = una web final
 * sin marca de agua, o un prompt premium.
 */
export type PlanId = 'gratis' | 'pack-inicial' | 'plan-creador' | 'comunidad';
export interface Plan {
  id: PlanId;
  /** Paquete con el que se guarda el lead en el CRM. */
  leadPackage: string;
  name: T2;
  price: number;
  note: T2;
  items: T2[];
}

export const PLANS: Plan[] = [
  {
    id: 'gratis',
    leadPackage: '',
    name: { es: 'Gratis', en: 'Free' },
    price: 0,
    note: { es: 'para siempre', en: 'forever' },
    items: [
      { es: '7 prompts de plantillas para construir en Google AI Studio', en: '7 template prompts to build in Google AI Studio' },
      { es: '1 maqueta con IA (con marca de agua)', en: '1 AI mockup (watermarked)' },
      { es: 'Tutoriales en la zona Aprender', en: 'Tutorials in the Learn area' },
    ],
  },
  {
    id: 'pack-inicial',
    leadPackage: 'pack-inicial-7',
    name: { es: 'Pack Inicial', en: 'Starter Pack' },
    price: 7,
    note: { es: 'pago único', en: 'one-time' },
    items: [
      { es: '7 maquetas con IA (con marca de agua)', en: '7 AI mockups (watermarked)' },
      { es: '2 descargas de webs finales para vender a negocios', en: '2 final website downloads to sell to businesses' },
      { es: 'Pide cambios en palabras simples (hasta 20 al día)', en: 'Ask for changes in plain words (up to 20 a day)' },
    ],
  },
  {
    id: 'plan-creador',
    leadPackage: 'plan-creador-27',
    name: { es: 'Plan Creador', en: 'Creator Plan' },
    price: 27,
    note: { es: 'pago único, hasta agotar tu saldo', en: 'one-time, until your balance runs out' },
    items: [
      { es: '30 maquetas con IA', en: '30 AI mockups' },
      { es: '10 descargas: webs finales o prompts premium', en: '10 downloads: final websites or premium prompts' },
      { es: 'Todas las plantillas y estilos 3D', en: 'All templates and 3D styles' },
      { es: 'Cuando se acabe, renuevas o te unes a la Comunidad', en: 'When it runs out, renew or join the Community' },
    ],
  },
  {
    id: 'comunidad',
    leadPackage: 'comunidad-47',
    name: { es: 'Comunidad', en: 'Community' },
    price: 47,
    note: { es: 'al mes', en: 'a month' },
    items: [
      { es: '15 maquetas y 5 descargas cada mes', en: '15 mockups and 5 downloads every month' },
      { es: 'Clases en vivo: agentes de WhatsApp, apps, video con IA y ventas', en: 'Live classes: WhatsApp agents, apps, AI video and sales' },
      { es: 'Acompañamiento de José y otros creadores', en: 'Support from José and other creators' },
    ],
  },
];

export const planById = (id: string) => PLANS.find((p) => p.id === id) || PLANS[1];

/**
 * Zona Aprender: tutoriales reales en YouTube. Agrega aquí cada video cuando esté publicado.
 * Mientras la lista esté vacía, la app muestra "Próximamente" (nunca videos inventados).
 * Ejemplo: { title: { es: 'Crea tu primera web 3D', en: 'Create your first 3D website' }, url: 'https://youtu.be/xxxx', minutes: 8 }
 */
export const LEARN: { title: T2; url: string; minutes?: number }[] = [];

export interface Included {
  title: T2;
  text: T2;
}

/** Lo que recibe con el Pack Inicial de 7 USD. Todo existe hoy en la plataforma. */
export const INCLUDED: Included[] = [
  {
    title: { es: 'Crea webs con portada 3D usando IA', en: 'Create websites with 3D heroes using AI' },
    text: {
      es: 'Describe el negocio y en 1 a 3 minutos tienes la maqueta. 7 maquetas y 2 descargas de webs finales para empezar a vender.',
      en: 'Describe the business and get the mockup in 1 to 3 minutes. 7 mockups and 2 final downloads to start selling.',
    },
  },
  {
    title: { es: 'Plantillas y estilos nuevos cada día', en: 'Templates and new styles every day' },
    text: { es: 'Portadas, fondos animados y secciones listas. Eliges una y la IA la adapta al negocio.', en: 'Heroes, animated backgrounds and ready sections. Pick one and the AI adapts it.' },
  },
  {
    title: { es: 'Adjunta referencias, fotos y datos', en: 'Attach references, photos and details' },
    text: { es: 'Sube hasta 5 fotos, el zip de una página que te guste y los datos del negocio de Google Maps.', en: 'Upload up to 5 photos, the zip of a page you like and the business details from Google Maps.' },
  },
  {
    title: { es: 'Captar clientes', en: 'Find clients' },
    text: { es: 'Negocios reales de tu ciudad y rubro, con la página donde se encontraron. 5 búsquedas al día.', en: 'Real businesses in your city and niche, with the page where they were found. 5 searches a day.' },
  },
  {
    title: { es: 'Daniel, tu asistente de IA', en: 'Daniel, your AI assistant' },
    text: { es: 'Te ayuda a escribir tu oferta, tus mensajes y a preparar cada llamada de venta.', en: 'Helps you write your offer, your messages and prepare every sales call.' },
  },
  {
    title: { es: 'Estudio de voz', en: 'Voice studio' },
    text: { es: 'Convierte textos en audio con voces reales y descárgalo en MP3 para anuncios y asistentes.', en: 'Turn text into audio with real voices and download the MP3 for ads and assistants.' },
  },
];

export const STEPS: { title: T2; text: T2 }[] = [
  { title: { es: 'Describe', en: 'Describe' }, text: { es: 'Qué negocio es y qué quiere vender.', en: 'What the business is and what it sells.' } },
  { title: { es: 'Crea', en: 'Create' }, text: { es: 'La IA arma la web con portada 3D.', en: 'The AI builds the site with a 3D hero.' } },
  { title: { es: 'Ajusta', en: 'Adjust' }, text: { es: 'Pide cambios en palabras simples.', en: 'Ask for changes in plain words.' } },
  { title: { es: 'Vende', en: 'Sell' }, text: { es: 'Tú pones el precio. Lo que cobras es 100% tuyo.', en: 'You set the price. What you charge is 100% yours.' } },
];

export const FAQ: { q: T2; a: T2 }[] = [
  {
    q: { es: '¿Qué pasa después de pagar?', en: 'What happens after I pay?' },
    a: { es: 'Activamos tu cuenta y entras a 4haus Studio con tu correo de Google. Desde ese momento puedes crear tu primera web.', en: 'We activate your account and you sign in to 4haus Studio with your Google email. You can create your first website right away.' },
  },
  {
    q: { es: '¿Es una suscripción?', en: 'Is it a subscription?' },
    a: { es: 'No. El Pack Inicial (7 USD) y el Plan Creador (27 USD) son pagos únicos: usas tu saldo de maquetas y descargas a tu ritmo. Solo la Comunidad (47 USD) es mensual y puedes cancelarla cuando quieras.', en: 'No. The Starter Pack (7 USD) and the Creator Plan (27 USD) are one-time payments: you use your mockups and downloads at your own pace. Only the Community (47 USD) is monthly and you can cancel anytime.' },
  },
  {
    q: { es: '¿Qué es una maqueta y qué es una descarga?', en: 'What is a mockup and what is a download?' },
    a: { es: 'Una maqueta es una web creada con IA que ves con marca de agua. Una descarga es la web final sin marca de agua, lista para entregar a tu cliente. Bajar otra vez la misma web no gasta otra descarga.', en: 'A mockup is an AI-made website you see with a watermark. A download is the final website without the watermark, ready to deliver. Downloading the same website again does not use another download.' },
  },
  {
    q: { es: '¿4haus se queda con parte de mis ventas?', en: 'Does 4haus take a cut of my sales?' },
    a: { es: 'No. Lo que cobras a tus clientes es 100% tuyo. Tú decides el precio.', en: 'No. What you charge your clients is 100% yours. You set the price.' },
  },
  {
    q: { es: '¿Necesito saber programar o diseñar?', en: 'Do I need to code or design?' },
    a: { es: 'No. Escribes lo que quieres como se lo dirías a una persona. Si sabes diseño, puedes adjuntar tus referencias.', en: 'No. You write what you want the way you would tell a person. If you design, you can attach references.' },
  },
  {
    q: { es: '¿El hosting y el dominio están incluidos?', en: 'Are hosting and domain included?' },
    a: { es: 'No. Se contratan aparte según los precios vigentes; podemos ayudarte a publicar la web de tu cliente.', en: 'No. They are purchased separately at current prices; we can help you publish your client’s site.' },
  },
  {
    q: { es: '¿Me garantizan clientes o ingresos?', en: 'Do you guarantee clients or income?' },
    a: { es: 'No. 4haus te da las herramientas y el método; los resultados dependen de tu trabajo y tu mercado.', en: 'No. 4haus gives you the tools and the method; results depend on your work and your market.' },
  },
];

/** Testimonios reales con permiso. Vacío = la sección no se muestra. */
export const TESTIMONIALS: { name: string; role: T2; quote: T2; photo?: string }[] = [];

export const SHOWCASE = [
  { src: '/landing/tpl-portada-cinematica-scroll.jpg', name: { es: 'Cinemática 4D', en: 'Cinematic 4D' } },
  { src: '/landing/tpl-home-4haus-cristal.jpg', name: { es: 'Estudio de IA', en: 'AI studio' } },
  { src: '/landing/tpl-portada-producto-tech.jpg', name: { es: 'Producto tecnológico', en: 'Tech product' } },
  { src: '/landing/tpl-portada-ingenieria-precision.jpg', name: { es: 'Ingeniería', en: 'Engineering' } },
  { src: '/landing/tpl-portada-educacion-ciencia.jpg', name: { es: 'Educación', en: 'Education' } },
  { src: '/landing/tpl-portada-entretenimiento-gaming.jpg', name: { es: 'Entretenimiento', en: 'Entertainment' } },
];
