import { useCallback, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import TituloPagina from '../components/comunes/TituloPagina'
import Cargando from '../components/comunes/Cargando'
import Modal from '../components/comunes/Modal'
import TarjetaColaborador from '../components/colaboradores/TarjetaColaborador'
import FormularioColaborador from '../components/colaboradores/FormularioColaborador'
import GestionTecnicos from '../components/tecnicos/GestionTecnicos'
import { usePrestamos } from '../context/PrestamosContext'
import { useNotificaciones } from '../context/NotificacionesContext'
import { contarPrestamosActivos, filtrarColaboradores } from '../utils/colaboradores'
import { pluralizar } from '../utils/texto'
import './Colaboradores.css'

/**
 * Vista extra: Colaboradores (/colaboradores)
 * Dos pestañas:
 *  1. Colaboradores: personas que pueden recibir equipos en préstamo.
 *  2. Técnicos de TI: quienes registran préstamos y reciben devoluciones
 *     (componente GestionTecnicos).
 * La pestaña abierta va en la URL (?pestana=tecnicos), así se puede enlazar.
 *
 * Pestaña Colaboradores:
 *  - Buscador por nombre, cargo o área (filtra mientras se escribe)
 *  - Tarjetas con nombre, cargo, área, correo y préstamos activos
 *  - CRUD: agregar, editar y eliminar (no se elimina si tiene préstamos activos)
 * Los datos y las acciones vienen del PrestamosContext (y de ahí a localStorage).
 */
function Colaboradores() {
  const { colaboradores, historial, cargando, error, agregarColaborador, editarColaborador, eliminarColaborador } =
    usePrestamos()
  const { notificar } = useNotificaciones()

  // Pestaña actual leída de la URL: /colaboradores?pestana=tecnicos
  const [parametros, setParametros] = useSearchParams()
  const pestana = parametros.get('pestana') === 'tecnicos' ? 'tecnicos' : 'colaboradores'
  // replace: cambiar de pestaña no llena el historial del navegador
  const cambiarPestana = (nueva) =>
    setParametros(nueva === 'tecnicos' ? { pestana: 'tecnicos' } : {}, { replace: true })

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
        subtitulo="Personas que reciben equipos en préstamo y técnicos de TI que los registran. Agrega, edita o elimina."
      />

      {/* Pestañas (role="tablist" para lectores de pantalla) */}
      <div className="pestanas" role="tablist" aria-label="Secciones de la vista Colaboradores">
        {[
          { id: 'colaboradores', texto: 'Colaboradores' },
          { id: 'tecnicos', texto: 'Técnicos de TI' },
        ].map((opcion) => (
          <button
            key={opcion.id}
            type="button"
            role="tab"
            id={`pestana-${opcion.id}`}
            aria-selected={pestana === opcion.id}
            aria-controls="panel-colaboradores"
            className="pestana"
            onClick={() => cambiarPestana(opcion.id)}
          >
            {opcion.texto}
          </button>
        ))}
      </div>

      <div id="panel-colaboradores" role="tabpanel" aria-labelledby={`pestana-${pestana}`}>
        {pestana === 'tecnicos' ? <GestionTecnicos /> : contenido}
      </div>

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
