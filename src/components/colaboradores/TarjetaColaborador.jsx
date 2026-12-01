import { pluralizar } from '../../utils/texto'
import './TarjetaColaborador.css'

/**
 * Tarjeta de un colaborador: nombre, cargo, área, correo y préstamos activos,
 * con los botones Editar y Eliminar.
 * Props:
 *  - colaborador: objeto { id, nombreCompleto, documento, correo, cargo, area }
 *  - prestamosActivos: cuántos equipos tiene prestados ahora
 *  - onEditar, onEliminar: funciones que llama cada botón
 *
 * Con préstamos activos, "Eliminar" queda deshabilitado y se explica por qué.
 */
function TarjetaColaborador({ colaborador, prestamosActivos, onEditar, onEliminar }) {
  const tienePrestamos = prestamosActivos > 0
  const idNota = `nota-colaborador-${colaborador.id}`

  // Iniciales para el círculo: "Diego Alejandro Cano Muñoz" -> "DC"
  const palabras = colaborador.nombreCompleto.split(' ')
  const iniciales = (palabras[0][0] + (palabras[2] ?? palabras[1] ?? '')[0]).toUpperCase()

  return (
    <article className="tarjeta-colaborador">
      <div className="tarjeta-colaborador-encabezado">
        <span className="tarjeta-colaborador-avatar" aria-hidden="true">
          {iniciales}
        </span>
        <div className="tarjeta-colaborador-titulo">
          <h2>{colaborador.nombreCompleto}</h2>
          <p>{colaborador.cargo}</p>
        </div>
      </div>

      <dl className="tarjeta-colaborador-datos">
        <div>
          <dt>Área</dt>
          <dd>{colaborador.area}</dd>
        </div>
        <div>
          <dt>Correo</dt>
          <dd className="tarjeta-colaborador-correo">{colaborador.correo}</dd>
        </div>
        <div>
          <dt>Préstamos activos</dt>
          <dd>
            <span className={tienePrestamos ? 'prestamos-activos con-prestamos' : 'prestamos-activos'}>
              {tienePrestamos ? pluralizar(prestamosActivos, 'equipo prestado', 'equipos prestados') : 'Ninguno'}
            </span>
          </dd>
        </div>
      </dl>

      <div className="tarjeta-colaborador-botones">
        <button
          type="button"
          className="boton boton-secundario"
          onClick={onEditar}
          aria-label={`Editar a ${colaborador.nombreCompleto}`}
        >
          ✎ Editar
        </button>
        <button
          type="button"
          className="boton boton-secundario boton-peligro"
          onClick={onEliminar}
          disabled={tienePrestamos}
          aria-label={`Eliminar a ${colaborador.nombreCompleto}`}
          aria-describedby={tienePrestamos ? idNota : undefined}
        >
          🗑 Eliminar
        </button>
      </div>
      {tienePrestamos && (
        <p id={idNota} className="tarjeta-colaborador-nota">
          No se puede eliminar: primero registra la devolución de sus equipos.
        </p>
      )}
    </article>
  )
}

export default TarjetaColaborador
