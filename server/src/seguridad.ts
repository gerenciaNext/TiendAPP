// ============================================================
// seguridad.ts — Hash del PIN del tendero (RNF-SEG).
// ------------------------------------------------------------
// El PIN nunca se guarda en texto plano en stores.pin. Usamos argon2id.
// Carga perezosa de argon2 para no frenar el arranque si faltara la lib.
// ============================================================

let _argon2: any = null;
async function argon2() {
  if (_argon2) return _argon2;
  _argon2 = (await import('argon2')).default;
  return _argon2;
}

/** ¿Una cadena ya parece un hash argon2 ("$argon2id$...")? */
export function esHash(valor: string | null | undefined): boolean {
  return typeof valor === 'string' && valor.startsWith('$argon2');
}

/**
 * Devuelve el hash argon2id de un PIN. Si ya viene hasheado, lo deja igual
 * (idempotente para sincronizaciones repetidas).
 */
export async function hashPin(pin: string): Promise<string> {
  if (esHash(pin)) return pin;
  const a = await argon2();
  return a.hash(pin, { type: a.argon2id });
}

/** Verifica un PIN en claro contra su hash almacenado. */
export async function verificarPin(hash: string, pin: string): Promise<boolean> {
  try {
    const a = await argon2();
    return await a.verify(hash, pin);
  } catch {
    return false;
  }
}
