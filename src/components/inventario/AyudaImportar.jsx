import { useEffect, useId, useRef, useState } from 'react'
import './AyudaImportar.css'

/**
 * Botón de ayuda (?) junto a "Importar inventario" y "Descargar plantilla".
 * Explica en 3 pasos cómo pasar un inventario que ya está en Excel.
 *
 * Accesible:
 *  - Se abre y se cierra con clic, con un toque en el celular y con
 *    Enter o Espacio (es un <button>), no solo al pasar el mouse.
 *  - aria-expanded y aria-controls le dicen al lector de pantalla si está abierto.
 *  - Se cierra con Esc (y el foco vuelve al botón) o con un clic fuera.
 */
function AyudaImportar() {
  const [abierta, setAbierta] = useState(false)
  const contenedor = useRef(null)
  const boton = useRef(null)
  const idPanel = useId()

  // Ciclo de vida: solo mientras está abierta se escuchan Esc y los clics fuera.
  // La limpieza quita los listeners al cerrarla o al desmontar el componente.
  useEffect(() => {
    if (!abierta) return undefined

    const manejarTecla = (evento) => {
      if (evento.key === 'Escape') {
        setAbierta(false)
        boton.current?.focus()
      }
    }
    // pointerdown sirve para mouse y para toques en pantallas táctiles
    const manejarClicFuera = (evento) => {
      if (!contenedor.current?.contains(evento.target)) setAbierta(false)
    }

    document.addEventListener('keydown', manejarTecla)
    document.addEventListener('pointerdown', manejarClicFuera)
    return () => {
      document.removeEventListener('keydown', manejarTecla)
      document.removeEventListener('pointerdown', manejarClicFuera)
    }
  }, [abierta])

  return (
    <div className="ayuda-importar" ref={contenedor}>
      <button
        ref={boton}
        type="button"
        className="ayuda-importar-boton"
        aria-label="Ayuda: cómo importar tu inventario desde Excel"
        aria-expanded={abierta}
        aria-controls={idPanel}
        onClick={() => setAbierta((valor) => !valor)}
      >
        ?
      </button>

      {abierta && (
        <div id={idPanel} className="ayuda-importar-panel" role="region" aria-label="Cómo importar tu inventario">
          <p className="ayuda-importar-titulo">¿Tu inventario ya está en Excel?</p>
          <ol>
            <li>Descarga la plantilla.</li>
            <li>Llénala con tus equipos.</li>
            <li>Impórtala: verás una vista previa y se agregan todos de una vez, sin borrar los actuales.</li>
          </ol>
        </div>
      )}
    </div>
  )
}

export default AyudaImportar
