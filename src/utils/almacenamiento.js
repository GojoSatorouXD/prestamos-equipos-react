// =========================================================
// Funciones para guardar y leer datos en localStorage.
//
// localStorage guarda TEXTO en el navegador y sobrevive a recargar
// la página o cerrar el navegador. Por eso:
//  - al guardar se convierte el dato a texto con JSON.stringify
//  - al leer se convierte de nuevo a objeto/arreglo con JSON.parse
//
// Se usa try/catch porque localStorage puede fallar (navegación
// privada, almacenamiento lleno o datos dañados). Si falla, la
// aplicación sigue funcionando con el valor por defecto.
// =========================================================

// Nombres (claves) con los que se guarda cada dato
export const CLAVES = {
  estados: 'prestatech:estados', // { idEquipo: 'Prestado', ... }
  ubicaciones: 'prestatech:ubicaciones', // { idEquipo: { actual, original }, ... }
  historial: 'prestatech:historial', // arreglo de préstamos
  // Inventario propio de la empresa (equipos agregados, editados o
  // eliminados). Mientras no exista, se usan los 60 equipos del JSON.
  inventario: 'prestatech:inventario',
  // Colaboradores propios (agregados, editados o eliminados). Mientras no
  // exista, se usan los 11 colaboradores de ejemplo del JSON.
  colaboradores: 'prestatech:colaboradores',
  // Técnicos de TI propios (agregados, editados o eliminados). Mientras no
  // exista, se usan los 3 técnicos de ejemplo de data/tecnicos.js.
  tecnicos: 'prestatech:tecnicos',
  // Id del técnico en turno (el que registra préstamos y devoluciones), o null
  tecnicoEnTurno: 'prestatech:tecnico-en-turno',
  tema: 'prestatech:tema', // 'claro' | 'oscuro'
}

/**
 * Lee un dato. Si no existe o está dañado, devuelve "valorPorDefecto".
 */
export function leerLocal(clave, valorPorDefecto) {
  try {
    const texto = localStorage.getItem(clave)
    return texto === null ? valorPorDefecto : JSON.parse(texto)
  } catch {
    return valorPorDefecto
  }
}

// Resultados posibles de guardarLocal()
export const GUARDADO = {
  ok: 'ok',
  sinEspacio: 'sin-espacio', // localStorage lleno (unos 5 MB por sitio)
  error: 'error', // sin permiso (por ejemplo, almacenamiento bloqueado)
}

// Mensaje para el usuario cuando el navegador ya no tiene espacio
export const MENSAJE_SIN_ESPACIO =
  'El almacenamiento del navegador está lleno (unos 5 MB) y no se pudo guardar. ' +
  'Para liberar espacio, quita las fotos subidas de algunos equipos o usa enlaces de imagen.'

/**
 * Indica si un error de localStorage es "no hay espacio".
 * Cada navegador lo llama distinto: QuotaExceededError (Chrome, Edge, Safari)
 * o NS_ERROR_DOM_QUOTA_REACHED (Firefox antiguo); el código 22 es el clásico.
 */
function esErrorSinEspacio(error) {
  return error?.name === 'QuotaExceededError' || error?.name === 'NS_ERROR_DOM_QUOTA_REACHED' || error?.code === 22
}

/**
 * Guarda un dato (objeto, arreglo o texto) convertido a JSON.
 * Nunca lanza errores: devuelve si se pudo guardar.
 * @returns {'ok' | 'sin-espacio' | 'error'} uno de los valores de GUARDADO
 */
export function guardarLocal(clave, valor) {
  try {
    localStorage.setItem(clave, JSON.stringify(valor))
    return GUARDADO.ok
  } catch (error) {
    // Sin espacio o sin permiso: no se guarda, pero la app sigue funcionando
    return esErrorSinEspacio(error) ? GUARDADO.sinEspacio : GUARDADO.error
  }
}

/**
 * Borra un dato.
 */
export function borrarLocal(clave) {
  try {
    localStorage.removeItem(clave)
  } catch {
    // Nada que hacer
  }
}
