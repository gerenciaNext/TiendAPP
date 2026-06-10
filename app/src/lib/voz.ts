// Voz: dictado (Web Speech API, es-CO) + lectura "Que me lo lea" (speechSynthesis).
// Todo flujo de voz tiene equivalente táctil; si el navegador no soporta, degrada.

export function vozDisponible(): boolean {
  return typeof window !== 'undefined' && (
    'SpeechRecognition' in window || 'webkitSpeechRecognition' in window
  );
}

type RecCallbacks = {
  onResultado: (texto: string) => void;
  onFin?: () => void;
  onError?: (e: string) => void;
};

export function escuchar({ onResultado, onFin, onError }: RecCallbacks): { detener: () => void } | null {
  const Rec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
  if (!Rec) {
    onError?.('no-soportado');
    return null;
  }
  const rec = new Rec();
  rec.lang = 'es-CO';
  rec.interimResults = false;
  rec.maxAlternatives = 3;
  rec.continuous = false;
  rec.onresult = (ev: any) => {
    const texto = ev.results?.[0]?.[0]?.transcript ?? '';
    if (texto) onResultado(texto.trim());
  };
  rec.onerror = (ev: any) => onError?.(ev?.error ?? 'error');
  rec.onend = () => onFin?.();
  try {
    rec.start();
  } catch {
    onError?.('start');
  }
  return {
    detener: () => {
      try {
        rec.stop();
      } catch {
        /* ignore */
      }
    },
  };
}

let vocesCache: SpeechSynthesisVoice[] = [];
function vozEspanol(): SpeechSynthesisVoice | undefined {
  if (typeof speechSynthesis === 'undefined') return undefined;
  if (!vocesCache.length) vocesCache = speechSynthesis.getVoices();
  return (
    vocesCache.find((v) => /es[-_]CO/i.test(v.lang)) ||
    vocesCache.find((v) => /^es/i.test(v.lang)) ||
    vocesCache[0]
  );
}

if (typeof speechSynthesis !== 'undefined') {
  speechSynthesis.onvoiceschanged = () => {
    vocesCache = speechSynthesis.getVoices();
  };
}

export function leer(texto: string) {
  if (typeof speechSynthesis === 'undefined') return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(texto);
  u.lang = 'es-CO';
  const v = vozEspanol();
  if (v) u.voice = v;
  u.rate = 0.98;
  u.pitch = 1;
  speechSynthesis.speak(u);
}

export function detenerLectura() {
  if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
}
