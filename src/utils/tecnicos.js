// =========================================================
// Funciones propias para el CRUD de técnicos de TI:
// validar el nombre, prepararlo y saber cuántos movimientos
// (préstamos registrados o devoluciones recibidas) tiene un técnico.
// =========================================================
import { normalizarTexto } from './equipos'

export const LIMITES_TECNICO = { min: 3, max: 60 }

// Letras (con tildes y ñ), números, espacios, puntos y guiones.
// Se permiten números para nombres de ejemplo como "Técnico 2".
const REGEX_NOMBRE_TECNICO = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9 .'-]+$/

/**
 * Valida el nombre de un técnico. Es obligatorio y no se puede repetir
 * (sin distinguir mayúsculas ni tildes: "tecnico 2" = "Técnico 2").
 *
 * @param {string} nombre
 * @param {Array} tecnicos - lista actual
 * @param {number|null} idActual - al editar, el id del propio técnico
 * @returns {string} '' si es válido, o el mensaje de error
 */
export function validarTecnico(nombre, tecnicos, idActual = null) {
  const limpio = nombre.trim().replace(/\s+/g, ' ')
  const { min, max } = LIMITES_TECNICO
  if (limpio === '') return 'El nombre del técnico es obligatorio.'
  if (!REGEX_NOMBRE_TECNICO.test(limpio)) return 'El nombre solo puede tener letras, números, espacios, puntos y guiones.'
  if (limpio.length < min || limpio.length > max) return `El nombre debe tener entre ${min} y ${max} caracteres.`
  const repetido = tecnicos.some(
    (tecnico) => tecnico.id !== idActual && normalizarTexto(tecnico.nombreCompleto) === normalizarTexto(limpio),
  )
  if (repetido) return 'Ya hay un técnico con ese nombre.'
  return ''
}

/**
 * Limpia el nombre antes de guardarlo (sin espacios repetidos ni a los lados).
 * Devuelve un objeto NUEVO sin id.
 */
export function prepararTecnico(nombre) {
  return { nombreCompleto: nombre.trim().replace(/\s+/g, ' ') }
}

/**
 * Cuenta los movimientos de un técnico en el historial: préstamos que
 * registró ("Prestado por") + devoluciones que recibió ("Recibido por").
 * Un técnico con movimientos NO se puede eliminar: el historial debe
 * seguir diciendo quién atendió cada préstamo.
 */
export function contarMovimientosTecnico(historial, tecnicoId) {
  return historial.reduce((total, prestamo) => {
    let suma = total
    if (prestamo.prestadoPorId === tecnicoId) suma += 1
    if (prestamo.recibidoPorId === tecnicoId) suma += 1
    return suma
  }, 0)
}
