// =========================================================
// Importar equipos desde Excel (.xlsx / .xls) o CSV con SheetJS,
// y descargar la plantilla para llenarlos.
//
// Igual que en exportarExcel.js, SheetJS se carga con import()
// dinámico: solo se descarga cuando se usa (import() es una Promesa).
// =========================================================
import { CATEGORIAS, normalizarTexto } from './equipos'
import { ESTADOS_INICIALES, validarEquipo, normalizarSerial, valorPermitido } from './inventario'

// Máximo de filas por archivo (para no congelar el navegador)
export const MAX_FILAS_IMPORTACION = 500

// Columnas de la plantilla: arreglo de objetos con el atributo del equipo
// (campo), el encabezado en Excel (titulo) y la ayuda para la hoja
// "Instrucciones". Son los 8 atributos (el id lo pone la app).
export const COLUMNAS_PLANTILLA = [
  { campo: 'serial', titulo: 'Serial', obligatorio: true, formato: 'Único. Letras, números y guiones (3 a 20).', ejemplo: 'TI-PT-0061' },
  { campo: 'nombre', titulo: 'Nombre', obligatorio: true, formato: '3 a 80 caracteres.', ejemplo: 'Portátil Dell Latitude 3440' },
  { campo: 'categoria', titulo: 'Categoría', obligatorio: true, formato: CATEGORIAS.join(', '), ejemplo: 'Portátiles' },
  { campo: 'marca', titulo: 'Marca', obligatorio: true, formato: '2 a 40 caracteres.', ejemplo: 'Dell' },
  {
    campo: 'estado',
    titulo: 'Estado',
    obligatorio: false,
    formato: `${ESTADOS_INICIALES.join(' o ')}. Si se deja vacío: Disponible.`,
    ejemplo: 'Disponible',
  },
  { campo: 'especificaciones', titulo: 'Especificaciones', obligatorio: true, formato: '5 a 300 caracteres.', ejemplo: 'Intel Core i5, 16 GB RAM, SSD 512 GB' },
  { campo: 'ubicacion', titulo: 'Ubicación', obligatorio: true, formato: 'Bodega u oficina de TI, 3 a 80 caracteres.', ejemplo: 'Bodega TI – Estante A3' },
  {
    campo: 'imagen',
    titulo: 'Imagen',
    obligatorio: false,
    formato: 'Dirección https://… Si se deja vacía se usa la ilustración de la categoría.',
    ejemplo: '',
  },
]

/**
 * Descarga la plantilla .xlsx: hoja "Inventario" con los encabezados
 * (vacía, para llenarla) y hoja "Instrucciones" con el formato de cada columna.
 */
export async function descargarPlantilla() {
  const XLSX = await import('xlsx')
  const libro = XLSX.utils.book_new()

  // Hoja 1: solo la fila de encabezados. aoa = "arreglo de arreglos" (filas y celdas)
  const inventario = XLSX.utils.aoa_to_sheet([COLUMNAS_PLANTILLA.map((columna) => columna.titulo)])
  inventario['!cols'] = [14, 34, 16, 16, 18, 44, 28, 40].map((ancho) => ({ wch: ancho }))
  XLSX.utils.book_append_sheet(libro, inventario, 'Inventario')

  // Hoja 2: instrucciones
  const filasInstrucciones = [
    ['Columna', '¿Obligatoria?', 'Formato o valores permitidos', 'Ejemplo'],
    ...COLUMNAS_PLANTILLA.map((columna) => [
      columna.titulo,
      columna.obligatorio ? 'Sí' : 'No',
      columna.formato,
      columna.ejemplo,
    ]),
    [],
    ['Llena la hoja "Inventario" (una fila por equipo) y súbela con "Importar inventario".'],
    ['Los equipos se AGREGAN al inventario actual. Las filas con seriales repetidos se rechazan.'],
  ]
  const instrucciones = XLSX.utils.aoa_to_sheet(filasInstrucciones)
  instrucciones['!cols'] = [18, 14, 70, 36].map((ancho) => ({ wch: ancho }))
  XLSX.utils.book_append_sheet(libro, instrucciones, 'Instrucciones')

  XLSX.writeFile(libro, 'plantilla-inventario-prestatech.xlsx')
}

/**
 * Lee el archivo que eligió el usuario y devuelve sus filas como objetos
 * con los nombres de los atributos: [{ numeroFila: 2, datos: { serial, nombre, … } }, …]
 *
 * @param {File} archivo - el archivo del <input type="file">
 * @returns {Promise<Array<{ numeroFila: number, datos: object }>>}
 */
export async function leerArchivoInventario(archivo) {
  const XLSX = await import('xlsx')

  // El CSV se lee como texto (así se respetan las tildes y la ñ en UTF-8);
  // el Excel se lee como bytes (ArrayBuffer). Ambas lecturas son Promesas.
  const esCsv = archivo.name.toLowerCase().endsWith('.csv')
  const libro = esCsv
    ? XLSX.read(await archivo.text(), { type: 'string' })
    : XLSX.read(await archivo.arrayBuffer(), { type: 'array' })

  // Se usa la primera hoja del libro
  const hoja = libro.Sheets[libro.SheetNames[0]]
  if (!hoja || !hoja['!ref']) throw new Error('El archivo está vacío.')

  // header: 1 -> cada fila es un arreglo de celdas; raw: false -> todo como texto
  const filas = XLSX.utils.sheet_to_json(hoja, { header: 1, defval: '', raw: false, blankrows: true })
  // Número de la primera fila en Excel (casi siempre 1)
  const primeraFila = XLSX.utils.decode_range(hoja['!ref']).s.r + 1

  // 1. Encabezados: se compara sin mayúsculas ni tildes ("CATEGORIA" = "Categoría")
  const encabezados = (filas[0] ?? []).map((celda) => normalizarTexto(String(celda).trim()))
  const posiciones = {}
  COLUMNAS_PLANTILLA.forEach((columna) => {
    posiciones[columna.campo] = encabezados.indexOf(normalizarTexto(columna.titulo))
  })

  const faltantes = COLUMNAS_PLANTILLA.filter((columna) => columna.obligatorio && posiciones[columna.campo] === -1)
  if (faltantes.length > 0) {
    throw new Error(
      `Faltan las columnas: ${faltantes.map((c) => c.titulo).join(', ')}. Usa la plantilla ("Descargar plantilla").`,
    )
  }

  // 2. Filas de datos: se convierten en objetos y se saltan las vacías
  const resultado = []
  filas.slice(1).forEach((celdas, indice) => {
    const datos = {}
    COLUMNAS_PLANTILLA.forEach((columna) => {
      const posicion = posiciones[columna.campo]
      datos[columna.campo] = posicion === -1 ? '' : String(celdas[posicion] ?? '').trim()
    })
    const filaVacia = Object.values(datos).every((valor) => valor === '')
    if (!filaVacia) resultado.push({ numeroFila: primeraFila + indice + 1, datos })
  })

  if (resultado.length === 0) throw new Error('El archivo no tiene equipos: llena al menos una fila debajo de los encabezados.')
  if (resultado.length > MAX_FILAS_IMPORTACION)
    throw new Error(`El archivo tiene ${resultado.length} filas. El máximo por importación es ${MAX_FILAS_IMPORTACION}.`)

  return resultado
}

/**
 * Valida las filas leídas ANTES de importarlas (para la vista previa).
 *  - Categoría y estado se aceptan sin importar mayúsculas ni tildes.
 *  - Estado vacío = Disponible.
 *  - Un serial que ya está en el inventario, o repetido dentro del archivo, se rechaza.
 *
 * @param {Array} filas - resultado de leerArchivoInventario
 * @param {Array} equipos - inventario actual
 * @returns {{ validas: Array<{numeroFila, datos}>, invalidas: Array<{numeroFila, serial, errores: string[]}> }}
 */
export function validarFilasImportadas(filas, equipos) {
  const validas = []
  const invalidas = []
  // Serial -> número de fila donde apareció por primera vez en el archivo
  const serialesDelArchivo = {}

  filas.forEach(({ numeroFila, datos }) => {
    const datosLimpios = {
      ...datos,
      categoria: valorPermitido(datos.categoria, CATEGORIAS),
      estado: datos.estado === '' ? 'Disponible' : valorPermitido(datos.estado, ESTADOS_INICIALES),
    }

    // Se valida contra el inventario actual (serial repetido = error)
    const errores = Object.values(validarEquipo(datosLimpios, equipos))

    // ¿El serial ya apareció en una fila anterior del archivo?
    const serial = normalizarSerial(datosLimpios.serial)
    if (serial !== '' && serialesDelArchivo[serial]) {
      errores.push(`El serial ${serial} está repetido en el archivo (ya aparece en la fila ${serialesDelArchivo[serial]}).`)
    } else if (serial !== '') {
      serialesDelArchivo[serial] = numeroFila
    }

    if (errores.length === 0) validas.push({ numeroFila, datos: datosLimpios })
    else invalidas.push({ numeroFila, serial: serial || '(sin serial)', errores })
  })

  return { validas, invalidas }
}
