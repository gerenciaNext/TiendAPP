// Vibración + sonidos de confirmación (escáner, pago QR, etc.)
let ctx: AudioContext | null = null;
function audio(): AudioContext | null {
  try {
    if (!ctx) ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    return ctx;
  } catch {
    return null;
  }
}

export function vibrar(patron: number | number[] = 60) {
  try {
    if ('vibrate' in navigator) navigator.vibrate(patron);
  } catch {
    /* ignore */
  }
}

function tono(freq: number, durMs: number, tipo: OscillatorType = 'sine', vol = 0.15) {
  const a = audio();
  if (!a) return;
  if (a.state === 'suspended') a.resume().catch(() => {});
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = tipo;
  osc.frequency.value = freq;
  g.gain.value = vol;
  osc.connect(g);
  g.connect(a.destination);
  const now = a.currentTime;
  osc.start(now);
  g.gain.exponentialRampToValueAtTime(0.0001, now + durMs / 1000);
  osc.stop(now + durMs / 1000);
}

export function bipExito() {
  tono(880, 120, 'sine');
  vibrar(60);
}

export function bipEscaneo() {
  tono(1320, 90, 'square', 0.1);
  vibrar(40);
}

export function bipPago() {
  tono(660, 140, 'sine');
  setTimeout(() => tono(990, 220, 'sine'), 130);
  vibrar([80, 40, 120]);
}

export function bipError() {
  tono(220, 220, 'sawtooth', 0.12);
  vibrar([40, 40, 40]);
}

// "Venta cerrada": pequeño arpegio alegre + vibración corta de confirmación.
export function bipVentaCerrada() {
  tono(660, 110, 'sine', 0.14);
  setTimeout(() => tono(880, 110, 'sine', 0.14), 100);
  setTimeout(() => tono(1175, 180, 'sine', 0.16), 210);
  vibrar([30, 30, 60]);
}
