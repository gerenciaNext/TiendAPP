# TiendAPP — Confianza y calidad (QA)

**Resumen de aseguramiento de calidad para la demostración**
**Programa Nacional de Digitalización del Comercio de Barrio**

---

## 1. Estado de confianza, en una frase

TiendAPP llega al demo con **build limpio, offline-first verificado y una UI 100% en español de Colombia**, respaldada por una matriz de QA exhaustiva y una revisión de código adversarial. Sabemos exactamente **qué es real y qué está simulado**, y lo decimos de frente.

---

## 2. Build y empaquetado

- **Compilación limpia:** `tsc` (TypeScript sin errores) + `vite build` exitoso.
- **PWA completa:** Service Worker activo, **precache** del *app shell* (Workbox), instalable en Android de gama baja.
- **Funciona en modo avión** desde el primer arranque tras la instalación.

---

## 3. Lenguaje, formato y cultura (es-CO)

- **Cero anglicismos en la UI.** Nada de "checkout", "dashboard", "stock" expuesto al usuario; todo en lenguaje de tendero.
- **Formato COP correcto:** `$4.500` — punto de miles, **sin decimales**.
- **Vocabulario es-CO exacto:** "fiar", "abono", "mercancía", "cuadre de caja", "tendero", "paca".
- Mensajes y confirmaciones redactados como hablaría un tendero, no un ingeniero.

---

## 4. Accesibilidad para Doña Rosa

- **Tap targets ≥ 56 dp**, con los botones principales en **80 dp** — pensados para dedos apurados y vista cansada.
- Alto contraste, textos grandes, jerarquía visual clara.
- Flujos de un toque para las acciones más frecuentes (vender, cobrar, fiar).
- Confirmación **hablada** (TTS es-CO) para no depender de la lectura en pantalla.

---

## 5. Offline-first verificado

Probado en **modo avión**:

- **Vender**, **fiar** e **inventario** funcionan completos sin señal.
- Al volver la conexión, la sincronización sube los cambios **sin duplicar** (outbox idempotente con `op_id` único).
- La base local (IndexedDB) es la fuente de verdad; la nube es respaldo.

---

## 6. Cobertura de QA: matriz exhaustiva + revisión adversarial

Se ejecutaron dos esfuerzos complementarios:

1. **Matriz de QA exhaustiva** con **trazabilidad de cada requisito** funcional (RF) y no funcional (RNF) hasta su prueba.
2. **Revisión de código adversarial** (buscando activamente romper la app, no confirmarla).

**Resultado honesto:** se identificaron **~22 incidencias**, todas en proceso de corrección **antes del demo**. Es señal de un proceso de QA serio, no de un producto frágil: lo que se mide, se arregla.

### Categorías de verificación

- **Rutas críticas:** venta, pago, fiado e inventario (de principio a fin).
- **Offline / PWA:** operación sin red, recuperación, sync sin duplicados, precache.
- **Accesibilidad WCAG AA:** contraste, tamaño de toque, foco, legibilidad.
- **Casos borde:** montos en cero, anulaciones, abonos mayores al saldo, reintentos de red, pérdida de conexión a mitad de operación, fechas/horarios (Ley Zanahoria).

---

## 7. Lo que es real vs. lo que está simulado

Transparencia total para los revisores técnicos y para el Ministerio:

| Capacidad | Estado | Detalle |
|---|---|---|
| OCR de cuaderno y comprobante | **Real** | Google Vision (proyecto `nextvoice`). |
| Voz (STT/TTS es-CO) | **Real** | Speech-to-Text y Text-to-Speech de GCP, con respaldo del navegador. |
| Persistencia y sync | **Real** | IndexedDB + PostgreSQL (GCP) con outbox idempotente. |
| **DEE / CUFE** | **Simulado (sandbox)** | Ambiente de pruebas. Marcado **solo en el menú técnico**, no en el flujo del tendero. Arquitectura lista para producción. |
| **Confirmación de pago QR** | **Simulado** | Vía webhook simulado, **con respaldo manual** para que el tendero siempre pueda confirmar. |
| **Verificación SMS** | **Simulado para el demo** | El código se **muestra en pantalla** (no se envía SMS real durante la presentación). |

Nada de lo simulado se presenta como real. Las marcas de "sandbox" son visibles para quien las deba ver, e invisibles para Doña Rosa.

---

## 8. Conclusión

TiendAPP no llega al demo con promesas: llega con **un build que compila, una app que funciona sin internet, una UI que un tendero entiende a la primera y un proceso de QA que documenta cada requisito y cada riesgo conocido.** Lo que es real, funciona. Lo que está simulado, está marcado. Esa es la base de confianza para un programa de escala nacional.
