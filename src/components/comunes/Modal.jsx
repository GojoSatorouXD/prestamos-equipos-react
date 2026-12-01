import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import './Modal.css'

/**
 * Ventana modal reutilizable (formularios de equipo, importación y colaborador).
 * Props:
 *  - titulo: texto del encabezado
 *  - onCerrar: función que cierra la ventana (✕, Esc o clic en el fondo)
 *  - ancho: 'normal' (por defecto) o 'grande'
 *  - children: contenido de la ventana
 *
 * Igual que el sidebar: el padre solo la dibuja mientras está abierta,
 * así se MONTA al abrir y se DESMONTA al cerrar.
 */
function Modal({ titulo, onCerrar, ancho = 'normal', children }) {
  // Ciclo de vida: mientras está abierta, Esc la cierra y el fondo no se desplaza
  useEffect(() => {
    const manejarTecla = (evento) => {
      if (evento.key === 'Escape') onCerrar()
    }
    // Se guarda cómo estaba el scroll para devolverlo igual al cerrar
    const overflowAnterior = document.body.style.overflow

    document.addEventListener('keydown', manejarTecla)
    document.body.style.overflow = 'hidden'

    // Limpieza al desmontar
    return () => {
      document.removeEventListener('keydown', manejarTecla)
      document.body.style.overflow = overflowAnterior
    }
  }, [onCerrar])

  return createPortal(
    <div className="modal-capa">
      <div className="modal-fondo" onClick={onCerrar} aria-hidden="true"></div>

      <div
        className={ancho === 'grande' ? 'modal modal-grande' : 'modal'}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-titulo"
      >
        <div className="modal-encabezado">
          <h2 id="modal-titulo">{titulo}</h2>
          <button type="button" className="modal-cerrar" onClick={onCerrar} aria-label="Cerrar" autoFocus>
            ✕
          </button>
        </div>
        <div className="modal-cuerpo">{children}</div>
      </div>
    </div>,
    document.body,
  )
}

export default Modal
