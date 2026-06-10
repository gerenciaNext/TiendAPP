import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { leer, detenerLectura } from '../../lib/voz';
import { bipExito, bipPago } from '../../lib/sonido';
import { BotonVoz } from '../../ui/BotonVoz';
import { MunicipioAutocomplete } from '../../ui/MunicipioAutocomplete';
import { CATALOGO, CATEGORIAS, activarDelCatalogo, guardarTienda } from '../../db/repos';
import { crearTiendaInicial, sembrarDemo } from '../../db/seed';
import { registrarVenta } from '../../db/ventas';
import { useApp } from '../../state/AppContext';
import { pesos } from '../../lib/format';
import type { ItemCanasta, PagoVenta, ProductoCatalogo } from '../../types';

// Pasos del asistente (RF-ONB). Meta: menos de 8 minutos, práctico y saltable.
type Paso = 'bienvenida' | 'preguntas' | 'confirmacion' | 'sms' | 'catalogo' | 'primeraVenta';
const ORDEN: Paso[] = ['bienvenida', 'preguntas', 'confirmacion', 'sms', 'catalogo', 'primeraVenta'];

// ~12 productos comunes preseleccionados para que la activación sea rápida.
const PRESELECCION = [
  'COCA-PERS-400', 'COCA-15L', 'AGUA-CRISTAL-600', 'BIMBO-TAJADO-GR',
  'RAMO-CHOCORRAMO', 'DIANA-ARROZ-1000', 'PANELA-CUADRADA', 'MARGARITA-NAT',
  'NOEL-SALTIN-3T', 'COLOMBINA-BONBONBUM', 'JET-CHOCOLATINA', 'FAMILIA-HIG-4',
];

const PREGUNTAS = [
  { clave: 'tienda', titulo: '¿Cómo se llama su tienda?', ejemplo: 'Ej: Donde Rosa', numerico: false },
  { clave: 'dueno', titulo: '¿Cuál es su nombre?', ejemplo: 'Ej: Rosa Elena', numerico: false },
  { clave: 'telefono', titulo: '¿Cuál es su número de celular?', ejemplo: 'Ej: 3201234567', numerico: true },
  { clave: 'municipio', titulo: '¿En qué municipio está su tienda?', ejemplo: 'Ej: Bucaramanga', numerico: false },
] as const;

function codigo4(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}

export default function Onboarding() {
  const nav = useNavigate();
  const { recargarTienda } = useApp();

  const [paso, setPaso] = useState<Paso>('bienvenida');
  const indice = ORDEN.indexOf(paso);

  // Datos del formulario.
  const [tienda, setTienda] = useState('');
  const [dueno, setDueno] = useState('');
  const [telefono, setTelefono] = useState('');
  const [municipio, setMunicipio] = useState('');
  const [preguntaIdx, setPreguntaIdx] = useState(0);

  // Barrio/dirección y ubicación son opcionales y NO se persisten (no podemos
  // tocar types.ts). Solo mejoran la experiencia del asistente.
  const [barrio, setBarrio] = useState('');
  const [ubicacionMsg, setUbicacionMsg] = useState('');

  function usarMiUbicacion() {
    if (!('geolocation' in navigator)) {
      setUbicacionMsg('Su equipo no comparte ubicación. No pasa nada, puede escribirla.');
      return;
    }
    setUbicacionMsg('Buscando su ubicación…');
    navigator.geolocation.getCurrentPosition(
      () => setUbicacionMsg('✅ Listo, tomamos su ubicación.'),
      () => setUbicacionMsg('No pudimos tomar la ubicación. Puede seguir sin ella.'),
      { enableHighAccuracy: false, timeout: 8000 },
    );
  }

  // Verificación SMS simulada.
  const [codigoReal, setCodigoReal] = useState(codigo4());
  const [codigoDigitado, setCodigoDigitado] = useState('');

  // Catálogo "modo Spotify".
  const [seleccion, setSeleccion] = useState<Set<string>>(new Set(PRESELECCION));
  const [precios, setPrecios] = useState<Record<string, number>>({});
  const [subPaso, setSubPaso] = useState<'elegir' | 'precios'>('elegir');

  // Primera venta guiada (simulada).
  const [ventaPaso, setVentaPaso] = useState<'agregar' | 'cobrar' | 'listo'>('agregar');
  const [enCanasta, setEnCanasta] = useState(false);

  const cocaCola = useMemo(() => CATALOGO.find((c) => c.id === 'COCA-PERS-400'), []);
  const valores: Record<string, string> = { tienda, dueno, telefono, municipio };
  const setters: Record<string, (v: string) => void> = {
    tienda: setTienda, dueno: setDueno, telefono: setTelefono, municipio: setMunicipio,
  };

  // Audio de bienvenida al montar.
  useEffect(() => {
    if (paso === 'bienvenida') {
      const t = setTimeout(() => leer('Hola, soy su nueva caja registradora. Le voy a hacer cuatro preguntas y ya puede vender.'), 400);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [paso]);

  // Lee la confirmación cuando llega a ella.
  useEffect(() => {
    if (paso === 'confirmacion') {
      leer(`Listo, ${dueno || 'patrón'}. Su tienda ${tienda || ''} está registrada en ${municipio || ''}.`);
    }
  }, [paso, dueno, tienda, municipio]);

  function avanzar() {
    detenerLectura();
    const sig = ORDEN[indice + 1];
    if (sig) setPaso(sig);
  }
  function retroceder() {
    detenerLectura();
    const prev = ORDEN[indice - 1];
    if (prev) setPaso(prev);
  }

  async function cargarDemo() {
    detenerLectura();
    await sembrarDemo();
    await recargarTienda();
    nav('/');
  }

  async function finalizar() {
    detenerLectura();
    const t = await crearTiendaInicial({
      nombre: tienda.trim() || 'Mi tienda',
      dueno: dueno.trim() || 'El dueño',
      telefono: telefono.trim(),
      municipio: municipio.trim() || 'Colombia',
    });
    await guardarTienda({ ...t, onboardingCompleto: true });
    await recargarTienda();
    nav('/');
  }

  async function activarSeleccionados() {
    for (const id of seleccion) {
      const cat = CATALOGO.find((c) => c.id === id);
      if (!cat) continue;
      const precio = precios[id] ?? cat.precio_sugerido ?? 0;
      await activarDelCatalogo(cat, precio);
    }
    bipExito();
    avanzar();
  }

  function alternarProducto(id: string) {
    setSeleccion((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  // ===================== RENDER POR PASO =====================
  if (paso === 'bienvenida') {
    return (
      <Pantalla>
        <div className="flex flex-1 flex-col items-center justify-center gap-8 text-center">
          <div className="text-7xl">🛒</div>
          <h1 className="text-4xl font-extrabold leading-snug text-marca-700">
            Hola, soy su nueva caja registradora. Le voy a hacer 4 preguntas y ya puede vender.
          </h1>
          <div className="flex gap-3">
            <button
              onClick={() => leer('Hola, soy su nueva caja registradora. Le voy a hacer cuatro preguntas y ya puede vender.')}
              className="btn-gris text-lg"
            >
              🔊 Que me lo lea
            </button>
            <button onClick={() => detenerLectura()} className="btn-gris text-lg">
              ⏸️ Pausar
            </button>
          </div>
        </div>
        <div className="flex flex-col gap-3">
          <button onClick={avanzar} className="btn-principal">
            ▶️ Empezar
          </button>
          <button
            onClick={cargarDemo}
            className="mx-auto text-base font-semibold text-gray-500 underline active:text-gray-700"
          >
            Cargar datos de demostración (Donde Rosa)
          </button>
        </div>
      </Pantalla>
    );
  }

  if (paso === 'preguntas') {
    const p = PREGUNTAS[preguntaIdx];
    const valor = valores[p.clave];
    const setVal = setters[p.clave];
    const telOk = !p.numerico || /^\d{10}$/.test(valor.trim());
    const lleno = valor.trim().length > 0 && telOk;

    const siguiente = () => {
      if (preguntaIdx < PREGUNTAS.length - 1) setPreguntaIdx((i) => i + 1);
      else avanzar();
    };
    const atras = () => {
      if (preguntaIdx > 0) setPreguntaIdx((i) => i - 1);
      else retroceder();
    };

    return (
      <Pantalla>
        <div className="flex flex-1 flex-col gap-6 pt-4">
          <p className="text-base font-semibold text-marca-500">Pregunta {preguntaIdx + 1} de 4</p>
          <h1 className="text-3xl font-extrabold leading-snug text-tinta">{p.titulo}</h1>
          {p.clave === 'municipio' ? (
            <>
              <MunicipioAutocomplete
                valor={valor}
                placeholder={p.ejemplo}
                onSeleccionar={(nombre) => setVal(nombre)}
              />
              <div className="mt-2 flex flex-col gap-2">
                <label className="text-base font-semibold text-gray-600">Barrio o dirección (opcional)</label>
                <input
                  className="input-grande text-xl"
                  value={barrio}
                  inputMode="text"
                  placeholder="Ej: Barrio La Concordia, Calle 30 #15-20"
                  onChange={(e) => setBarrio(e.target.value)}
                />
                <button onClick={usarMiUbicacion} className="btn-gris min-h-toque text-lg">
                  📍 Usar mi ubicación
                </button>
                {ubicacionMsg && <p className="text-base font-semibold text-gray-500">{ubicacionMsg}</p>}
              </div>
            </>
          ) : (
            <>
              <input
                className="input-grande text-2xl"
                value={valor}
                inputMode={p.numerico ? 'numeric' : 'text'}
                placeholder={p.ejemplo}
                autoFocus
                onChange={(e) => setVal(p.numerico ? e.target.value.replace(/\D/g, '').slice(0, 10) : e.target.value)}
              />
              {p.numerico && valor.trim().length > 0 && !telOk && (
                <p className="text-base font-semibold text-rojo">El celular debe tener 10 dígitos.</p>
              )}
              <div className="flex justify-center">
                <BotonVoz etiqueta="Dictar" onTexto={(t) => setVal(p.numerico ? t.replace(/\D/g, '').slice(0, 10) : t)} />
              </div>
            </>
          )}
        </div>
        <div className="flex gap-3">
          <button onClick={atras} className="btn-gris flex-1 text-xl">
            ← Atrás
          </button>
          <button onClick={siguiente} disabled={!lleno} className="btn-verde flex-1 text-xl disabled:opacity-40">
            Siguiente →
          </button>
        </div>
      </Pantalla>
    );
  }

  if (paso === 'confirmacion') {
    return (
      <Pantalla>
        <div className="flex flex-1 flex-col items-center justify-center gap-8 text-center">
          <div className="text-7xl">✅</div>
          <h1 className="text-4xl font-extrabold leading-snug text-marca-700">
            Listo, {dueno || 'patrón'}. Su tienda {tienda} está registrada en {municipio}.
          </h1>
          <button
            onClick={() => leer(`Listo, ${dueno}. Su tienda ${tienda} está registrada en ${municipio}.`)}
            className="btn-gris text-lg"
          >
            🔊 Que me lo lea
          </button>
        </div>
        <div className="flex gap-3">
          <button onClick={retroceder} className="btn-gris flex-1 text-xl">
            ← Atrás
          </button>
          <button onClick={avanzar} className="btn-verde flex-1 text-xl">
            Continuar →
          </button>
        </div>
      </Pantalla>
    );
  }

  if (paso === 'sms') {
    const ok = codigoDigitado === codigoReal;
    return (
      <Pantalla>
        <div className="flex flex-1 flex-col gap-6 pt-4">
          <h1 className="text-3xl font-extrabold leading-snug text-tinta">Confirmemos su celular</h1>
          <div className="tarjeta bg-marca-50 p-4 text-center">
            <p className="text-lg text-gray-600">Para el demo, su código es</p>
            <p className="text-cifra-xl font-extrabold tracking-widest text-marca-700">{codigoReal}</p>
          </div>
          <p className="text-lg text-gray-600">Escriba el código que le llegó por mensaje:</p>
          <div className="flex justify-center gap-3">
            {[0, 1, 2, 3].map((i) => (
              <input
                key={i}
                value={codigoDigitado[i] ?? ''}
                inputMode="numeric"
                maxLength={1}
                onChange={(e) => {
                  const d = e.target.value.replace(/\D/g, '').slice(0, 1);
                  const arr = codigoDigitado.split('');
                  arr[i] = d;
                  setCodigoDigitado(arr.join('').slice(0, 4));
                }}
                className="h-20 w-16 rounded-xl2 border-2 border-gray-300 text-center text-4xl font-extrabold outline-none focus:border-marca-500"
              />
            ))}
          </div>
          {codigoDigitado.length === 4 && !ok && (
            <p className="text-center text-base font-semibold text-rojo">El código no coincide. Intente otra vez.</p>
          )}
          <button
            onClick={() => {
              setCodigoReal(codigo4());
              setCodigoDigitado('');
            }}
            className="mx-auto text-base font-semibold text-marca-600 underline"
          >
            No me llegó. Reenviar
          </button>
        </div>
        <div className="flex gap-3">
          <button onClick={retroceder} className="btn-gris flex-1 text-xl">
            ← Atrás
          </button>
          <button onClick={avanzar} disabled={!ok} className="btn-verde flex-1 text-xl disabled:opacity-40">
            Confirmar →
          </button>
        </div>
      </Pantalla>
    );
  }

  if (paso === 'catalogo') {
    if (subPaso === 'elegir') {
      return (
        <Pantalla>
          <div className="flex-1 overflow-y-auto scrollbar-oculto pt-2">
            <h1 className="text-3xl font-extrabold leading-snug text-tinta">¿Qué vende en su tienda?</h1>
            <p className="mt-1 mb-4 text-lg text-gray-600">
              Toque los productos que tiene. Ya marcamos los más comunes.
            </p>
            {CATEGORIAS.map((cat) => {
              const prods = CATALOGO.filter((c) => c.categoria === cat && c.id !== 'BARRIO-OTRO');
              if (prods.length === 0) return null;
              return (
                <div key={cat} className="mb-5">
                  <h2 className="mb-2 text-xl font-bold text-marca-700">{cat}</h2>
                  <div className="grid grid-cols-2 gap-2">
                    {prods.map((c) => {
                      const sel = seleccion.has(c.id);
                      return (
                        <button
                          key={c.id}
                          onClick={() => alternarProducto(c.id)}
                          className={`relative flex min-h-[72px] items-center rounded-xl2 border-2 p-2 text-left text-base font-semibold active:scale-[0.98] ${
                            sel ? 'border-verde bg-verde/10 text-tinta' : 'border-gray-200 bg-white text-tinta'
                          }`}
                        >
                          <span className="flex-1 leading-tight">{c.nombre}</span>
                          {sel && (
                            <span className="ml-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-verde text-sm text-white">
                              ✓
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="flex flex-col gap-2 pt-2">
            <button
              onClick={() => setSubPaso('precios')}
              disabled={seleccion.size === 0}
              className="btn-verde text-xl disabled:opacity-40"
            >
              Poner precios ({seleccion.size}) →
            </button>
            <button onClick={avanzar} className="mx-auto text-base font-semibold text-gray-500 underline">
              Después lo hago
            </button>
          </div>
        </Pantalla>
      );
    }

    // Sub-paso: precios.
    const elegidos = CATALOGO.filter((c) => seleccion.has(c.id));
    return (
      <Pantalla>
        <div className="flex-1 overflow-y-auto scrollbar-oculto pt-2">
          <h1 className="text-3xl font-extrabold leading-snug text-tinta">¿A cómo los vende?</h1>
          <p className="mt-1 mb-4 text-lg text-gray-600">Ya pusimos un precio sugerido. Cámbielo si quiere.</p>
          <ul className="flex flex-col gap-2">
            {elegidos.map((c) => {
              const val = precios[c.id] ?? c.precio_sugerido ?? 0;
              return (
                <li key={c.id} className="tarjeta flex items-center gap-3 p-3">
                  <span className="flex-1 text-base font-semibold leading-tight">{c.nombre}</span>
                  <div className="flex items-center rounded-xl2 border-2 border-gray-200 px-2">
                    <span className="text-lg font-bold text-gray-500">$</span>
                    <input
                      value={val || ''}
                      inputMode="numeric"
                      onChange={(e) =>
                        setPrecios((p) => ({ ...p, [c.id]: Number(e.target.value.replace(/\D/g, '')) }))
                      }
                      className="w-24 py-3 text-right text-xl font-bold outline-none"
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
        <div className="flex gap-3 pt-2">
          <button onClick={() => setSubPaso('elegir')} className="btn-gris flex-1 text-xl">
            ← Atrás
          </button>
          <button onClick={activarSeleccionados} className="btn-verde flex-1 text-xl">
            ✅ Listo
          </button>
        </div>
      </Pantalla>
    );
  }

  // ===================== PRIMERA VENTA GUIADA =====================
  if (paso === 'primeraVenta') {
    const precioCoca = cocaCola?.precio_sugerido ?? 3000;

    const cobrar = async () => {
      const items: ItemCanasta[] = [
        {
          productoTiendaId: null,
          productId: cocaCola?.id ?? 'COCA-PERS-400',
          nombre: cocaCola?.nombre ?? 'Coca-Cola',
          cantidad: 1,
          precioUnit: precioCoca,
          precioOriginal: precioCoca,
          esGenerico: true,
        },
      ];
      const pagos: PagoVenta[] = [{ metodo: 'efectivo', monto: precioCoca, recibido: 5000, cambio: 5000 - precioCoca }];
      // esPrueba: no toca registros reales.
      await registrarVenta({ items, pagos, esPrueba: true });
      bipPago();
      setVentaPaso('listo');
    };

    return (
      <Pantalla>
        <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
          {ventaPaso === 'agregar' && (
            <>
              <h1 className="text-3xl font-extrabold text-tinta">Vamos a practicar una venta</h1>
              <p className="text-xl text-gray-600">Toque la Coca-Cola para agregarla.</p>
              <button
                onClick={() => {
                  setEnCanasta(true);
                  bipExito();
                  setVentaPaso('cobrar');
                }}
                className="flex min-h-[120px] w-56 flex-col items-center justify-center gap-2 rounded-xl2 bg-white text-2xl font-bold shadow-tarjeta active:scale-[0.98]"
              >
                <span className="text-5xl">🥤</span>
                Coca-Cola
                <span className="text-lg text-verde">{pesos(precioCoca)}</span>
              </button>
            </>
          )}

          {ventaPaso === 'cobrar' && (
            <>
              <h1 className="text-3xl font-extrabold text-tinta">¡Bien! Ya está en la canasta.</h1>
              <p className="text-xl text-gray-600">Ahora toque COBRAR.</p>
              <div className="tarjeta w-full p-4 text-left">
                <div className="flex justify-between text-xl">
                  <span>Coca-Cola</span>
                  <span className="font-bold">{pesos(precioCoca)}</span>
                </div>
              </div>
              <button onClick={cobrar} className="btn-principal">
                💵 COBRAR {pesos(precioCoca)}
              </button>
            </>
          )}

          {ventaPaso === 'listo' && (
            <>
              <div className="text-7xl">🎉</div>
              <h1 className="text-3xl font-extrabold text-verde">¡Listo!</h1>
              <p className="text-xl text-gray-700">
                Pagaron $5.000 en efectivo → Cambio {pesos(5000 - precioCoca)}.
              </p>
              <p className="text-lg text-gray-500">Así de fácil es vender. Esta venta de práctica no se guardó.</p>
            </>
          )}
        </div>
        <div className="flex flex-col gap-2">
          {ventaPaso === 'listo' ? (
            <button onClick={finalizar} className="btn-principal">
              🏪 Abrir mi tienda
            </button>
          ) : (
            <button onClick={finalizar} className="mx-auto text-base font-semibold text-gray-500 underline">
              Ya sé, vamos a vender
            </button>
          )}
        </div>
      </Pantalla>
    );
  }

  return null;
}

// Contenedor a pantalla completa, calmado y de alto contraste (sin Layout).
function Pantalla({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-full flex-col bg-humo p-5">
      {children}
    </div>
  );
}
