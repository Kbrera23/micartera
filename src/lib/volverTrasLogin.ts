/**
 * Recuerda a qué página iba el usuario cuando se le pidió iniciar sesión
 * (p. ej. la vuelta del banco: /conectar-banco?code=…&state=…), para llevarle
 * allí después en vez de al inicio. Solo rutas internas.
 */
const CLAVE = 'micartera:volver-a';

export const esRutaInterna = (r: unknown): r is string =>
  typeof r === 'string' && r.startsWith('/') && !r.startsWith('//') && !r.startsWith('/auth');

export const recordarDestino = (ruta: string) => {
  if (!esRutaInterna(ruta) || ruta === '/') return;
  try { sessionStorage.setItem(CLAVE, ruta); } catch { /* sin almacenamiento */ }
};

/** Devuelve el destino guardado (y lo olvida), o '/' si no hay ninguno válido. */
export const consumirDestino = (preferido?: unknown): string => {
  let guardado: string | null = null;
  try { guardado = sessionStorage.getItem(CLAVE); sessionStorage.removeItem(CLAVE); } catch { /* nada */ }
  if (esRutaInterna(preferido)) return preferido;
  return esRutaInterna(guardado) ? guardado : '/';
};
