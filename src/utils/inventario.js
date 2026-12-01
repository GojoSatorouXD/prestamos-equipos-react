// =========================================================
// Funciones propias para ADMINISTRAR el inventario (CRUD de equipos):
// validar el formulario de un equipo, prepararlo para guardarlo
// y generar el id de los equipos nuevos.
//
// Las usan el formulario "Agregar / Editar equipo", la importación
// desde Excel/CSV y el PrestamosContext (que vuelve a validar antes
// de guardar, por seguridad).
// =========================================================
import { CATEGORIAS, imagenRespaldo, normalizarTexto } from './equipos'

// Límites de cada campo (mínimo y máximo de caracteres)
export const LIMITES_EQUIPO = {
  nombre: { min: 3, max: 80 },
  marca: { min: 2, max: 40 },
  especificaciones: { min: 5, max: 300 },
  ubicacion: { min: 3, max: 80 },
}

// Estados con los que puede ENTRAR un equipo al inventario.
// "Prestado" no: un préstamo solo existe si se registra desde el sidebar
// (con colaborador, fecha y condición de entrega).
export const ESTADOS_INICIALES = ['Disponible', 'En mantenimiento']

// Serial: letras, números y guiones, de 3 a 20 caracteres.
//  ^[A-Z0-9]  -> empieza con letra o número
//  [A-Z0-9-]{2,19}$ -> luego 2 a 19 letras, números o guiones
// Ejemplo del formato de PrestaTech: TI-PT-0012
const REGEX_SERIAL = /^[A-Z0-9][A-Z0-9-]{2,19}$/

// Imagen: una foto subida y comprimida (data:image/…), una dirección web
// (http/https) o una ruta del sitio (/img/…)
const REGEX_IMAGEN = /^(data:image\/|https?:\/\/|\/)\S+$/

// Equipo vacío: valores iniciales del formulario "Agregar equipo"
export const EQUIPO_VACIO = {
  nombre: '',
  serial: '',
  categoria: '',
  marca: '',
  estado: 'Disponible',
  especificaciones: '',
  ubicacion: '',
  imagen: '',
}

/**
 * Deja el serial en un formato único para compararlo y guardarlo:
 * sin espacios a los lados y en mayúsculas. ' ti-pt-0099 ' -> 'TI-PT-0099'
 */
export function normalizarSerial(serial) {
  return String(serial ?? '').trim().toUpperCase()
}

/**
 * Indica si un serial ya lo usa OTRO equipo del inventario.
 * @param {string} serial
 * @param {Array} equipos - inventario actual
 * @param {number|null} idActual - al editar, el id del propio equipo (no cuenta como repetido)
 */
export function serialRepetido(serial, equipos, idActual = null) {
  const buscado = normalizarSerial(serial)
  return equipos.some((equipo) => equipo.id !== idActual && normalizarSerial(equipo.serial) === buscado)
}

/**
 * Valida un texto obligatorio con mínimo y máximo de caracteres.
 * @returns {string} '' si es válido, o el mensaje de error
 */
function validarTexto(valor, campo, { min, max }) {
  const texto = String(valor ?? '').trim()
  if (texto === '') return `${campo} es obligatorio.`
  if (texto.length < min) return `${campo} debe tener al menos ${min} caracteres.`
  if (texto.length > max) return `${campo} admite máximo ${max} caracteres.`
  return ''
}

/**
 * Valida los datos de un equipo (formulario o fila de Excel).
 * Todos los atributos son obligatorios excepto la imagen.
 *
 * @param {object} datos - { nombre, serial, categoria, marca, estado, especificaciones, ubicacion, imagen }
 * @param {Array} equipos - inventario actual (para revisar que el serial no se repita)
 * @param {object} opciones
 *  - idActual: id del equipo que se está editando (null si es nuevo)
 *  - validarEstado: false al editar (el estado no se edita a mano)
 * @returns {object} errores - { campo: 'mensaje' }; vacío {} si todo está bien
 */
export function validarEquipo(datos, equipos, { idActual = null, validarEstado = true } = {}) {
  const errores = {}

  const errorNombre = validarTexto(datos.nombre, 'El nombre', LIMITES_EQUIPO.nombre)
  if (errorNombre) errores.nombre = errorNombre

  const serial = normalizarSerial(datos.serial)
  if (serial === '') errores.serial = 'El serial es obligatorio.'
  else if (!REGEX_SERIAL.test(serial))
    errores.serial = 'El serial solo admite letras, números y guiones (3 a 20 caracteres), por ejemplo TI-PT-0061.'
  else if (serialRepetido(serial, equipos, idActual)) errores.serial = `Ya existe un equipo con el serial ${serial}.`

  if (!CATEGORIAS.includes(datos.categoria))
    errores.categoria = datos.categoria ? `La categoría "${datos.categoria}" no existe.` : 'Selecciona la categoría.'

  const errorMarca = validarTexto(datos.marca, 'La marca', LIMITES_EQUIPO.marca)
  if (errorMarca) errores.marca = errorMarca.replace('obligatorio', 'obligatoria')

  if (validarEstado && !ESTADOS_INICIALES.includes(datos.estado))
    errores.estado = 'El estado inicial debe ser Disponible o En mantenimiento.'

  const errorEspecificaciones = validarTexto(datos.especificaciones, 'Las especificaciones', LIMITES_EQUIPO.especificaciones)
  if (errorEspecificaciones)
    errores.especificaciones = errorEspecificaciones
      .replace('es obligatorio', 'son obligatorias')
      .replace('debe tener', 'deben tener')
      .replace('admite', 'admiten')

  const errorUbicacion = validarTexto(datos.ubicacion, 'La ubicación', LIMITES_EQUIPO.ubicacion)
  if (errorUbicacion) errores.ubicacion = errorUbicacion.replace('obligatorio', 'obligatoria')

  // La imagen es OPCIONAL: solo se valida si se escribió algo
  const imagen = String(datos.imagen ?? '').trim()
  if (imagen !== '' && !REGEX_IMAGEN.test(imagen))
    errores.imagen = 'El enlace de la imagen debe empezar por https:// (o ser una ruta como /img/equipos/foto.jpg).'

  return errores
}

/**
 * Indica si una imagen es la ilustración SVG de respaldo de una categoría.
 * Se usa al editar: en ese caso el campo "Imagen" se muestra vacío.
 */
export function esImagenRespaldo(imagen) {
  return String(imagen ?? '').startsWith('/img/categorias/')
}

/**
 * Limpia los datos antes de guardarlos: quita espacios, pone el serial
 * en mayúsculas y, si no hay imagen, usa la ilustración de la categoría.
 * Devuelve un objeto NUEVO con los 8 atributos (sin id).
 */
export function prepararEquipo(datos) {
  const imagen = String(datos.imagen ?? '').trim()
  return {
    nombre: datos.nombre.trim(),
    imagen: imagen !== '' ? imagen : imagenRespaldo(datos.categoria),
    categoria: datos.categoria,
    marca: datos.marca.trim(),
    estado: datos.estado,
    especificaciones: datos.especificaciones.trim(),
    ubicacion: datos.ubicacion.trim(),
    serial: normalizarSerial(datos.serial),
  }
}

/**
 * Calcula el id para un elemento nuevo: el mayor id usado + 1.
 * Se pasan también los ids que aparecen en el historial, para que un
 * equipo nuevo nunca reciba el id de uno eliminado (si no, sus
 * préstamos se mezclarían en "Equipos más prestados").
 *
 * @param {Array} lista - equipos o colaboradores actuales
 * @param {Array<number>} idsUsados - ids que ya aparecen en el historial
 */
export function siguienteId(lista, idsUsados = []) {
  const ids = [...lista.map((elemento) => elemento.id), ...idsUsados].filter(Number.isFinite)
  return ids.length === 0 ? 1 : Math.max(...ids) + 1
}

/**
 * Busca un valor dentro de una lista sin importar mayúsculas ni tildes
 * y devuelve el valor ORIGINAL de la lista.
 *   valorPermitido('portatiles', CATEGORIAS) -> 'Portátiles'
 * Si no lo encuentra devuelve el texto tal cual (y la validación lo rechaza).
 */
export function valorPermitido(texto, lista) {
  const buscado = normalizarTexto(String(texto ?? '').trim())
  return lista.find((valor) => normalizarTexto(valor) === buscado) ?? String(texto ?? '').trim()
}
