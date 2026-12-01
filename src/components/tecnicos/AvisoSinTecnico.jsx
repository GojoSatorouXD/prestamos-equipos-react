import SelectorTecnico from './SelectorTecnico'

/**
 * Aviso que reemplaza los formularios de préstamo y devolución cuando
 * no hay técnico en turno. Incluye el mismo selector del header, porque
 * el sidebar tapa la página y así se puede elegir sin cerrarlo.
 * Props:
 *  - accion: 'préstamo' o 'devolución' (para el texto)
 */
function AvisoSinTecnico({ accion }) {
  return (
    <div className="form-prestamo aviso-sin-tecnico" role="alert">
      <h3>⚠ Falta el técnico en turno</h3>
      <p className="form-prestamo-texto">
        Para registrar la {accion} hay que saber qué técnico de TI la atiende. Elígelo aquí o en el selector
        "Técnico en turno" del encabezado.
      </p>
      <SelectorTecnico />
    </div>
  )
}

export default AvisoSinTecnico
