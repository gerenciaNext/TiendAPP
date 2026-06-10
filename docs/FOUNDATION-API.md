# Foundation API — TiendAPP PWA (referencia para construir módulos)

TODO ya está en `app/src`. NO modificar la base; solo IMPORTAR de ella. Idioma: español es-CO, cero anglicismos. Moneda COP sin decimales.

## Convenciones de UI (Tailwind, en `index.css`)
- Clases: `btn`, `btn-verde`, `btn-azul`, `btn-gris`, `btn-rojo`, `btn-principal` (verde 80dp ancho completo), `tarjeta`, `chip`, `input-grande`.
- Colores: `marca-600` (azul), `verde`, `amarillo-franja`/`amarillo-borde`, `rojo`, `tinta`, `humo`.
- Tamaños cifra: `text-cifra` (≈40pt), `text-cifra-xl` (≈56pt). Tap targets `min-h-toque` (56px), `min-h-boton`/`min-h-[80px]`.
- Botones SIEMPRE con icono + texto en español. Sin modales de confirmación: usar franja amarilla Deshacer.

## Layout y componentes (`src/ui`)
- `Layout({titulo, atras?, nav?, children})` — header + scroll + nav inferior. Úsalo en páginas principales.
- `Header({titulo, atras?})`, `NavInferior` (Vender/Mi mercancía/Fiados/Más).
- `TecladoNumerico({valorInicial?, onCambio, comoPesos?})` — teclado grande de montos.
- `BotonVoz({onTexto, etiqueta?})` — dictado por voz (degrada a texto).
- `Avatar({nombre, foto?, size?})`, `HojaInferior({abierto,onCerrar,titulo?,children})` (bottom sheet), `Vacio({icono,texto})`, `Cargando({texto?})`.

## Estado global (`src/state`)
- `useApp()` → `{ tienda, recargarTienda(), modoAyudante, setModoAyudante, soloLectura, syncPendientes, mostrarFranja(texto,onDeshacer,segundos=30), cerrarFranja, franja }`.
- `useCarrito()` → `{ items, total, agregarProducto(p), agregarGenerico(nombre,precio), cambiarCantidad(idx,delta), setCantidad(idx,n), cambiarPrecio(idx,precio), eliminar(idx), vaciar(), restaurar(items) }`.

## Formato (`src/lib/format`)
- `pesos(n)` → "$1.500"; `numero(n)`; `horaCorta(d)`; `fechaCorta(d)`; `fechaLarga(d)`; `claveDia(d?)` (YYYY-MM-DD Bogotá); `diasDesde(d)`.

## Sonido/voz (`src/lib/sonido`, `src/lib/voz`)
- `vibrar(p)`, `bipExito()`, `bipEscaneo()`, `bipPago()`, `bipError()`.
- `leer(texto)` (TTS es-CO "Que me lo lea"), `detenerLectura()`, `escuchar({onResultado,onFin,onError})`, `vozDisponible()`.

## API/red (`src/lib/api`)
- `API_BASE`, `apiFetch(path, init?, timeoutMs?)`, `apiOnline()`.

## Datos / repos (todo offline-first, Dexie)
`src/db/repos.ts`:
- `CATALOGO` (ProductoCatalogo[]), `CATEGORIAS` (string[]).
- `getTienda()`, `guardarTienda(t)`, `getAjuste(k,def)`, `setAjuste(k,v)`.
- `listarProductos()`, `productosActivos()`, `getProducto(id)`, `frecuentes(n=16)`, `esOtro(p)`, `fijarProducto(id,bool)`.
- `activarDelCatalogo(cat,precio,stock=0)`, `crearProducto({nombre,precio,...})`, `actualizarPrecio(id,precio)`, `ajustarStock(id,nuevoStock,motivo)`, `recibirMercancia(id,unidades)`, `porAgotarse(p)`, `buscarPorEan(ean)`, `catalogoPorEan(ean)`.

`src/db/ventas.ts`: `registrarVenta({items,pagos,descuento?,hechaPor?,clienteFiadoId?,esPrueba?})`, `anularVenta(id,motivo?)`, `ventasDelDia(dia?)`, `ultimaVentaReal()`.

`src/db/fiado.ts`: `listarClientes()`, `clientesPorFrecuencia()`, `clientesConSaldo()`, `getCliente(id)`, `crearCliente(nombre,foto?,tel?)`, `fiar(clienteId,monto,ventaId?)`, `abonar(clienteId,monto,metodo?)`, `ajustarSaldo(clienteId,nuevoSaldo,motivo)`, `movimientosCliente(id)`, `setTelefonoCliente(id,tel)`, `resumenCartera()` → `{total,segmentos:{menor30,d30a60,d60a90,mayor90}}`.

`src/db/proveedores.ts`: `PROVEEDORES_SUGERIDOS`, `listarProveedores()`, `getProveedor(id)`, `crearProveedor({nombre,empresa?,telefono?,foto?})`, `registrarPedido(prov,items)`, `pedidosDeProveedor(id)`, `cambiarEstadoPedido(id,estado)`, `mensajePedido(prov,items,tienda,municipio)`, `waLink(tel,mensaje)`.

`src/db/reportes.ts`: `resumenDelDia(dia?)` → `{dia,total,numVentas,porMetodo,fiadoDado,abonosRecibidos}`, `totalDia(offset)`, `topProductos(dias=1,limite=10)`, `comparativoSemanal()` → `{estaSemana,semanaPasada}`, `cerrarCaja(efectivoContado?)`, `ultimoCierre(dia?)`, `textoResumenVoz(r,ayer)`.

`src/db/dian.ts`: `generarDee(venta)`, `anularDee(ventaId)`, `listarDee()`, `comprobantePara(venta)`.

`src/db/busqueda.ts`: `buscar(q)` → `ResultadoBusqueda[]` `{tipo:'tienda'|'catalogo', productoTienda?, catalogo?, nombre, precio}`.

`src/db/seed.ts`: `tiendaExiste()`, `resetTodo()`, `crearTiendaInicial({nombre,dueno,telefono,municipio,...})`, `sembrarDemo()`.

`src/db/sync.ts`: `encolar(tipo,payload)`, `pendientes()`, `procesarCola()`, `iniciarSync()`.

## Tipos (`src/types.ts`)
`ProductoCatalogo, Tienda, ProductoTienda, ItemCanasta, PagoVenta, Venta, ClienteFiado, MovimientoFiado, Proveedor, PedidoProveedor, ItemPedido, DocumentoDee, OpSync, CierreCaja`. MetodoPago = 'efectivo'|'qr'|'tarjeta'|'fiado'.

## Para usar la cámara/escáner: `html5-qrcode` (Html5Qrcode). QR de cobro: `qrcode` (QRCode.toDataURL).

## Reglas
- Cada página exporta `default`. Usa `useNavigate`/`useParams` de react-router-dom.
- Vocabulario EXACTO: "Vender", "Cobrar", "Mi mercancía", "Fiados", "Pedir mercancía", "Recibí mercancía", "Le fié", "Le abonó", "Pago todo", "Cierre de caja", "Que me lo lea", "Por agotarse", "Otro".
- Accesibilidad: textos 18pt+, cifras grandes, botones grandes, alto contraste.
