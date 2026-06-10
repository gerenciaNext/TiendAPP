import { useRef, useState } from 'react';

// Captura una foto con la cámara del celular (o galería) y la entrega como
// dataURL base64. Usa <input capture> nativo: funciona sin permisos especiales
// y degrada a "elegir archivo" en equipos sin cámara.
export function CapturaFoto({
  etiqueta,
  onFoto,
  procesando,
}: {
  etiqueta: string;
  onFoto: (dataUrl: string) => void;
  procesando?: boolean;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [previa, setPrevia] = useState<string>('');

  const alElegir = (e: React.ChangeEvent<HTMLInputElement>) => {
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
      <input
        ref={ref}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={alElegir}
      />
      {previa ? (
        <img src={previa} alt="Foto tomada" className="max-h-56 rounded-xl2 object-contain shadow-tarjeta" />
      ) : null}
      <button
        onClick={() => ref.current?.click()}
        disabled={procesando}
        className="btn-azul w-full text-xl disabled:opacity-50"
      >
        {procesando ? '⏳ Leyendo…' : `📷 ${etiqueta}`}
      </button>
    </div>
  );
}
