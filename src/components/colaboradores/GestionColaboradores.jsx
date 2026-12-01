import { useCallback, useState } from 'react'
import Modal from '../comunes/Modal'
import FormularioColaborador from './FormularioColaborador'
import { usePrestamos } from '../../context/PrestamosContext'
import { useNotificaciones } from '../../context/NotificacionesContext'
import { contarPrestamosActivos } from '../../utils/colaboradores'
import './GestionColaboradores.css'

/**
 * Sección "Colaboradores" de la vista Préstamos: lista de colaboradores
 * con su CRUD (agregar, editar y eliminar).
 * Un colaborador con préstamos activos no se puede eliminar.
 * Todo se guarda en el PrestamosContext (y de ahí en localStorage).
 */
function GestionColaboradores() {
  const { colaboradores, historial, agregarColaborador, editarColaborador, eliminarColaborador } = usePrestamos()
  const { notificar } = useNotificaciones()
  // Ventana abierta: null, { tipo: 'agregar' } o { tipo: 'editar', colaborador }
  const [modal, setModal] = useState(null)

  const cerrarModal = useCallback(() => setModal(null), [])

  const manejarAgregar = (datos) => {
    const nuevo = agregarColaborador(datos) // si lanza un Error, lo muestra el formulario
    setModal(null)
    notificar({ tipo: 'exito', titulo: 'Colaborador agregado', mensaje: `${nuevo.nombreCompleto} ya puede recibir equipos.` })
  }

  const manejarEditar = (datos) => {
    const editado = editarColaborador(modal.colaborador.id, datos)
    setModal(null)
    notificar({ tipo: 'exito', titulo: 'Colaborador actualizado', mensaje: `Se guardaron los cambios de ${editado.nombreCompleto}.` })
  }

  // Evento onClick de "Eliminar": confirmación antes de borrar
  const manejarEliminar = (colaborador) => {
    const confirmado = window.confirm(
      `¿Eliminar a ${colaborador.nombreCompleto} de la lista de colaboradores?\n\n` +
        'Sus préstamos anteriores seguirán en el historial. Esta acción no se puede deshacer.',
    )
    if (!confirmado) return
    try {
      eliminarColaborador(colaborador.id)
      notificar({ tipo: 'aviso', titulo: 'Colaborador eliminado', mensaje: `${colaborador.nombreCompleto} ya no está en la lista.` })
    } catch (error) {
      notificar({ tipo: 'error', titulo: 'No se pudo eliminar', mensaje: error.message })
    }
  }

  return (
    <section id="colaboradores" className="colaboradores" aria-labelledby="colaboradores-titulo">
      <div className="colaboradores-encabezado">
        <div>
          <h2 id="colaboradores-titulo" className="prestamos-subtitulo">
            Colaboradores
          </h2>
          <p className="colaboradores-nota">
            Personas que pueden recibir equipos en préstamo. Los colaboradores iniciales son datos de ejemplo.
          </p>
        </div>
        <button type="button" className="boton boton-primario" onClick={() => setModal({ tipo: 'agregar' })}>
          + Agregar colaborador
        </button>
      </div>

      {colaboradores.length === 0 ? (
        <p className="colaboradores-vacio">No hay colaboradores. Agrega uno para poder registrar préstamos.</p>
      ) : (
        <div className="tabla-envoltura" tabIndex={0} role="region" aria-label="Lista de colaboradores">
          <table className="tabla-colaboradores">
            <thead>
              <tr>
                <th scope="col">Nombre completo</th>
                <th scope="col">Documento</th>
                <th scope="col">Correo</th>
                <th scope="col">Cargo</th>
                <th scope="col">Área</th>
                <th scope="col">Préstamos activos</th>
                <th scope="col">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {colaboradores.map((colaborador) => {
                const activos = contarPrestamosActivos(historial, colaborador.id)
                return (
                  <tr key={colaborador.id}>
                    <td>{colaborador.nombreCompleto}</td>
                    <td>{colaborador.documento}</td>
                    <td>{colaborador.correo}</td>
                    <td>{colaborador.cargo}</td>
                    <td>{colaborador.area}</td>
                    <td>{activos}</td>
                    <td>
                      <div className="colaboradores-acciones">
                        <button
                          type="button"
                          className="boton boton-secundario"
                          onClick={() => setModal({ tipo: 'editar', colaborador })}
                          aria-label={`Editar a ${colaborador.nombreCompleto}`}
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          className="boton boton-secundario boton-peligro"
                          onClick={() => manejarEliminar(colaborador)}
                          disabled={activos > 0}
                          title={activos > 0 ? 'Tiene préstamos activos: registra primero la devolución' : undefined}
                          aria-label={`Eliminar a ${colaborador.nombreCompleto}`}
                        >
                          Eliminar
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="colaboradores-nota">Un colaborador con préstamos activos no se puede eliminar.</p>

      {modal?.tipo === 'agregar' && (
        <Modal titulo="Agregar colaborador" onCerrar={cerrarModal}>
          <FormularioColaborador onGuardar={manejarAgregar} onCancelar={cerrarModal} />
        </Modal>
      )}
      {modal?.tipo === 'editar' && (
        <Modal titulo="Editar colaborador" onCerrar={cerrarModal}>
          <FormularioColaborador colaborador={modal.colaborador} onGuardar={manejarEditar} onCancelar={cerrarModal} />
        </Modal>
      )}
    </section>
  )
}

export default GestionColaboradores
