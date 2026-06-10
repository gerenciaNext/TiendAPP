import { useState } from 'react';
import { pesos } from '../lib/format';

// Teclado numérico grande para montos en COP.
// `modoReemplazo`: para flujos de "fijar un valor" (ajustar total/conteo/saldo)
// la primera tecla reemplaza el valor inicial en lugar de anexarse, como un
// "seleccionar todo". En los flujos de "armar un monto" (efectivo, abono) se
// mantiene el comportamiento de anexar desde cero (A-03).
export function TecladoNumerico({
  valorInicial = 0,
  onCambio,
  comoPesos = true,
  modoReemplazo = false,
}: {
  valorInicial?: number;
  onCambio?: (v: number) => void;
  comoPesos?: boolean;
  modoReemplazo?: boolean;
}) {
  const [valor, setValor] = useState(String(valorInicial || ''));
  // En modo reemplazo, el valor inicial está "seleccionado": la primera tecla
  // (o el borrar) lo limpia antes de escribir, para que escribir lo sustituya.
  const [pristino, setPristino] = useState(modoReemplazo && !!valorInicial);

  const set = (v: string) => {
    setValor(v);
    onCambio?.(Number(v || '0'));
  };
  const teclear = (d: string) => {
    if (pristino) {
      setPristino(false);
      set((d === '000' ? '0' : d).replace(/^0+(?=\d)/, ''));
      return;
    }
    set((valor + d).replace(/^0+(?=\d)/, ''));
  };
  const borrar = () => {
    if (pristino) {
      setPristino(false);
      set('');
      return;
    }
    set(valor.slice(0, -1));
  };

  const teclas = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '000', '0', '⌫'];
  return (
    <div>
      <div className="mb-3 rounded-xl2 border-2 border-gray-200 bg-white px-4 py-3 text-right text-cifra font-bold tabular-nums">
        {comoPesos ? pesos(Number(valor || '0')) : valor || '0'}
      </div>
      <div className="grid grid-cols-3 gap-2">
        {teclas.map((t) => (
          <button
            key={t}
            onClick={() => (t === '⌫' ? borrar() : teclear(t))}
            className="btn-gris min-h-toque text-2xl"
          >
            {t}
          </button>
        ))}
      </div>
    </div>
  );
}
