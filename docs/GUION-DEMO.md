# Guion del demo — TiendAPP (10 minutos)

Audiencia: altos tecnólogos y Ministerio de Hacienda. Mensaje central: **"Una caja registradora que cualquier tendero usa en 30 segundos, funciona sin internet y formaliza al comercio de barrio."**

## ⚠️ Lo más importante: HTTPS en la LAN (cámara, micrófono y OCR)
La cámara (escáner, foto del cuaderno/comprobante/producto) y el micrófono (dictado)
**solo funcionan en contexto seguro (https)**. Por eso la PWA ahora se sirve por **HTTPS**
con un certificado autofirmado.

- **URL para el celular:** `https://<IP-LAN-del-computador>:4173`
  (ej: `https://192.168.1.10:4173`). La IP es la que muestra Vite como `Network:`.
- **Primera vez en el celular** (una sola vez): Chrome dirá "La conexión no es privada".
  Tocar **"Configuración avanzada" → "Continuar a <IP> (no seguro)"**. Es el certificado
  autofirmado del demo; es normal y seguro en su propia red.
- Luego **instalar** la PWA (menú de Chrome → "Agregar a pantalla de inicio").
- El API sigue en `:8787`; la app lo consume por un **proxy same-origin `/api`**, así que
  **no hay bloqueo de "contenido mixto"** y solo se acepta **un** certificado.
- El **QR de pago** apunta al simulador de billetera en `http://<IP-LAN>:8787/pagar` (se abre
  en el segundo dispositivo; ahí no se necesita https).
- **Tip para evitar el aviso de certificado (opcional, recomendado para el demo):** usar
  [`mkcert`](https://github.com/FiloSottile/mkcert) para emitir un certificado de confianza
  local. `mkcert -install` y luego `mkcert <IP-LAN>`; apuntar Vite al `.pem`/`-key.pem`
  generados. Así Chrome del celular **no** pide "Continuar (no seguro)" y la **cámara/micrófono**
  quedan habilitados sin fricción. (Verificación en dispositivo, no es un cambio de código.)

## Checklist pre-demo (5 minutos antes)
- [ ] Computador y celular en la **misma red WiFi** (o hotspot del celular).
- [ ] Servidor arriba: `cd server && npm start` → ver "🟢 API TiendAPP escuchando".
- [ ] PWA arriba: `cd app && npm run build && npm run preview` (o `npm run dev`). Anote la **URL LAN HTTPS** (`https://<IP>:4173`).
- [ ] En el celular: abrir `https://<IP>:4173` en Chrome, aceptar el certificado ("Avanzado → Continuar") e **instalar** la PWA.
- [ ] Probar una vez que **la cámara abre** (tocar el escáner) y el **micrófono** dicta (botón 🎤). Si pide permiso, **Permitir**.
- [ ] Celular **cargado** y brillo alto.
- [ ] Tener un segundo dispositivo (o el computador) listo para abrir la página de pago QR.
- [ ] Volumen del celular activo (suena la confirmación de pago/escáner).
- [ ] (Opcional) Cargar datos demo "Donde Rosa" desde la bienvenida si se quiere mostrar reportes vivos primero.

## Flujo (10 minutos)

### 1. Onboarding en vivo (2 min) — "En menos de 8 minutos está vendiendo"
- Abrir la app por primera vez (o "Borrar datos" para reiniciar). Suena la bienvenida por voz.
- Tocar el botón verde **"Empezar"**. Responder las 4 preguntas (puede **dictar por voz**): tienda, nombre, celular, municipio.
- El **municipio** tiene **autocompletado offline** de los ~1.100 municipios del DANE (con departamento): escribir "buca" → "Bucaramanga, Santander".
- Verificación por SMS: el **código aparece en pantalla** (demo). Ingresarlo.
- **Catálogo modo Spotify:** tocar productos que vende; poner precios por categoría. "Después puede agregar más."
- **Primera venta guiada:** seguir la instrucción (Coca-Cola → Cobrar → Efectivo $5.000 → Cambio $2.000). "Esta venta de práctica no queda en sus cuentas."

> Atajo: si el tiempo apremia, en la bienvenida tocar **"Cargar datos de demostración (Donde Rosa)"** y saltar directo a vender con una tienda ya viva.

### 2. Una venta de 30 segundos (1 min) — el corazón
- En **Vender**, tocar 2-3 productos frecuentes. Mostrar el total grande y el botón **Cobrar** de ancho completo.
- Arriba de la grilla hay **chips de categoría** (⭐ Frecuentes + categorías) para encontrar rápido un producto, igual que en **Mi mercancía**.
- Cobrar en **Efectivo**: tocar atajo $10.000, ver el **Cambio en cifra gigante**.
- Aparece la **franja amarilla "Deshacer"** 30s. Tocar **Deshacer** una vez para mostrar que restituye el stock sin menús.

### 3. Cobro por QR con confirmación en vivo (2 min) — resuelve "¿sí me pagó?"
- Armar una venta y tocar **Cobrar → Nequi / QR**. Se muestra un **QR real** con el monto.
- En el segundo dispositivo (o computador) **escanear el QR** o abrir la URL que muestra → cae en la página de billetera → tocar **"Pagar con Nequi"**.
- La app del tendero **vibra + suena** y muestra **"¡Listo! Pagó $X"**. (Si no hay segundo equipo, usar el botón "Ya me pagó".)

### 4. Fiado (1.5 min) — la institución cultural de la tienda
- Cobrar una venta con **Fiar** → elegir un cliente (o crear "Don Luis" en 2 toques).
- Ir a **Fiados**: mostrar **total de cartera**, las **4 barras de antigüedad** y la ficha de un cliente. La antigüedad se cuenta desde la **deuda más vieja sin pagar**: abonar o volver a fiar **no** "rejuvenece" la cartera.
- En la ficha: **"Le abonó" → "Pago todo"**, y **"Mandarle un mensaje"** (abre WhatsApp con texto amable, nunca automático).
- Si toca **Deshacer** un abono o un "Le fié", el movimiento **se borra** y el saldo queda exactamente como estaba (sin movimientos fantasma).

### 5. Modo avión — offline real (1.5 min) — el punto fuerte del pitch
- Activar **modo avión** en el celular.
- **Vender, fiar y ver inventario** con normalidad. Aparece la franja **"X ventas por enviar. Cuando haya internet se envían solas."**
- Desactivar modo avión → mostrar que el contador de pendientes baja (se sincroniza solo).

### 6. Escáner de cámara + agregar producto (1.5 min)
- En **Vender** tocar la **cámara**. Escanear un producto → suena, vibra y entra a la canasta.
- Escanear algo **que no está**: la app ofrece **"Agregar este producto"** y **autollena nombre/imagen**
  desde el catálogo o de **Open Food Facts** por el código de barras; el tendero solo pone el precio.
- Mostrar **"Recibí mercancía"** (modo continuo): cada escaneo **suma al inventario**, no a la venta.
- **Agregar producto fácil** (`Mi mercancía → ➕ Agregar`): elegir **Escanear**, **Tomar foto**,
  **Dictar el nombre** o **Buscar en el catálogo**. Mínimo: nombre + precio.

### 6b. Cámara real: OCR del cuaderno (1 min) — RF-FIA-06
- En **Fiados → "Pasar el cuaderno"**: la **cámara en vivo** se abre, se toma la foto de la hoja,
  se envía a **Google Vision** y vuelve una lista editable de **{nombre, monto}** para confirmar
  → crea los clientes de fiado. Si Vision no responde, cae a captura manual (el demo nunca falla).
- Igual para el **comprobante** (Nequi/Daviplata) en el verificador anti-fraude del cobro por QR.

### 6c. Imágenes de producto (Rappi) — atribución Open Food Facts (ODbL)
- La grilla de **Vender**, **Mi mercancía** y la búsqueda muestran **fotos reales** de producto
  (cacheadas localmente, funcionan **offline**). Sin foto, se ve un **ícono limpio de la categoría**.

### 7. Reporte con voz (1 min) — "Que me lo lea"
- Ir a **Resumen del día**: "Hoy vendió $… en … ventas", desglose por método, comparación amable con ayer.
- Tocar **"🔊 Que me lo lea"** → lo lee en voz (es-CO). Mostrar **top productos** en cifras absolutas.
- Cerrar con **Cierre de caja**: contar efectivo y ver que cuadra. El desglose separa **Efectivo (ventas)** y **Abonos recibidos (efectivo)**, y ambos suman al efectivo esperado, así que un abono en efectivo a un fiado **ya no aparece como un falso "Sobró"**.

### Extra opcional — Modo Camilo (familia, solo lectura)
- En **Mi cuenta y familia → "Generar enlace para mi hijo"** se crea un enlace de 7 días (queda registrado en el servidor).
- Abrir ese enlace en **otro teléfono** (el del familiar): ve **ventas de hoy, cartera y productos** en **solo lectura**, con el aviso "Asistiendo a la tienda de … — Solo lectura".
- Si el enlace está vencido o revocado, muestra un mensaje claro: "Este enlace ya no está disponible. Pídale uno nuevo…".

### Extra opcional — Proveedores y pedidos (1 min)
- Atajo: desde **Más → ➕ Proveedor** se abre directo el formulario de nuevo proveedor (≤2 toques).
- En **Proveedores**: **➕ Nuevo proveedor** (nombre dictado por voz, empresa con marcas grandes sugeridas).
- Abrir una ficha: **💬 Escribir por WhatsApp** (abre `wa.me` con el pedido prellenado) y **📞 Llamar**.
- **📦 Pedir mercancía**: arma el pedido sugerido y lo manda por WhatsApp (envío simulado).

## Cierre del pitch (30 s)
- "Real: todo el POS, offline-first, cola de sync, QR y CUFE reales; **cámara/OCR (Vision), dictado (es-CO) e imágenes de producto** funcionando por **HTTPS** en la LAN."
- "Simulado de forma realista para hoy: el webhook de pago, el envío por WhatsApp y la transmisión DIAN (sandbox)."
- "Listo para 17.000 unidades: catálogo nacional con imágenes, ~1.100 municipios DANE offline, acompañamiento territorial humano y formalización gradual."

## Si algo falla en vivo (plan B)
- Sin internet en la sede: **es el mejor momento** — muestre que todo funciona offline.
- Voz no reconoce: use el teclado (todo flujo tiene equivalente táctil).
- QR no confirma: botón **"Ya me pagó (confirmar)"** en la pantalla de espera.
- Reset rápido: desde Chrome, borrar datos del sitio, o recargar datos demo desde la bienvenida.
