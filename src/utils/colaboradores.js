// =========================================================
// Funciones propias para el CRUD de colaboradores:
// validar el formulario, preparar los datos y saber si un
// colaborador tiene préstamos activos.
// =========================================================
import { REGEX_LETRAS, validarCorreo } from './validaciones'
import { normalizarTexto } from './equipos'

export const LIMITES_COLABORADOR = {
  nombreCompleto: { min: 5, max: 60 },
  cargo: { min: 3, max: 60 },
  area: { min: 3, max: 40 },
}

// Documento: números con o sin puntos (1.107.452.318 o 1107452318)
const REGEX_DOCUMENTO = /^[\d.]+$/

export const COLABORADOR_VACIO = {
  nombreCompleto: '',
  documento: '',
  correo: '',
  cargo: '',
  area: '',
}

// Solo los dígitos del documento, para comparar '1.107.452.318' con '1107452318'
function soloDigitos(documento) {
  return String(documento ?? '').replace(/\D/g, '')
}

/**
 * Valida los datos de un colaborador. Todos los campos son obligatorios.
 * El documento y el correo no se pueden repetir.
 *
 * @param {object} datos - { nombreCompleto, documento, correo, cargo, area }
 * @param {Array} colaboradores - lista actual
 * @param {number|null} idActual - al editar, el id del propio colaborador
 * @returns {object} errores - { campo: 'mensaje' }; vacío {} si todo está bien
 */
export function validarColaborador(datos, colaboradores, idActual = null) {
  const errores = {}
  const otros = colaboradores.filter((colaborador) => colaborador.id !== idActual)

  const nombre = datos.nombreCompleto.trim()
  const { min, max } = LIMITES_COLABORADOR.nombreCompleto
  if (nombre === '') errores.nombreCompleto = 'El nombre completo es obligatorio.'
  else if (!REGEX_LETRAS.test(nombre)) errores.nombreCompleto = 'El nombre solo puede tener letras y espacios.'
  else if (nombre.length < min || nombre.length > max)
    errores.nombreCompleto = `El nombre debe tener entre ${min} y ${max} caracteres.`

  const documento = datos.documento.trim()
  const digitos = soloDigitos(documento)
  if (documento === '') errores.documento = 'El documento es obligatorio.'
  else if (!REGEX_DOCUMENTO.test(documento) || digitos.length < 5 || digitos.length > 12)
    errores.documento = 'El documento solo admite números (y puntos), de 5 a 12 dígitos.'
  else if (otros.some((colaborador) => soloDigitos(colaborador.documento) === digitos))
    errores.documento = 'Ya hay un colaborador con ese documento.'

  const errorCorreo = validarCorreo(datos.correo)
  if (errorCorreo) errores.correo = errorCorreo
  else if (otros.some((colaborador) => colaborador.correo.toLowerCase() === datos.correo.trim().toLowerCase()))
    errores.correo = 'Ya hay un colaborador con ese correo.'

  const cargo = datos.cargo.trim()
  if (cargo === '') errores.cargo = 'El cargo es obligatorio.'
  else if (cargo.length < LIMITES_COLABORADOR.cargo.min || cargo.length > LIMITES_COLABORADOR.cargo.max)
    errores.cargo = `El cargo debe tener entre ${LIMITES_COLABORADOR.cargo.min} y ${LIMITES_COLABORADOR.cargo.max} caracteres.`

  const area = datos.area.trim()
  if (area === '') errores.area = 'El área es obligatoria.'
  else if (area.length < LIMITES_COLABORADOR.area.min || area.length > LIMITES_COLABORADOR.area.max)
    errores.area = `El área debe tener entre ${LIMITES_COLABORADOR.area.min} y ${LIMITES_COLABORADOR.area.max} caracteres.`

  return errores
}

/**
 * Limpia los datos antes de guardarlos (sin espacios a los lados,
 * correo en minúsculas). Devuelve un objeto NUEVO sin id.
 */
export function prepararColaborador(datos) {
  return {
    nombreCompleto: datos.nombreCompleto.trim().replace(/\s+/g, ' '),
    documento: datos.documento.trim(),
    correo: datos.correo.trim().toLowerCase(),
    cargo: datos.cargo.trim(),
    area: datos.area.trim(),
  }
}

/**
 * Cuenta los préstamos activos (sin devolver) de un colaborador.
 * Un colaborador con préstamos activos no se puede eliminar.
 */
export function contarPrestamosActivos(historial, colaboradorId) {
  return historial.filter((prestamo) => prestamo.colaboradorId === colaboradorId && prestamo.fechaDevolucion === null)
    .length
}

/**
 * Filtra los colaboradores por un texto que se busca en el nombre,
 * el cargo y el área, sin distinguir mayúsculas ni tildes
 * (igual que el buscador de equipos).
 *   filtrarColaboradores(lista, 'matematicas') -> los del área de Matemáticas
 * @param {Array} colaboradores
 * @param {string} texto
 * @returns {Array} nueva lista con los que coinciden ('' = todos)
 */
export function filtrarColaboradores(colaboradores, texto) {
  const busqueda = normalizarTexto(texto.trim())
  if (busqueda === '') return colaboradores
  return colaboradores.filter((colaborador) =>
    normalizarTexto([colaborador.nombreCompleto, colaborador.cargo, colaborador.area].join(' ')).includes(busqueda),
  )
}
