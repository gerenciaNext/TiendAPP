# TiendAPP — El cuaderno del fiado que no se moja

**Presentación ante el Ministerio de Hacienda y Crédito Público**
**Programa Nacional de Digitalización del Comercio de Barrio**

> *Un punto de venta que funciona sin internet, hecho para el tendero de Colombia.*

---

## 1. El problema: la columna vertebral invisible de la economía

En Colombia hay cerca de **450.000 tiendas de barrio**. No son un detalle del paisaje urbano: son el primer canal de abastecimiento de millones de hogares, el cajero informal del barrio y, muchas veces, el único empleo formal de una familia.

Y están en aprietos:

- **82% reportan caída de ventas** frente a la presión de las grandes superficies, los discounters y el comercio electrónico.
- **80–90% de las transacciones siguen siendo en efectivo**, sin ningún registro que le permita al tendero saber si gana o pierde.
- Existe una **brecha digital real**: el tendero promedio tiene más de 50 años, desconfía de las "apps" y ha visto fracasar todas las que le prometieron modernizarlo con pantallas llenas de palabras en inglés.

El resultado es una **pérdida silenciosa**: el tendero no quiebra de un día para otro. Se desangra de a poco —fiado que no cobra, mercancía que se le vence, plata de la caja que no cuadra— hasta que un día cierra. Y con cada tienda que cierra, se pierde empleo, se pierde abastecimiento de proximidad y se pierde formalización.

---

## 2. La tesis: "el cuaderno del fiado que no se moja"

El tendero ya tiene una herramienta digital perfecta para él: **el cuaderno**. Es rápido, no necesita batería, no se cae, no le pide contraseña y lo entiende a la primera.

Nuestra tesis es no pelear contra el cuaderno, sino **convertirnos en el cuaderno** — uno que además suma solo, que no se moja, que no se pierde, que avisa cuándo se acaba la mercancía y que, cuando la DIAN lo exija, ya tiene todo listo.

No le pedimos al tendero que cambie. Le devolvemos su cuaderno, mejorado y a prueba de la vida real del barrio: **sin señal, con las manos ocupadas, con la luz cortada, con la clientela apurada.**

---

## 3. Quién es Doña Rosa

Doña Rosa tiene 58 años y una tienda en un barrio popular. Atiende 12 horas al día, fía a sus clientes de toda la vida, recibe Nequi cuando se lo piden y desconfía de todo lo que suene a "sistema". Apenas usa el celular para WhatsApp y para ver fotos de los nietos.

**Doña Rosa es nuestra clienta.** Si la solución no funciona para ella —sin leer manuales, sin curso, sin internet estable— no funciona para nadie. Cada decisión de producto se mide contra una sola pregunta: *¿esto lo entiende y lo usa Doña Rosa el primer día?*

---

## 4. Los tres miedos y la pérdida silenciosa

TiendAPP existe para resolver cuatro cosas concretas que le quitan el sueño al tendero:

1. **El miedo a que le roben (o se le pierda) la plata.** La caja nunca cuadra y no sabe por qué. → Cada venta, abono y gasto queda registrado; el cierre de caja cuadra solo.
2. **El miedo al fiado que no se cobra.** El cuaderno se moja, se pierde, se le olvida quién debe. → Fiado digital con foto del cliente, saldo claro y recordatorios.
3. **El miedo a la DIAN.** No sabe si está en regla y le aterra la facturación electrónica. → Postura de cumplimiento lista (DEE/CUFE) cuando le toque, sin que tenga que entender nada técnico.
4. **La pérdida silenciosa.** Mercancía que se vence, productos que se agotan en el mejor momento, descuentos que regala sin darse cuenta. → Alertas de reabastecimiento e inventario que protegen el margen.

---

## 5. Qué hace el MVP: 12 módulos

El producto es una **PWA offline-first** instalable en cualquier celular Android de gama baja. Sus 12 módulos cubren la operación completa de la tienda:

1. **Vender** — punto de venta de un toque, con productos frecuentes y teclado grande.
2. **Cobrar** — efectivo (con cálculo de cambio), QR (Nequi/Daviplata), tarjeta y fiado.
3. **Fiado** — el cuaderno digital: clientes con foto, saldos, abonos y ajustes.
4. **Mi mercancía (inventario)** — stock, precios, umbrales de stock bajo.
5. **Recibir mercancía** — entrada de pedidos y actualización de inventario.
6. **Proveedores y pedidos** — fichas, días de pedido y órdenes.
7. **Reportes y cierre de caja** — el día en números claros, cuadre automático.
8. **Escaneo / catálogo nacional** — búsqueda por código de barras y catálogo de productos de barrio.
9. **DIAN / DEE** — documento electrónico con CUFE (ambiente sandbox), listo para producción.
10. **Voz** — vender y fiar hablando, con confirmación hablada de vuelta.
11. **Usuarios y enlace familiar** — el "modo Camilo": un familiar ayuda y supervisa a distancia.
12. **Ayuda y respaldo** — tour guiado, respaldo de datos y soporte en lenguaje de tendero.

Todo funciona **en modo avión**. La nube es un respaldo, no un requisito.

---

## 6. Los momentos "wow" del demo

Estos son los momentos en que la sala entiende que esto no es otra app más:

- **OCR del cuaderno viejo.** El tendero le toma una foto a su cuaderno de fiado manuscrito y, con **Google Vision**, TiendAPP lo transcribe en clientes y saldos listos para confirmar. *Su historia entera migra en un minuto.*
- **Verificador de comprobante Nequi falso.** Un cliente muestra un "comprobante" de pago. El tendero le toma una foto y la app le dice **verificado** o **sospechoso**, comparando el monto y detectando señales de montaje. *Lo blinda contra la estafa más común del barrio.*
- **Comando de voz: "fíame cinco mil a Don Luis".** Con las manos ocupadas, el tendero habla y la venta a fiado queda registrada.
- **Confirmación hablada.** La app **le responde en voz alta** (Text-to-Speech es-CO): *"Listo, le fié cinco mil pesos a Don Luis. Su nuevo saldo es..."*. No necesita ni mirar la pantalla.
- **Tour del día.** Un recorrido guiado que le muestra al tendero cómo le fue, paso a paso.
- **Predicción de reabastecimiento.** La app le avisa qué se va a acabar antes de que se acabe, según su ritmo de ventas.
- **Ley Zanahoria.** Alerta de horario para el cumplimiento de la restricción de venta de licor, protegiéndolo de sanciones.

---

## 7. Por qué esto protege el empleo

Cada tienda de barrio sostiene entre **1 y 3 empleos** directos —el dueño y sus ayudantes, casi siempre de la misma familia o del mismo barrio. Multiplicado por las **17.000 tiendas** de la meta del programa, hablamos de **decenas de miles de empleos** que hoy están en riesgo silencioso.

TiendAPP no automatiza al tendero: lo **hace más competitivo**. Le da el control de su caja, su fiado y su inventario para que no cierre. Digitalizar la tienda de barrio no es modernizar por modernizar; es **defender el empleo de proximidad** y la red de abastecimiento más capilar del país.

---

## 8. Postura de cumplimiento DIAN / DEE

TiendAPP nace alineado con la realidad regulatoria:

- Distingue el **régimen del tendero** (no responsable de IVA vs. obligado a facturar) y adapta su comportamiento.
- Genera el **Documento Electrónico (DEE)** con su **CUFE**, hoy en **ambiente sandbox** y arquitectónicamente listo para conmutar a producción cuando la tienda lo requiera.
- Mantiene la trazabilidad completa de ventas, pagos y anulaciones, base de cualquier reporte fiscal.

El mensaje al tendero es: *cuando la DIAN le toque la puerta, usted ya está listo, y no tuvo que entender nada técnico.* El mensaje al Estado es: **formalización gradual, sin fricción y sin asustar al comerciante.**

---

## 9. Qué verán en el demo (flujo de 10 pasos)

1. **Abrir la tienda** — onboarding de Doña Rosa y pantalla principal de un toque.
2. **Vender de contado** — agregar productos frecuentes y cobrar en efectivo con cambio.
3. **Cobrar por QR** — pago Nequi/Daviplata con confirmación.
4. **Verificar un comprobante sospechoso** — foto del comprobante → veredicto.
5. **Fiar por voz** — "fíame cinco mil a Don Luis" y confirmación hablada.
6. **Migrar el cuaderno viejo** — foto del cuaderno → clientes y saldos con OCR.
7. **Recibir mercancía** — actualizar inventario y ver alertas de stock bajo.
8. **Predicción de reabastecimiento** — qué pedir antes de que se acabe.
9. **Cierre de caja** — el día cuadrado solo, en lenguaje de tendero.
10. **Modo avión** — repetir una venta y un fiado sin señal, y ver cómo sincroniza sin duplicar al volver la conexión.

---

## 10. El cierre: nuestra petición

Pedimos al Ministerio de Hacienda y al ecosistema técnico de Colombia tres cosas:

1. **Respaldar un piloto nacional** de digitalización de la tienda de barrio, comenzando con las 17.000 tiendas de la meta del programa.
2. **Acompañar la ruta de formalización** DIAN/DEE para que la transición sea gradual y sin miedo para el comerciante.
3. **Reconocer la tienda de barrio como infraestructura económica y social** que merece una herramienta digital hecha para ella, no contra ella.

> No estamos digitalizando tiendas. Estamos **protegiendo el empleo, el abastecimiento y la dignidad** de medio millón de familias que sostienen los barrios de Colombia.
>
> Empezamos por el cuaderno. Por el que no se moja.
