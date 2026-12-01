import './AdministrarEquipo.css'

/**
 * Botones "Editar" y "Eliminar" del sidebar de detalle.
 * Props:
 *  - equipo: el equipo seleccionado
 *  - onEditar: abre el formulario de edición
 *  - onEliminar: pide confirmación y elimina el equipo
 *
 * Un equipo Prestado no se puede eliminar: el botón queda deshabilitado
 * y se explica por qué.
 */
function AdministrarEquipo({ equipo, onEditar, onEliminar }) {
  const prestado = equipo.estado === 'Prestado'

  return (
    <div className="administrar-equipo">
      <div className="administrar-equipo-botones">
        <button type="button" className="boton boton-secundario" onClick={onEditar}>
          ✎ Editar
        </button>
        <button
          type="button"
          className="boton boton-secundario boton-peligro"
          onClick={onEliminar}
          disabled={prestado}
          aria-describedby={prestado ? 'nota-eliminar' : undefined}
        >
          🗑 Eliminar
        </button>
      </div>
      {prestado && (
        <p id="nota-eliminar" className="administrar-equipo-nota">
          No se puede eliminar mientras esté prestado. Registra primero la devolución.
        </p>
      )}
    </div>
  )
}

export default AdministrarEquipo
