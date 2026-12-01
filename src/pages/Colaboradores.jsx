import { useCallback, useState } from 'react'
import TituloPagina from '../components/comunes/TituloPagina'
import Cargando from '../components/comunes/Cargando'
import Modal from '../components/comunes/Modal'
import TarjetaColaborador from '../components/colaboradores/TarjetaColaborador'
import FormularioColaborador from '../components/colaboradores/FormularioColaborador'
import { usePrestamos } from '../context/PrestamosContext'
import { useNotificaciones } from '../context/NotificacionesContext'
import { contarPrestamosActivos, filtrarColaboradores } from '../utils/colaboradores'
import { pluralizar } from '../utils/texto'
import './Colaboradores.css'

/**
 * Vista extra: Colaboradores (/colaboradores)
 * Personas que pueden recibir equipos en préstamo.
 *  - Buscador por nombre, cargo o área (filtra mientras se escribe)
 *  - Tarjetas con nombre, cargo, área, correo y préstamos activos
 *  - CRUD: agregar, editar y eliminar (no se elimina si tiene préstamos activos)
 * Los datos y las acciones vienen del PrestamosContext (y de ahí a localStorage).
 */
function Colaboradores() {
  const { colaboradores, historial, cargando, error, agregarColaborador, editarColaborador, eliminarColaborador } =
    usePrestamos()
  const { notificar } = useNotificaciones()

  // Estado local: lo escrito en el buscador y la ventana abierta
  const [busqueda, setBusqueda] = useState('')
  // null, { tipo: 'agregar' } o { tipo: 'editar', colaborador }
  const [modal, setModal] = useState(null)

  // Lista calculada: no se guarda en un estado porque sale de otros datos
  const visibles = filtrarColaboradores(colaboradores, busqueda)
  const conPrestamos = colaboradores.filter((c) => contarPrestamosActivos(historial, c.id) > 0).length

  // useCallback: el Modal usa onCerrar dentro de un useEffect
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
    } catch (err) {
      notificar({ tipo: 'error', titulo: 'No se pudo eliminar', mensaje: err.message })
    }
  }

  // Contenido según el estado de la carga
  let contenido
  if (cargando) {
    contenido = <Cargando mensaje="Cargando colaboradores…" />
  } else if (error) {
    contenido = (
      <p className="colaboradores-error" role="alert">
        {error}. Intenta recargar la página.
      </p>
    )
  } else {
    contenido = (
      <>
        <div className="colaboradores-barra">
          {/* Buscador: evento onChange, filtra mientras se escribe */}
          <div className="colaboradores-buscador">
            <label htmlFor="buscar-colaborador">Buscar</label>
            <input
              id="buscar-colaborador"
              type="search"
              value={busqueda}
              onChange={(evento) => setBusqueda(evento.target.value)}
              placeholder="Nombre, cargo o área"
              autoComplete="off"
            />
          </div>
          <button type="button" className="boton boton-primario" onClick={() => setModal({ tipo: 'agregar' })}>
            + Agregar colaborador
          </button>
        </div>

        {/* aria-live: el lector de pantalla anuncia cuántos resultados hay */}
        <p className="colaboradores-resumen" aria-live="polite">
          {busqueda.trim()
            ? `${pluralizar(visibles.length, 'resultado', 'resultados')} de ${colaboradores.length}`
            : `${pluralizar(colaboradores.length, 'colaborador', 'colaboradores')} · ${conPrestamos} con préstamos activos`}
        </p>

        {colaboradores.length === 0 ? (
          <p className="colaboradores-vacio">No hay colaboradores. Agrega uno para poder registrar préstamos.</p>
        ) : visibles.length === 0 ? (
          <div className="colaboradores-vacio">
            <p>No hay colaboradores que coincidan con "{busqueda.trim()}".</p>
            <button type="button" className="boton boton-secundario" onClick={() => setBusqueda('')}>
              Limpiar búsqueda
            </button>
          </div>
        ) : (
          <ul className="lista-colaboradores">
            {visibles.map((colaborador) => (
              <li key={colaborador.id}>
                <TarjetaColaborador
                  colaborador={colaborador}
                  prestamosActivos={contarPrestamosActivos(historial, colaborador.id)}
                  onEditar={() => setModal({ tipo: 'editar', colaborador })}
                  onEliminar={() => manejarEliminar(colaborador)}
                />
              </li>
            ))}
          </ul>
        )}

        <p className="colaboradores-nota">
          Los colaboradores iniciales son datos de ejemplo (correos con el dominio reservado .example).
        </p>
      </>
    )
  }

  return (
    <section className="contenedor">
      <TituloPagina
        titulo="Colaboradores"
        subtitulo="Personas que pueden recibir equipos en préstamo. Agrega, edita o elimina colaboradores."
      />
      {contenido}

      {/* Ventanas del CRUD: solo existen mientras están abiertas */}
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

export default Colaboradores
