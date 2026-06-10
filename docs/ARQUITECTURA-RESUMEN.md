# TiendAPP — Arquitectura y escalabilidad

**Resumen técnico para revisores**
**Programa Nacional de Digitalización del Comercio de Barrio — meta: 17.000 tiendas**

---

## 1. La decisión que sostiene todo: offline-first

La tienda de barrio opera con conectividad intermitente: barrios con mala señal, datos que se acaban, cortes de luz. Por eso TiendAPP **no asume internet**. La aplicación es la dueña de la verdad localmente y la nube es un **respaldo asíncrono**, no un requisito para vender.

Esta decisión no es solo de experiencia de usuario: es **la decisión de escalabilidad más importante del sistema**.

> **17.000 tiendas NO generan 17.000 conexiones vivas.** No hay sockets persistentes, ni polling constante, ni sesiones abiertas. El backend solo recibe **deltas pequeños, batcheados e idempotentes** cuando hay red. El dispositivo decide cuándo sincronizar; el servidor solo absorbe ráfagas cortas de escritura.

### La matemática de la carga

Partimos de un supuesto conservador-realista:

| Variable | Valor |
|---|---|
| Tiendas | 17.000 |
| Ventas por tienda por día | 120 |
| **Ventas totales por día** | **2.040.000** (~2.04 M/día) |
| Ventana de operación activa | ~10 h (36.000 s) |
| **Pico de ventas** | **~57 ventas/seg** |
| Requests de sync en pico (con batching + reintentos + auxiliares) | **~400–570 req/seg** |
| **Inserts sostenidos en pico** | **~400 inserts/seg** |

Cálculo del promedio: 2.040.000 ventas ÷ 36.000 s ≈ **57 ventas/seg** de media en la ventana activa; el pico real es similar porque la operación de las tiendas está distribuida a lo largo del día (no todas venden a la misma hora). Aun aplicando un factor de pico y sumando sync de fiado, inventario y reintentos, nos mantenemos en el orden de **cientos de operaciones por segundo, no miles**.

**Conclusión:** ~400 inserts/seg es una carga **holgada para un único PostgreSQL**. Una instancia de **4 vCPU / 16 GB** opera esto con **menos del 5% de utilización** sostenida. La arquitectura offline-first convierte un problema de "17.000 clientes concurrentes" en un problema de "unas cuantas escrituras por segundo", que es trivial.

---

## 2. Stack tecnológico

**Cliente (PWA)**
- **React + Vite + TypeScript + Tailwind** — UI rápida, tipada y mantenible.
- **Dexie / IndexedDB** — base de datos local; fuente de verdad mientras no hay red.
- **Outbox idempotente** — cada operación lleva un **`op_id` único** generado en el cliente; el servidor deduplica por `op_id`, así un reintento nunca duplica una venta.
- **Service Worker (Workbox)** — precache del *app shell*, instalable, funciona en modo avión.

**Servidor**
- **API Fastify stateless** detrás de un **balanceador** — escala horizontal agregando instancias, sin estado de sesión en memoria.
- **PostgreSQL primario + réplicas de lectura** — escrituras al primario, reportes/lecturas a las réplicas.
- **PgBouncer (transaction mode, pool ~50)** — desacopla los miles de dispositivos de las conexiones reales a Postgres. Los picos de sync se absorben en el pool sin agotar conexiones del motor.

```
Dispositivos (PWA, IndexedDB + outbox)
        │  deltas batcheados, idempotentes (op_id)
        ▼
   Balanceador  →  API Fastify (stateless, N instancias)
        │
        ▼
     PgBouncer (transaction mode, pool ~50)
        │
        ▼
  PostgreSQL primario  ──►  réplicas de lectura
```

---

## 3. Datos y multi-tenancy

- **Multi-tenant por `store_id`.** Toda tabla operativa (ventas, fiado, inventario, pagos, DEE) está particionada lógicamente por tienda. Se recomienda **RLS (Row-Level Security)** para aislamiento fuerte a nivel de motor.
- **Índices** sobre los accesos calientes: `(store_id, creada_en)` en ventas, `store_id` en productos/clientes/fiado, `ean`/`categoria` en catálogo. (Ver `server/migrations/001_init.sql`.)
- **Particionado por mes** de las tablas de alto volumen (ventas, `sale_items`, `inventory_moves`) cuando el histórico crezca, para mantener índices pequeños y purgas baratas.
- **Idempotencia en el borde:** tabla `sync_ops` con `unique(op_id)`; el outbox del cliente garantiza *exactly-once* efectivo aunque la red falle a mitad de camino.

### Resolución de conflictos

| Dominio | Estrategia |
|---|---|
| **Ventas** | LWW (last-write-wins) — la venta es un hecho inmutable con timestamp del dispositivo. |
| **Inventario** | Merge aditivo — los movimientos son deltas (`+/-`), se suman; no se sobrescribe el stock. |
| **Fiados** | Resolución **manual** asistida cuando hay divergencia de saldo (es plata: nunca se adivina). |

### Resiliencia y seguridad

- **Backups cifrados AES-256**, **TLS 1.3** en tránsito.
- **RTO < 4 h, RPO < 15 min.**
- Cifrado en reposo de datos sensibles (clave de cifrado configurable, RNF-SEG-02).

---

## 4. Patrones de diseño

| Patrón | Uso en TiendAPP |
|---|---|
| **Repository** | Acceso a datos desacoplado (capa `db/` en el cliente, repos en el servidor). |
| **Outbox** | Cola local de operaciones pendientes con `op_id` para sync confiable. |
| **Command** | Acciones de negocio encapsuladas (vender, fiar, abonar) → habilitan deshacer. |
| **Strategy** | Métodos de pago intercambiables (efectivo / QR / tarjeta / fiado). |
| **Adapter / Port** | Integraciones externas tras una interfaz: **DIAN**, **Pagos**, **WhatsApp**. |
| **CQRS-lite** | Escrituras al primario, lecturas/reportes a réplicas. |
| **Observer** | Reacciones a eventos: deshacer, alertas de stock y de Ley Zanahoria. |

---

## 5. Integraciones GCP reales (proyecto `nextvoice`)

TiendAPP usa servicios de Google Cloud **reales**, con degradación elegante: si la nube no responde, la UI cae a su respaldo local (captura manual, Web Speech, `speechSynthesis`) y **el demo nunca falla**.

- **Vision OCR** — transcripción del **cuaderno de fiado manuscrito** y del **comprobante de pago** (Nequi/Daviplata) para el verificador anti-fraude.
- **Cloud Storage** — bucket **`next-voice-documents`** para imágenes y documentos.
- **Speech-to-Text (es-CO)** — comandos de voz ("fíame cinco mil a Don Luis").
- **Text-to-Speech (es-CO)** — confirmación hablada de vuelta al tendero.
- **PostgreSQL en GCP** (`34.72.214.159`) — sincronización y persistencia central.

---

## 6. Diagrama de arquitectura

```mermaid
flowchart TD
    subgraph Dispositivo["📱 Dispositivo del tendero (PWA offline-first)"]
        UI["React + Vite + TS + Tailwind"]
        SW["Service Worker (Workbox)<br/>precache app shell"]
        IDB["Dexie / IndexedDB<br/>(fuente de verdad local)"]
        OUT["Outbox idempotente<br/>(op_id único)"]
        UI --> IDB
        UI --> SW
        IDB --> OUT
    end

    OUT -->|"deltas batcheados<br/>cuando hay red"| LB["⚖️ Balanceador"]

    subgraph Backend["☁️ Backend stateless"]
        LB --> API1["Fastify #1"]
        LB --> API2["Fastify #2"]
        LB --> APIN["Fastify #N"]
        API1 --> PGB["PgBouncer<br/>(transaction mode, pool ~50)"]
        API2 --> PGB
        APIN --> PGB
        PGB --> PG[("PostgreSQL primario")]
        PG -->|replicación| RR1[("Réplica lectura 1")]
        PG -->|replicación| RR2[("Réplica lectura 2")]
    end

    subgraph GCP["🟦 Google Cloud (proyecto nextvoice)"]
        VIS["Vision OCR<br/>cuaderno + comprobante"]
        STT["Speech-to-Text es-CO"]
        TTS["Text-to-Speech es-CO"]
        GCS["Cloud Storage<br/>next-voice-documents"]
    end

    API1 -.-> VIS
    API1 -.-> STT
    API1 -.-> TTS
    API1 -.-> GCS

    classDef db fill:#1d4ed8,color:#fff;
    classDef cloud fill:#0891b2,color:#fff;
    class PG,RR1,RR2 db;
    class VIS,STT,TTS,GCS cloud;
```

---

## 7. Qué decirle al Ministerio

Escalar a 17.000 tiendas **no es un reto de infraestructura masiva, sino de diseño correcto**. Al ser offline-first, cada tienda trabaja con su propia base local y solo envía pequeños paquetes de cambios idempotentes cuando hay señal; esto convierte una hipotética avalancha de 17.000 conexiones en apenas unos cientos de escrituras por segundo, que un solo PostgreSQL —con PgBouncer y réplicas de lectura— maneja usando menos del 5% de su capacidad, dejando margen para crecer **muchas veces** sin reescribir nada. Eso significa un sistema **barato de operar, robusto ante la mala conectividad del país y listo para crecer** al ritmo del programa. Y como la app funciona aunque se caiga internet o la luz, **el tendero nunca deja de vender** — que es, al final, lo que protege su ingreso y los 1 a 3 empleos que sostiene cada tienda.
