import { useCallback, useEffect, useState } from 'react'
import TituloPagina from '../components/comunes/TituloPagina'
import ListaSkeleton from '../components/equipos/ListaSkeleton'
import ContadorEstados from '../components/equipos/ContadorEstados'
import Filtros from '../components/equipos/Filtros'
import ListaEquipos from '../components/equipos/ListaEquipos'
import Paginacion from '../components/equipos/Paginacion'
import SidebarDetalle from '../components/equipos/SidebarDetalle'
import AccionesEquipo from '../components/prestamos/AccionesEquipo'
import Modal from '../components/comunes/Modal'
import FormularioEquipo from '../components/inventario/FormularioEquipo'
import AdministrarEquipo from '../components/inventario/AdministrarEquipo'
import ImportarInventario from '../components/inventario/ImportarInventario'
import AyudaImportar from '../components/inventario/AyudaImportar'
import { usePrestamos } from '../context/PrestamosContext'
import { useNotificaciones } from '../context/NotificacionesContext'
import { descargarPlantilla } from '../utils/importarInventario'
import { pluralizar } from '../utils/texto'
import {
  paginar,
  calcularTotalPaginas,
  hayFiltrosActivos,
  CATEGORIAS,
  ESTADOS,
  EQUIPOS_POR_PAGINA,
  FILTROS_INICIALES,
} from '../utils/equipos'
import './Equipos.css'

/**
 * Vista: Inventario de equipos (/equipos)
 *
 * 1. Lee del contexto el inventario, la lista ya filtrada y los filtros aplicados.
 * 2. Guarda en un estado local la página actual (empieza en 1).
 * 3. Recorta la lista filtrada con paginar() para mostrar solo 10 tarjetas.
 * 4. Administra el inventario: "+ Agregar equipo" y, desde el sidebar,
 *    "Editar" y "Eliminar" (CRUD guardado en el PrestamosContext), además de
 *    "Importar inventario" desde Excel/CSV y "Descargar plantilla".
 */
function Equipos() {
  const {
    equipos,
    equiposFiltrados,
    filtros,
    conteo,
    cargando,
    error,
    aplicarFiltros,
    limpiarFiltros,
    equipoSeleccionado,
    seleccionarEquipo,
    cerrarDetalle,
    agregarEquipo,
    agregarEquipos,
    editarEquipo,
    eliminarEquipo,
    ubicacionOriginalDe,
  } = usePrestamos()
  const { notificar } = useNotificaciones()

  // Estado local: solo esta vista necesita saber en qué página está
  const [paginaActual, setPaginaActual] = useState(1)
  // Borrador del formulario de filtros (lo escrito, aún sin aplicar).
  // Vive aquí y no dentro de <Filtros> para que los contadores de estado
  // puedan cambiar también el selector "Estado".
  const [borrador, setBorrador] = useState(filtros)
  // Ventana abierta: null (ninguna), { tipo: 'agregar' }, { tipo: 'importar' }
  // o { tipo: 'editar', equipo }
  const [modal, setModal] = useState(null)

  // Si el usuario sale de esta vista con el sidebar abierto, se cierra
  // (limpieza al desmontar). Así no reaparece abierto al volver.
  useEffect(() => {
    return () => cerrarDetalle()
  }, [cerrarDetalle])

  const totalPaginas = calcularTotalPaginas(equiposFiltrados.length)
  // Si se elimina el último equipo de la última página, esa página deja de
  // existir: Math.min hace que se muestre la anterior en lugar de una vacía
  const pagina = Math.min(paginaActual, totalPaginas)
  const equiposDeLaPagina = paginar(equiposFiltrados, pagina)

  // Rango que se está viendo, por ejemplo "11–20 de 60"
  const desde = (pagina - 1) * EQUIPOS_POR_PAGINA + 1
  const hasta = desde + equiposDeLaPagina.length - 1

  // Evento de la paginación: cambia de página y sube al inicio de la lista
  const cambiarPagina = (nuevaPagina) => {
    setPaginaActual(nuevaPagina)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // Filtrar y Limpiar actualizan el contexto y vuelven a la página 1
  const manejarFiltrar = (nuevosFiltros) => {
    aplicarFiltros(nuevosFiltros)
    setPaginaActual(1)
  }

  const manejarLimpiar = () => {
    setBorrador(FILTROS_INICIALES)
    limpiarFiltros()
    setPaginaActual(1)
  }

  // Evento onClick de un contador: filtra por ese estado, sin tocar el
  // texto ni la categoría ya aplicados. Si ese estado ya estaba activo,
  // el segundo clic quita el filtro de estado.
  const manejarFiltrarPorEstado = (estado) => {
    const nuevoEstado = filtros.estado === estado ? '' : estado
    aplicarFiltros({ ...filtros, estado: nuevoEstado })
    // Se sincroniza el selector "Estado" del formulario
    setBorrador((anterior) => ({ ...anterior, estado: nuevoEstado }))
    setPaginaActual(1)
  }

  // ---------------------------------------------------------
  // CRUD del inventario
  // ---------------------------------------------------------
  // useCallback: el Modal usa onCerrar dentro de un useEffect
  const cerrarModal = useCallback(() => setModal(null), [])

  // Guardar del formulario "Agregar equipo". Si agregarEquipo lanza un
  // Error, lo atrapa el formulario y lo muestra (no se cierra la ventana).
  const manejarAgregar = (datos) => {
    const nuevo = agregarEquipo(datos)
    setModal(null)
    notificar({
      tipo: 'exito',
      titulo: 'Equipo agregado',
      mensaje: `${nuevo.nombre} (${nuevo.serial}) ya está en el inventario.`,
    })
    // Se abre su detalle para confirmar cómo quedó
    seleccionarEquipo(nuevo)
  }

  // "Importar" en la vista previa: se agregan las filas válidas
  const manejarImportar = (listaDatos) => {
    const cantidad = agregarEquipos(listaDatos)
    setModal(null)
    notificar({
      tipo: 'exito',
      titulo: 'Inventario importado',
      mensaje: `Se agregaron ${pluralizar(cantidad, 'equipo', 'equipos')} al final del inventario.`,
    })
  }

  // "Descargar plantilla": SheetJS genera el .xlsx (función async)
  const manejarPlantilla = async () => {
    try {
      await descargarPlantilla()
    } catch {
      notificar({ tipo: 'error', titulo: 'No se pudo descargar', mensaje: 'Inténtalo de nuevo en unos segundos.' })
    }
  }

  // "Editar" en el sidebar: se cierra el sidebar y se abre el formulario
  const abrirEdicion = (equipo) => {
    cerrarDetalle()
    setModal({ tipo: 'editar', equipo })
  }

  // Al guardar o cancelar la edición se vuelve al detalle del equipo
  const cerrarEdicion = () => {
    const equipo = modal.equipo
    setModal(null)
    seleccionarEquipo(equipo)
  }

  const manejarEditar = (datos) => {
    const editado = editarEquipo(modal.equipo.id, datos)
    setModal(null)
    seleccionarEquipo(editado)
    notificar({ tipo: 'exito', titulo: 'Equipo actualizado', mensaje: `Se guardaron los cambios de ${editado.nombre}.` })
  }

  // "Eliminar" en el sidebar: confirmación antes de borrar
  const manejarEliminar = (equipo) => {
    const confirmado = window.confirm(
      `¿Eliminar "${equipo.nombre}" (${equipo.serial}) del inventario?

` +
        'Sus préstamos anteriores seguirán en el historial. Esta acción no se puede deshacer.',
    )
    if (!confirmado) return
    try {
      eliminarEquipo(equipo.id)
      notificar({ tipo: 'aviso', titulo: 'Equipo eliminado', mensaje: `${equipo.nombre} ya no está en el inventario.` })
    } catch (error) {
      notificar({ tipo: 'error', titulo: 'No se pudo eliminar', mensaje: error.message })
    }
  }

  // Contenido según el estado de la carga
  let contenido
  if (cargando) {
    // Mientras llegan los datos: texto "Cargando…" + tarjetas esqueleto (skeletons)
    contenido = (
      <>
        <p className="equipos-cargando" role="status">
          Cargando equipos…
        </p>
        <ListaSkeleton cantidad={EQUIPOS_POR_PAGINA} />
      </>
    )
  } else if (error) {
    contenido = (
      <p className="equipos-error" role="alert">
        {error}. Intenta recargar la página.
      </p>
    )
  } else {
    contenido = (
      <>
        <div className="equipos-gestion">
          <button type="button" className="boton boton-primario" onClick={() => setModal({ tipo: 'agregar' })}>
            + Agregar equipo
          </button>
          <button type="button" className="boton boton-secundario" onClick={() => setModal({ tipo: 'importar' })}>
            Importar inventario
          </button>
          <button type="button" className="boton boton-secundario" onClick={manejarPlantilla}>
            Descargar plantilla
          </button>
          {/* Botón (?) con los 3 pasos para importar un inventario de Excel */}
          <AyudaImportar />
        </div>

        <ContadorEstados
          conteo={conteo}
          total={equipos.length}
          estadoActivo={filtros.estado}
          onSeleccionarEstado={manejarFiltrarPorEstado}
        />

        <Filtros
          categorias={CATEGORIAS}
          estados={ESTADOS}
          borrador={borrador}
          onCambiarBorrador={setBorrador}
          onFiltrar={manejarFiltrar}
          onLimpiar={manejarLimpiar}
        />

        {/* aria-live: el lector de pantalla anuncia el cambio de resultados */}
        <p className="equipos-rango" aria-live="polite">
          {equiposFiltrados.length > 0
            ? `Mostrando ${desde}–${hasta} de ${equiposFiltrados.length} equipos`
            : '0 resultados'}
          {hayFiltrosActivos(filtros) && ` (filtrados de ${equipos.length} en total)`}
        </p>

        <ListaEquipos equipos={equiposDeLaPagina} />

        <Paginacion
          paginaActual={pagina}
          totalPaginas={totalPaginas}
          onCambiarPagina={cambiarPagina}
        />
      </>
    )
  }

  return (
    <section className="contenedor">
      <TituloPagina
        titulo="Inventario de equipos"
        subtitulo="Inventario de equipos de TI para préstamo a los colaboradores, con su estado actual."
      />
      {contenido}

      {/* El sidebar solo existe mientras hay un equipo seleccionado.
          Debajo de los 8 atributos van las acciones de préstamo (children).
          key={id}: al cambiar de equipo, las acciones empiezan de cero. */}
      {equipoSeleccionado && (
        <SidebarDetalle equipo={equipoSeleccionado} onCerrar={cerrarDetalle}>
          <AdministrarEquipo
            equipo={equipoSeleccionado}
            onEditar={() => abrirEdicion(equipoSeleccionado)}
            onEliminar={() => manejarEliminar(equipoSeleccionado)}
          />
          <AccionesEquipo key={equipoSeleccionado.id} equipo={equipoSeleccionado} />
        </SidebarDetalle>
      )}

      {/* Ventanas del CRUD: solo existen mientras están abiertas */}
      {modal?.tipo === 'agregar' && (
        <Modal titulo="Agregar equipo" onCerrar={cerrarModal}>
          <FormularioEquipo onGuardar={manejarAgregar} onCancelar={cerrarModal} />
        </Modal>
      )}

      {modal?.tipo === 'importar' && (
        <Modal titulo="Importar inventario desde Excel o CSV" ancho="grande" onCerrar={cerrarModal}>
          <ImportarInventario onImportar={manejarImportar} onCancelar={cerrarModal} />
        </Modal>
      )}

      {modal?.tipo === 'editar' && (
        <Modal titulo="Editar equipo" onCerrar={cerrarEdicion}>
          <FormularioEquipo
            equipo={modal.equipo}
            ubicacionOriginal={ubicacionOriginalDe(modal.equipo.id)}
            onGuardar={manejarEditar}
            onCancelar={cerrarEdicion}
          />
        </Modal>
      )}
    </section>
  )
}

export default Equipos
