import { useCallback, useEffect, useRef, useState } from 'react';
import { pedirCamara } from '../lib/permisos';
import { bipEscaneo, vibrar } from '../lib/sonido';

// ============================================================
// CamaraEnVivo — Captura con la cámara EN VIVO (getUserMedia).
// ------------------------------------------------------------
// Abre la cámara trasera, muestra el video, captura un cuadro a JPEG y lo
// entrega como dataURL. Requiere contexto seguro (https/localhost). Si el
// permiso se niega o el equipo no soporta getUserMedia, cae a un <input
// capture> (cámara nativa / galería) que funciona en cualquier caso.
// Siempre hay equivalente táctil; el demo nunca se queda sin alternativa.
// ============================================================
export function CamaraEnVivo({
  etiqueta,
  onFoto,
  procesando,
  calidad = 0.82,
}: {
  etiqueta: string;
  onFoto: (dataUrl: string) => void;
  procesando?: boolean;
  calidad?: number;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [lista, setLista] = useState(false);
  const [previa, setPrevia] = useState('');
  const [error, setError] = useState('');

  const detener = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  const iniciar = useCallback(async () => {
    setError('');
    setPrevia('');
    const r = await pedirCamara('environment');
    if (!r.ok || !r.stream) {
      setError(r.mensaje ?? 'No pudimos abrir la cámara.');
      setLista(false);
      return;
    }
    streamRef.current = r.stream;
    if (videoRef.current) {
      videoRef.current.srcObject = r.stream;
      try {
        await videoRef.current.play();
      } catch {
        /* autoplay puede requerir gesto; el video igual se ve */
      }
    }
    setLista(true);
  }, []);

  useEffect(() => {
    iniciar();
    return () => detener();
  }, [iniciar, detener]);

  const capturar = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement('canvas');
    // Limitar el lado mayor a 1280px para no gastar RAM en gama baja.
    const max = 1280;
    const escala = Math.min(1, max / Math.max(video.videoWidth, video.videoHeight));
    canvas.width = Math.round(video.videoWidth * escala);
    canvas.height = Math.round(video.videoHeight * escala);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', calidad);
    bipEscaneo();
    vibrar();
    setPrevia(dataUrl);
    detener();
    setLista(false);
    onFoto(dataUrl);
  };

  const repetir = () => {
    setPrevia('');
    iniciar();
  };

  const alElegirArchivo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const url = String(reader.result);
      setPrevia(url);
      onFoto(url);
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="flex flex-col items-center gap-3">
      {/* Respaldo universal: cámara nativa / galería */}
      <input ref={fileRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={alElegirArchivo} />

      {previa ? (
        <>
          <img src={previa} alt="Foto tomada" className="max-h-72 w-full rounded-xl2 object-contain shadow-tarjeta" />
          {!procesando && (
            <button onClick={repetir} className="btn-gris w-full text-lg">
              🔄 Repetir foto
            </button>
          )}
          {procesando && <p className="text-lg font-semibold text-marca-700">⏳ Analizando…</p>}
        </>
      ) : error ? (
        <div className="tarjeta flex w-full flex-col gap-3 p-4">
          <p className="text-lg font-semibold text-rojo">{error}</p>
          <button onClick={() => fileRef.current?.click()} className="btn-azul w-full text-lg">
            🖼️ Elegir foto de la galería
          </button>
          <button onClick={iniciar} className="btn-gris w-full text-base">
            🔄 Reintentar cámara
          </button>
        </div>
      ) : (
        <>
          <div className="w-full overflow-hidden rounded-xl2 border-4 border-marca-600 bg-black">
            <video ref={videoRef} playsInline muted className="h-auto w-full" style={{ minHeight: 240 }} />
          </div>
          <button onClick={capturar} disabled={!lista || procesando} className="btn-principal disabled:opacity-50">
            📸 {etiqueta}
          </button>
          <button onClick={() => fileRef.current?.click()} className="btn-gris w-full text-base">
            🖼️ Mejor elegir de la galería
          </button>
        </>
      )}
    </div>
  );
}
