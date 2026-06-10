import { createContext, useContext, useState, useCallback, type ReactNode } from 'react';
import type { ItemCanasta, ProductoTienda } from '../types';

interface CarritoState {
  items: ItemCanasta[];
  total: number;
  agregarProducto: (p: ProductoTienda) => void;
  agregarGenerico: (nombre: string, precio: number) => void;
  cambiarCantidad: (idx: number, delta: number) => void;
  setCantidad: (idx: number, cant: number) => void;
  cambiarPrecio: (idx: number, precio: number) => void;
  eliminar: (idx: number) => void;
  vaciar: () => void;
  restaurar: (items: ItemCanasta[]) => void;
}

const Ctx = createContext<CarritoState | null>(null);

export function CarritoProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ItemCanasta[]>([]);

  const agregarProducto = useCallback((p: ProductoTienda) => {
    setItems((prev) => {
      const idx = prev.findIndex((i) => i.productoTiendaId === p.id && !i.esGenerico);
      if (idx >= 0) {
        const copia = [...prev];
        copia[idx] = { ...copia[idx], cantidad: copia[idx].cantidad + 1 };
        return copia;
      }
      return [
        ...prev,
        {
          productoTiendaId: p.id,
          productId: p.productId,
          nombre: p.nombre,
          cantidad: 1,
          precioUnit: p.precio,
          precioOriginal: p.precio,
          esGenerico: false,
        },
      ];
    });
  }, []);

  const agregarGenerico = useCallback((nombre: string, precio: number) => {
    setItems((prev) => [
      ...prev,
      {
        productoTiendaId: null,
        productId: 'BARRIO-OTRO',
        nombre: nombre || 'Otro',
        cantidad: 1,
        precioUnit: precio,
        precioOriginal: precio,
        esGenerico: true,
      },
    ]);
  }, []);

  const cambiarCantidad = useCallback((idx: number, delta: number) => {
    setItems((prev) => {
      const copia = [...prev];
      const nueva = copia[idx].cantidad + delta;
      if (nueva <= 0) return copia.filter((_, i) => i !== idx);
      copia[idx] = { ...copia[idx], cantidad: nueva };
      return copia;
    });
  }, []);

  const setCantidad = useCallback((idx: number, cant: number) => {
    setItems((prev) => {
      const copia = [...prev];
      if (cant <= 0) return copia.filter((_, i) => i !== idx);
      copia[idx] = { ...copia[idx], cantidad: cant };
      return copia;
    });
  }, []);

  const cambiarPrecio = useCallback((idx: number, precio: number) => {
    setItems((prev) => {
      const copia = [...prev];
      copia[idx] = { ...copia[idx], precioUnit: precio };
      return copia;
    });
  }, []);

  const eliminar = useCallback((idx: number) => {
    setItems((prev) => prev.filter((_, i) => i !== idx));
  }, []);

  const vaciar = useCallback(() => setItems([]), []);
  const restaurar = useCallback((its: ItemCanasta[]) => setItems(its), []);

  const total = items.reduce((s, i) => s + i.precioUnit * i.cantidad, 0);

  return (
    <Ctx.Provider value={{ items, total, agregarProducto, agregarGenerico, cambiarCantidad, setCantidad, cambiarPrecio, eliminar, vaciar, restaurar }}>
      {children}
    </Ctx.Provider>
  );
}

export function useCarrito(): CarritoState {
  const c = useContext(Ctx);
  if (!c) throw new Error('useCarrito fuera de CarritoProvider');
  return c;
}
