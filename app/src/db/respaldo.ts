// ============================================================
// respaldo.ts — Respaldo sin internet: exporta/importa toda la tienda a
// un archivo JSON (y un resumen para QR). Resiliencia sin depender de la nube.
// ============================================================
import { db } from './schema';

const VERSION = 1;

export interface RespaldoTiendapp {
  app: 'tiendapp';
  version: number;
  creadoEn: number;
  tablas: Record<string, unknown[]>;
}

const TABLAS = [
  'tiendas', 'productos', 'ventas', 'clientes', 'movFiado', 'movInventario',
  'proveedores', 'pedidos', 'dee', 'cierres', 'ajustes',
] as const;

/** Genera el objeto de respaldo con todas las tablas locales. */
export async function generarRespaldo(): Promise<RespaldoTiendapp> {
  const tablas: Record<string, unknown[]> = {};
  for (const t of TABLAS) {
    tablas[t] = await (db as any)[t].toArray();
  }
  return { app: 'tiendapp', version: VERSION, creadoEn: Date.now(), tablas };
}

/** Dispara la descarga de un archivo .json con el respaldo. */
export async function descargarRespaldo(): Promise<string> {
  const data = await generarRespaldo();
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const fecha = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `respaldo-tiendapp-${fecha}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return a.download;
}

export interface ResultadoImportar {
  ok: boolean;
  error?: string;
  filas?: number;
}

/**
 * Restaura un respaldo desde texto JSON. Reemplaza las tablas locales.
 * No lanza: devuelve { ok:false, error } para que la UI avise con calma.
 */
export async function importarRespaldo(texto: string): Promise<ResultadoImportar> {
  try {
    const data = JSON.parse(texto) as RespaldoTiendapp;
    if (data?.app !== 'tiendapp' || !data.tablas) {
      return { ok: false, error: 'El archivo no es un respaldo de TiendAPP.' };
    }
    let filas = 0;
    await db.transaction('rw', db.tables, async () => {
      for (const t of TABLAS) {
        const registros = data.tablas[t];
        if (!Array.isArray(registros)) continue;
        await (db as any)[t].clear();
        await (db as any)[t].bulkPut(registros);
        filas += registros.length;
      }
    });
    return { ok: true, filas };
  } catch (e: any) {
    return { ok: false, error: e?.message ?? 'No se pudo leer el archivo.' };
  }
}
