import { useState } from 'react'
import { imagenRespaldo, usarImagenRespaldo } from '../../utils/equipos'
import {
  validarArchivoImagen,
  comprimirImagen,
  esFotoSubida,
  tamanoDataUrlKb,
  ANCHO_MAXIMO_FOTO,
  MAX_MB_FOTO,
} from '../../utils/imagenes'
import './CampoFoto.css'

/**
 * Campo "Foto del equipo" del formulario Agregar / Editar equipo.
 * Props:
 *  - valor: la imagen actual ('' = sin foto; data URL = foto subida; o un enlace)
 *  - categoria: para mostrar la ilustración cuando no hay foto
 *  - onCambiar: recibe la nueva imagen (texto)
 *  - error: mensaje de error de la validación del formulario
 *
 * Formas de poner la foto:
 *  1. Botón "Subir foto" (en el celular deja elegir la cámara o la galería)
 *  2. Arrastrar y soltar la imagen sobre la zona punteada
 *  3. (secundaria) "Pegar enlace de imagen"
 * La foto se comprime en el navegador antes de guardarla (utils/imagenes.js).
 */
function CampoFoto({ valor, categoria, onCambiar, error }) {
  const [procesando, setProcesando] = useState(false)
  const [errorArchivo, setErrorArchivo] = useState('')
  const [arrastrando, setArrastrando] = useState(false)
  // El campo de enlace empieza abierto si el equipo ya tiene un enlace (no una foto subida)
  const [mostrarEnlace, setMostrarEnlace] = useState(() => valor !== '' && !esFotoSubida(valor))

  const fotoSubida = esFotoSubida(valor)
  const hayImagen = valor.trim() !== ''
  // Sin foto se muestra la ilustración de la categoría (la que se guardará)
  const vistaPrevia = hayImagen ? valor.trim() : categoria ? imagenRespaldo(categoria) : ''

  /**
   * Valida, comprime y entrega la foto. Es async porque comprimir
   * (cargar la imagen y dibujarla en el canvas) devuelve una Promesa.
   */
  const procesarArchivo = async (archivo) => {
    const mensaje = validarArchivoImagen(archivo)
    if (mensaje) {
      setErrorArchivo(mensaje)
      return
    }
    setErrorArchivo('')
    setProcesando(true)
    try {
      const dataUrl = await comprimirImagen(archivo)
      onCambiar(dataUrl)
      setMostrarEnlace(false)
    } catch (err) {
      setErrorArchivo(err.message)
    } finally {
      setProcesando(false)
    }
  }

  // Evento onChange del <input type="file">
  const manejarArchivo = (evento) => {
    const archivo = evento.target.files[0]
    // Se limpia para poder elegir otra vez el mismo archivo
    evento.target.value = ''
    if (archivo) procesarArchivo(archivo)
  }

  // Eventos de arrastrar y soltar (drag and drop).
  // preventDefault evita que el navegador abra la imagen en otra pestaña.
  const manejarArrastreEncima = (evento) => {
    evento.preventDefault()
    setArrastrando(true)
  }

  const manejarArrastreFuera = () => setArrastrando(false)

  const manejarSoltar = (evento) => {
    evento.preventDefault()
    setArrastrando(false)
    const archivo = evento.dataTransfer.files[0]
    if (archivo) procesarArchivo(archivo)
    else setErrorArchivo('Suelta un archivo de imagen desde tu computador.')
  }

  const quitarFoto = () => {
    onCambiar('')
    setErrorArchivo('')
  }

  // El error del archivo (al subir) tiene prioridad sobre el del formulario
  const mensajeError = errorArchivo || error

  return (
    <fieldset className="campo-foto">
      <legend>Foto del equipo (opcional)</legend>

      {/* Zona de arrastrar y soltar con la vista previa adentro */}
      <div
        className={`campo-foto-zona${arrastrando ? ' arrastrando' : ''}${mensajeError ? ' con-error' : ''}`}
        onDragOver={manejarArrastreEncima}
        onDragLeave={manejarArrastreFuera}
        onDrop={manejarSoltar}
      >
        {vistaPrevia && (
          // key: si cambia la imagen, la <img> se crea de nuevo (por si la anterior falló)
          <img
            key={vistaPrevia}
            className="campo-foto-previa"
            src={vistaPrevia}
            alt={hayImagen ? 'Vista previa de la foto del equipo' : 'Ilustración de la categoría (sin foto)'}
            width="240"
            height="156"
            onError={(evento) => usarImagenRespaldo(evento, categoria)}
          />
        )}

        <div className="campo-foto-controles">
          <p className="campo-foto-estado" aria-live="polite">
            {procesando
              ? 'Comprimiendo foto…'
              : fotoSubida
                ? `Foto subida (${tamanoDataUrlKb(valor)} KB, comprimida)`
                : hayImagen
                  ? 'Imagen desde enlace'
                  : 'Sin foto: se usa la ilustración de la categoría'}
          </p>

          <div className="campo-foto-botones">
            {/* El <label> funciona como botón y abre el selector de archivos.
                accept="image/*": en el celular ofrece la cámara o la galería. */}
            <label className={`boton boton-primario campo-foto-subir${procesando ? ' deshabilitado' : ''}`}>
              📷 {hayImagen ? 'Cambiar foto' : 'Subir foto'}
              <input
                type="file"
                accept="image/*"
                onChange={manejarArchivo}
                disabled={procesando}
                className="solo-lector"
              />
            </label>
            {hayImagen && (
              <button type="button" className="boton boton-secundario" onClick={quitarFoto} disabled={procesando}>
                Quitar foto
              </button>
            )}
          </div>

          <p className="campo-foto-ayuda">
            o arrastra y suelta la imagen aquí. Máximo {MAX_MB_FOTO} MB; se reduce a {ANCHO_MAXIMO_FOTO} px de ancho.
          </p>
        </div>
      </div>

      {mensajeError && (
        <p className="campo-error" role="alert">
          {mensajeError}
        </p>
      )}

      {/* Opción secundaria: pegar un enlace */}
      {mostrarEnlace ? (
        <div className="campo-foto-enlace">
          <label htmlFor="campo-imagen-enlace">Enlace de imagen</label>
          <input
            id="campo-imagen-enlace"
            type="url"
            className="campo-control"
            // Si hay una foto subida no se muestra su data URL (es un texto enorme)
            value={fotoSubida ? '' : valor}
            onChange={(evento) => onCambiar(evento.target.value)}
            placeholder="https://…"
          />
        </div>
      ) : (
        <button type="button" className="campo-foto-mostrar-enlace" onClick={() => setMostrarEnlace(true)}>
          Pegar enlace de imagen
        </button>
      )}
    </fieldset>
  )
}

export default CampoFoto
