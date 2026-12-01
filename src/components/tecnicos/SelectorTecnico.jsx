import { useId } from 'react'
import { usePrestamos } from '../../context/PrestamosContext'
import './SelectorTecnico.css'

/**
 * Selector "Técnico en turno": quién de soporte TI está atendiendo ahora.
 * Se usa en el header y dentro del aviso del sidebar (cuando falta elegirlo).
 * El valor vive en el PrestamosContext y se recuerda en localStorage,
 * así que los dos selectores siempre muestran lo mismo.
 *
 * Props:
 *  - compacto: (opcional) versión para el header
 */
function SelectorTecnico({ compacto = false }) {
  const { tecnicos, tecnicoEnTurno, elegirTecnicoEnTurno } = usePrestamos()
  // useId crea un id único: puede haber dos selectores en pantalla a la vez
  const id = useId()
  const sinTecnico = tecnicoEnTurno === null

  // Evento onChange: el value de un <select> es texto -> Number()
  const manejarCambio = (evento) => {
    const valor = evento.target.value
    elegirTecnicoEnTurno(valor === '' ? null : Number(valor))
  }

  return (
    <div className={`selector-tecnico${compacto ? ' compacto' : ''}${sinTecnico ? ' sin-tecnico' : ''}`}>
      <label htmlFor={id}>
        <span aria-hidden="true">🛠</span> Técnico en turno
      </label>
      <select id={id} value={tecnicoEnTurno?.id ?? ''} onChange={manejarCambio}>
        <option value="">— Elige un técnico —</option>
        {tecnicos.map((tecnico) => (
          <option key={tecnico.id} value={tecnico.id}>
            {tecnico.nombreCompleto}
          </option>
        ))}
      </select>
    </div>
  )
}

export default SelectorTecnico
