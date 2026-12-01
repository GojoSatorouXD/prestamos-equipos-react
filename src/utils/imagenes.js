// =========================================================
// Fotos de los equipos: validar el archivo y comprimirlo en el
// navegador (con <canvas>) antes de guardarlo en localStorage.
//
// Una foto de celular pesa 3–8 MB y localStorage solo tiene unos 5 MB
// para todo el sitio. Por eso la foto se achica a máximo 600 px de
// ancho y se guarda como JPEG: queda en unos 40–90 KB.
// =========================================================

export const MAX_MB_FOTO = 10
const MAX_BYTES_FOTO = MAX_MB_FOTO * 1024 * 1024 // 10 MB en bytes

export const ANCHO_MAXIMO_FOTO = 600 // px
export const CALIDAD_JPEG = 0.75 // de 0 (peor) a 1 (mejor)

/**
 * Revisa el archivo ANTES de comprimirlo.
 * @param {File} archivo
 * @returns {string} '' si es válido, o el mensaje de error
 */
export function validarArchivoImagen(archivo) {
  if (!archivo) return 'No se recibió ningún archivo.'
  // file.type es el tipo MIME: 'image/jpeg', 'image/png', 'application/pdf'…
  if (!archivo.type.startsWith('image/'))
    return `"${archivo.name}" no es una imagen. Elige una foto (JPG, PNG o WebP).`
  if (archivo.size > MAX_BYTES_FOTO) {
    const megas = (archivo.size / 1024 / 1024).toFixed(1)
    return `La foto pesa ${megas} MB. El máximo es ${MAX_MB_FOTO} MB.`
  }
  return ''
}

/**
 * Carga una imagen a partir de una URL. Envuelve los eventos onload/onerror
 * de <img> en una Promesa, para poder usar await.
 * @param {string} url
 * @returns {Promise<HTMLImageElement>}
 */
function cargarImagen(url) {
  return new Promise((resolve, reject) => {
    const imagen = new Image()
    imagen.onload = () => resolve(imagen)
    imagen.onerror = () =>
      reject(new Error('No se pudo leer la imagen. Puede estar dañada o en un formato no compatible (por ejemplo HEIC).'))
    imagen.src = url
  })
}

/**
 * Calcula el tamaño final manteniendo la proporción.
 * Si la foto ya es angosta (≤ anchoMaximo) no se agranda.
 *   calcularTamano(4000, 3000, 600) -> { ancho: 600, alto: 450 }
 */
export function calcularTamano(anchoOriginal, altoOriginal, anchoMaximo = ANCHO_MAXIMO_FOTO) {
  const escala = Math.min(1, anchoMaximo / anchoOriginal)
  return {
    ancho: Math.round(anchoOriginal * escala),
    alto: Math.round(altoOriginal * escala),
  }
}

/**
 * Redimensiona y comprime una foto. Pasos:
 *  1. URL.createObjectURL: una dirección temporal para leer el archivo
 *  2. Se carga en un <img> (Promesa)
 *  3. Se dibuja más pequeña en un <canvas>
 *  4. canvas.toDataURL('image/jpeg', calidad): el canvas se convierte en
 *     un texto "data:image/jpeg;base64,…" que se puede guardar en localStorage
 *
 * @param {File} archivo
 * @returns {Promise<string>} la foto como data URL (texto)
 */
export async function comprimirImagen(archivo, { anchoMaximo = ANCHO_MAXIMO_FOTO, calidad = CALIDAD_JPEG } = {}) {
  const url = URL.createObjectURL(archivo)
  try {
    const imagen = await cargarImagen(url)
    const { ancho, alto } = calcularTamano(imagen.naturalWidth, imagen.naturalHeight, anchoMaximo)

    const canvas = document.createElement('canvas')
    canvas.width = ancho
    canvas.height = alto
    const contexto = canvas.getContext('2d')
    // JPEG no tiene transparencia: se pinta un fondo blanco para que
    // los PNG transparentes no queden con fondo negro
    contexto.fillStyle = '#ffffff'
    contexto.fillRect(0, 0, ancho, alto)
    contexto.imageSmoothingQuality = 'high'
    contexto.drawImage(imagen, 0, 0, ancho, alto)

    return canvas.toDataURL('image/jpeg', calidad)
  } finally {
    // Se libera la dirección temporal (si no, el archivo queda en memoria)
    URL.revokeObjectURL(url)
  }
}

/**
 * Indica si una imagen es una foto subida desde el dispositivo (data URL).
 */
export function esFotoSubida(imagen) {
  return String(imagen ?? '').startsWith('data:image/')
}

/**
 * Tamaño aproximado de una data URL en KB (para mostrarlo debajo de la foto).
 * En base64, cada 4 caracteres equivalen a 3 bytes.
 */
export function tamanoDataUrlKb(dataUrl) {
  const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1)
  return Math.round((base64.length * 3) / 4 / 1024)
}
