import { useCallback, useState } from 'react'
import Modal from '../comunes/Modal'
import FormularioTecnico from './FormularioTecnico'
import { usePrestamos } from '../../context/PrestamosContext'
import { useNotificaciones } from '../../context/NotificacionesContext'
import { contarMovimientosTecnico } from '../../utils/tecnicos'
import { pluralizar } from '../../utils/texto'
import './GestionTecnicos.css'

/**
 * Pestaña "Técnicos de TI" de la vista Colaboradores.
 * Lista de las personas de soporte que registran préstamos y reciben
 * devoluciones, con su CRUD: agregar, editar y eliminar.
 * Un técnico con movimientos en el historial no se puede eliminar.
 */
function GestionTecnicos() {
  const { tecnicos, historial, agregarTecnico, editarTecnico, eliminarTecnico } = usePrestamos()
  const { notificar } = useNotificaciones()

  // null, { tipo: 'agregar' } o { tipo: 'editar', tecnico }
  const [modal, setModal] = useState(null)
  const cerrarModal = useCallback(() => setModal(null), [])

  const manejarAgregar = (nombre) => {
    const nuevo = agregarTecnico(nombre) // si lanza un Error, lo muestra el formulario
    setModal(null)
    notificar({ tipo: 'exito', titulo: 'Técnico agregado', mensaje: `${nuevo.nombreCompleto} ya puede tomar el turno.` })
  }

  const manejarEditar = (nombre) => {
    const editado = editarTecnico(modal.tecnico.id, nombre)
    setModal(null)
    notificar({ tipo: 'exito', titulo: 'Técnico actualizado', mensaje: `Se guardó el nombre ${editado.nombreCompleto}.` })
  }

  // Evento onClick de "Eliminar": confirmación antes de borrar
  const manejarEliminar = (tecnico) => {
    const confirmado = window.confirm(
      `¿Eliminar a ${tecnico.nombreCompleto} de los técnicos de TI?\n\nEsta acción no se puede deshacer.`,
    )
    if (!confirmado) return
    try {
      eliminarTecnico(tecnico.id)
      notificar({ tipo: 'aviso', titulo: 'Técnico eliminado', mensaje: `${tecnico.nombreCompleto} ya no está en la lista.` })
    } catch (err) {
      notificar({ tipo: 'error', titulo: 'No se pudo eliminar', mensaje: err.message })
    }
  }

  return (
    <>
      <div className="tecnicos-barra">
        <p className="tecnicos-resumen">
          {pluralizar(tecnicos.length, 'técnico', 'técnicos')} de soporte. Registran los préstamos ("Prestado por") y
          reciben las devoluciones ("Recibido por").
        </p>
        <button type="button" className="boton boton-primario" onClick={() => setModal({ tipo: 'agregar' })}>
          + Agregar técnico
        </button>
      </div>

      {tecnicos.length === 0 ? (
        <p className="colaboradores-vacio">No hay técnicos. Agrega uno para poder registrar préstamos.</p>
      ) : (
        <ul className="lista-tecnicos">
          {tecnicos.map((tecnico) => {
            const movimientos = contarMovimientosTecnico(historial, tecnico.id)
            const idNota = `nota-tecnico-${tecnico.id}`
            return (
              <li key={tecnico.id} className="tecnico-fila">
                <div className="tecnico-datos">
                  <span className="tecnico-avatar" aria-hidden="true">
                    🛠
                  </span>
                  <div>
                    <h2 className="tecnico-nombre">{tecnico.nombreCompleto}</h2>
                    <p className="tecnico-movimientos">
                      {movimientos > 0
                        ? pluralizar(movimientos, 'movimiento registrado', 'movimientos registrados')
                        : 'Sin movimientos registrados'}
                    </p>
                  </div>
                </div>
                <div className="tecnico-botones">
                  <button
                    type="button"
                    className="boton boton-secundario"
                    onClick={() => setModal({ tipo: 'editar', tecnico })}
                    aria-label={`Editar a ${tecnico.nombreCompleto}`}
                  >
                    ✎ Editar
                  </button>
                  <button
                    type="button"
                    className="boton boton-secundario boton-peligro"
                    onClick={() => manejarEliminar(tecnico)}
                    disabled={movimientos > 0}
                    aria-label={`Eliminar a ${tecnico.nombreCompleto}`}
                    aria-describedby={movimientos > 0 ? idNota : undefined}
                  >
                    🗑 Eliminar
                  </button>
                </div>
                {movimientos > 0 && (
                  <p id={idNota} className="tecnico-nota">
                    No se puede eliminar: tiene préstamos o devoluciones en el historial.
                  </p>
                )}
              </li>
            )
          })}
        </ul>
      )}

      <p className="colaboradores-nota">"Técnico 2" y "Técnico 3" son nombres de ejemplo.</p>

      {modal?.tipo === 'agregar' && (
        <Modal titulo="Agregar técnico de TI" onCerrar={cerrarModal}>
          <FormularioTecnico onGuardar={manejarAgregar} onCancelar={cerrarModal} />
        </Modal>
      )}
      {modal?.tipo === 'editar' && (
        <Modal titulo="Editar técnico de TI" onCerrar={cerrarModal}>
          <FormularioTecnico tecnico={modal.tecnico} onGuardar={manejarEditar} onCancelar={cerrarModal} />
        </Modal>
      )}
    </>
  )
}

export default GestionTecnicos
