import { useCallback, useEffect, useState } from 'react'
import { PrestamosContext } from './PrestamosContext'
import { obtenerEquipos, obtenerColaboradores } from '../services/equiposService'
import { filtrarEquipos, contarPorEstado, FILTROS_INICIALES } from '../utils/equipos'
import { CLAVES, GUARDADO, MENSAJE_SIN_ESPACIO, leerLocal, guardarLocal, borrarLocal } from '../utils/almacenamiento'
import { useNotificaciones } from './NotificacionesContext'
import {
  aplicarEstadosGuardados,
  buscarPrestamoActivo,
  crearPrestamo,
  validarCondicion,
  obtenerUbicacionOriginal,
  ubicacionColaborador,
  UBICACION_REPARACION,
} from '../utils/prestamos'
import { validarEquipo, prepararEquipo, siguienteId } from '../utils/inventario'
import { validarColaborador, prepararColaborador, contarPrestamosActivos } from '../utils/colaboradores'
import { validarTecnico, prepararTecnico, contarMovimientosTecnico } from '../utils/tecnicos'
import { TECNICOS_EJEMPLO } from '../data/tecnicos'

/**
 * Lee de localStorage una lista guardada (inventario o colaboradores).
 * Si no existe o no es un arreglo (dato dañado) devuelve null,
 * y la app usa los datos de ejemplo del JSON.
 */
function leerLista(clave) {
  const guardado = leerLocal(clave, null)
  return Array.isArray(guardado) ? guardado : null
}

/**
 * Tema al abrir la app: el guardado en localStorage o, si no hay,
 * el oscuro (es la identidad visual de PrestaTech: "tech oscuro con neón").
 */
function temaInicial() {
  const guardado = leerLocal(CLAVES.tema, null)
  if (guardado === 'claro' || guardado === 'oscuro') return guardado
  return 'oscuro'
}

/**
 * Proveedor del estado global. Envuelve toda la aplicación (main.jsx),
 * así cualquier componente puede leer estos datos con usePrestamos().
 *
 * Maneja:
 *  - equipos, colaboradores, cargando, error -> carga inicial con fetch
 *  - inventarioGuardado                       -> CRUD de equipos (en localStorage)
 *  - colaboradoresGuardados                   -> CRUD de colaboradores (en localStorage)
 *  - tecnicosGuardados                        -> CRUD de técnicos de TI (en localStorage)
 *  - tecnicoEnTurnoId                         -> técnico que atiende ahora (en localStorage)
 *  - estadosGuardados, ubicacionesGuardadas,
 *    historial                                -> préstamos (en localStorage)
 *  - equipoSeleccionado                       -> equipo que se muestra en el sidebar
 *  - filtros                                  -> filtros aplicados (al presionar "Filtrar")
 *  - tema                                     -> 'claro' u 'oscuro'
 */
function PrestamosProvider({ children }) {
  // Datos que llegan de los archivos JSON (los 60 equipos de ejemplo)
  const [equiposJson, setEquiposJson] = useState([])
  const [colaboradoresJson, setColaboradoresJson] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState(null)

  // Datos que se guardan en localStorage. La función dentro de useState
  // (inicialización perezosa) lee localStorage UNA sola vez, al montar.
  const [estadosGuardados, setEstadosGuardados] = useState(() => leerLocal(CLAVES.estados, {}))
  // Ubicación dinámica: { idEquipo: { actual, original } }. Solo están los
  // equipos que se movieron; "original" se guarda para poder restaurarla.
  const [ubicacionesGuardadas, setUbicacionesGuardadas] = useState(() => leerLocal(CLAVES.ubicaciones, {}))
  const [historial, setHistorial] = useState(() => leerLocal(CLAVES.historial, []))
  // Inventario propio de la empresa (CRUD). null = nunca se ha modificado:
  // se usa el del JSON. Al agregar, editar o eliminar el primer equipo se
  // guarda aquí una COPIA completa del inventario y desde entonces se usa esa.
  const [inventarioGuardado, setInventarioGuardado] = useState(() => leerLista(CLAVES.inventario))
  // Lo mismo con los colaboradores: null = usar los 11 de ejemplo del JSON
  const [colaboradoresGuardados, setColaboradoresGuardados] = useState(() => leerLista(CLAVES.colaboradores))
  // Y con los técnicos de TI: null = usar los 3 de ejemplo (data/tecnicos.js)
  const [tecnicosGuardados, setTecnicosGuardados] = useState(() => leerLista(CLAVES.tecnicos))
  // Técnico en turno: se guarda solo su id (null = nadie elegido todavía).
  // Se recuerda en localStorage para no elegirlo cada vez que se abre la app.
  const [tecnicoEnTurnoId, setTecnicoEnTurnoId] = useState(() => leerLocal(CLAVES.tecnicoEnTurno, null))

  // Se guarda solo el id: el equipo se busca en la lista actualizada,
  // así el sidebar muestra al instante el estado nuevo tras un préstamo
  const [equipoSeleccionadoId, setEquipoSeleccionadoId] = useState(null)
  const [filtros, setFiltros] = useState(FILTROS_INICIALES)
  const [tema, setTema] = useState(temaInicial)

  // ---------------------------------------------------------
  // Ciclo de vida: carga inicial (se ejecuta una sola vez al montar,
  // por eso el arreglo de dependencias está vacío []).
  // ---------------------------------------------------------
  useEffect(() => {
    // AbortController permite cancelar los fetch si el componente se desmonta
    const controlador = new AbortController()

    async function cargarDatos() {
      try {
        // Promise.all lanza las dos peticiones A LA VEZ y espera a que
        // terminen ambas. Devuelve un arreglo con los dos resultados.
        const [datosEquipos, datosColaboradores] = await Promise.all([
          obtenerEquipos(controlador.signal),
          obtenerColaboradores(controlador.signal),
        ])
        setEquiposJson(datosEquipos)
        setColaboradoresJson(datosColaboradores)
      } catch (err) {
        // Si la cancelamos nosotros (AbortError) no es un error real
        if (err.name !== 'AbortError') {
          setError(err.message)
        }
      } finally {
        if (!controlador.signal.aborted) {
          setCargando(false)
        }
      }
    }

    cargarDatos()

    // Función de limpieza: React la ejecuta al desmontar el componente
    return () => controlador.abort()
  }, [])

  // ---------------------------------------------------------
  // Persistencia: cada vez que cambian los estados o el historial,
  // se guardan en localStorage.
  // Si el navegador se quedó sin espacio (por las fotos de los equipos),
  // se avisa con un toast en lugar de fallar en silencio.
  // ---------------------------------------------------------
  const { notificar } = useNotificaciones()
  // useCallback: la función no cambia entre renders (se usa en los efectos)
  const avisarSiNoHayEspacio = useCallback(
    (resultado) => {
      if (resultado === GUARDADO.sinEspacio) {
        notificar({
          tipo: 'error',
          titulo: 'Almacenamiento lleno',
          mensaje: `${MENSAJE_SIN_ESPACIO} El último cambio se perderá al recargar la página.`,
        })
      }
    },
    [notificar],
  )

  useEffect(() => {
    avisarSiNoHayEspacio(guardarLocal(CLAVES.estados, estadosGuardados))
  }, [estadosGuardados, avisarSiNoHayEspacio])

  useEffect(() => {
    avisarSiNoHayEspacio(guardarLocal(CLAVES.ubicaciones, ubicacionesGuardadas))
  }, [ubicacionesGuardadas, avisarSiNoHayEspacio])

  useEffect(() => {
    avisarSiNoHayEspacio(guardarLocal(CLAVES.historial, historial))
  }, [historial, avisarSiNoHayEspacio])

  // El inventario propio solo se guarda si existe (null = usar el JSON).
  // Las acciones del CRUD ya lo guardaron antes con guardarListaOFallar();
  // este efecto se encarga sobre todo de borrarlo al restablecer.
  useEffect(() => {
    if (inventarioGuardado === null) borrarLocal(CLAVES.inventario)
    else guardarLocal(CLAVES.inventario, inventarioGuardado)
  }, [inventarioGuardado])

  useEffect(() => {
    if (colaboradoresGuardados === null) borrarLocal(CLAVES.colaboradores)
    else guardarLocal(CLAVES.colaboradores, colaboradoresGuardados)
  }, [colaboradoresGuardados])

  useEffect(() => {
    if (tecnicosGuardados === null) borrarLocal(CLAVES.tecnicos)
    else guardarLocal(CLAVES.tecnicos, tecnicosGuardados)
  }, [tecnicosGuardados])

  useEffect(() => {
    if (tecnicoEnTurnoId === null) borrarLocal(CLAVES.tecnicoEnTurno)
    else guardarLocal(CLAVES.tecnicoEnTurno, tecnicoEnTurnoId)
  }, [tecnicoEnTurnoId])

  // ---------------------------------------------------------
  // Efecto del tema: cada vez que cambia "tema" se actualiza el
  // atributo data-theme de <html> (el CSS cambia los colores)
  // y se guarda la preferencia en localStorage.
  // ---------------------------------------------------------
  useEffect(() => {
    document.documentElement.dataset.theme = tema
    guardarLocal(CLAVES.tema, tema)
  }, [tema])

  // ---------------------------------------------------------
  // Valores calculados a partir del estado (no se guardan en useState
  // porque siempre se pueden obtener de otros estados).
  // ---------------------------------------------------------
  // Inventario de trabajo: el propio de la empresa o, si no hay, el del JSON
  const equiposBase = inventarioGuardado ?? equiposJson
  const colaboradores = colaboradoresGuardados ?? colaboradoresJson
  const tecnicos = tecnicosGuardados ?? TECNICOS_EJEMPLO
  // Si el id guardado ya no existe en la lista, es como no tener técnico
  const tecnicoEnTurno = tecnicos.find((tecnico) => tecnico.id === tecnicoEnTurnoId) ?? null
  const equipos =aplicarEstadosGuardados(equiposBase, estadosGuardados, ubicacionesGuardadas)
  const equiposFiltrados = filtrarEquipos(equipos, filtros)
  // El conteo usa el inventario TOTAL, no la lista filtrada
  const conteo = contarPorEstado(equipos)
  const equipoSeleccionado = equipos.find((equipo) => equipo.id === equipoSeleccionadoId) ?? null

  // ---------------------------------------------------------
  // Acciones: sidebar, filtros y tema
  // ---------------------------------------------------------
  const seleccionarEquipo = (equipo) => setEquipoSeleccionadoId(equipo.id)
  // useCallback mantiene la MISMA función entre renders. Es necesario porque
  // la vista Equipos la usa dentro de un useEffect (si cambiara en cada
  // render, el efecto se volvería a ejecutar y cerraría el sidebar).
  const cerrarDetalle = useCallback(() => setEquipoSeleccionadoId(null), [])

  // Recibe un objeto { texto, categoria, estado } (se guarda una copia)
  const aplicarFiltros = (nuevosFiltros) => setFiltros({ ...nuevosFiltros })
  const limpiarFiltros = () => setFiltros(FILTROS_INICIALES)

  /**
   * Cambia el técnico en turno (selector del header).
   * @param {number|null} tecnicoId - null = ninguno
   */
  const elegirTecnicoEnTurno = (tecnicoId) => setTecnicoEnTurnoId(tecnicoId)

  // Sin técnico en turno no se registran préstamos ni devoluciones
  const MENSAJE_SIN_TECNICO = 'Elige el técnico en turno antes de registrar préstamos o devoluciones.'

  const alternarTema = () => setTema((temaActual) => (temaActual === 'claro' ? 'oscuro' : 'claro'))

  // Cambia el estado de un equipo (se guarda en el objeto de estados)
  const cambiarEstado = (equipoId, nuevoEstado) => {
    setEstadosGuardados((anteriores) => ({ ...anteriores, [equipoId]: nuevoEstado }))
  }

  // Ubicación original de un equipo (la de bodega u oficina de TI)
  const ubicacionOriginalDe = (equipoId) => {
    const equipoBase = equiposBase.find((e) => e.id === equipoId)
    return equipoBase ? obtenerUbicacionOriginal(equipoBase, ubicacionesGuardadas) : ''
  }

  /**
   * Mueve un equipo a otra ubicación guardando la original.
   * @param {number} equipoId
   * @param {string|null} nuevaUbicacion - null = volver a la ubicación original
   * @returns {string} la ubicación en la que quedó el equipo
   */
  const moverEquipo = (equipoId, nuevaUbicacion) => {
    const original = ubicacionOriginalDe(equipoId)
    setUbicacionesGuardadas((anteriores) => {
      // Se crea una copia del objeto para no modificar el estado anterior
      const copia = { ...anteriores }
      if (nuevaUbicacion === null) {
        // Volver a la original: se borra la entrada y el equipo usa la del JSON
        delete copia[equipoId]
      } else {
        copia[equipoId] = { actual: nuevaUbicacion, original }
      }
      return copia
    })
    return nuevaUbicacion ?? original
  }

  // ---------------------------------------------------------
  // Acciones: préstamo, devolución, reparación y restablecer.
  // Si algo no es válido lanzan un Error con el mensaje para el usuario.
  // ---------------------------------------------------------

  /**
   * Registra un préstamo: el equipo pasa a Prestado, se mueve al área del
   * colaborador y se agrega al historial.
   * La fecha y la hora se toman automáticamente (new Date()).
   */
  const registrarPrestamo = ({ equipoId, colaboradorId, condicionEntrega }) => {
    if (!tecnicoEnTurno) throw new Error(MENSAJE_SIN_TECNICO)
    const equipo = equipos.find((e) => e.id === equipoId)
    const colaborador = colaboradores.find((c) => c.id === colaboradorId)

    if (!equipo || equipo.estado !== 'Disponible') throw new Error('Este equipo no está disponible para préstamo.')
    if (!colaborador) throw new Error('Selecciona el colaborador que recibe el equipo.')
    const errorCondicion = validarCondicion(condicionEntrega, 'La condición de entrega')
    if (errorCondicion) throw new Error(errorCondicion)

    const nuevoPrestamo = crearPrestamo(
      equipo,
      colaborador,
      condicionEntrega,
      new Date(),
      ubicacionOriginalDe(equipoId),
      tecnicoEnTurno, // "Prestado por"
    )
    // El más reciente va primero en el historial
    setHistorial((anterior) => [nuevoPrestamo, ...anterior])
    cambiarEstado(equipoId, 'Prestado')
    // Ej.: 'Área de Educación Física – José Luis Oviedo Camacho'
    moverEquipo(equipoId, ubicacionColaborador(colaborador))
    return nuevoPrestamo
  }

  /**
   * Registra la devolución del préstamo activo del equipo.
   * Si llegó en las mismas condiciones -> Disponible y vuelve a su ubicación original.
   * Si no -> En mantenimiento y queda en la mesa de reparación de TI.
   * @returns {{ estado: string, ubicacion: string }} cómo y dónde quedó el equipo
   */
  const registrarDevolucion = ({ equipoId, condicionDevolucion, mismasCondiciones }) => {
    if (!tecnicoEnTurno) throw new Error(MENSAJE_SIN_TECNICO)
    const prestamoActivo = buscarPrestamoActivo(historial, equipoId)
    if (!prestamoActivo) throw new Error('Este equipo no tiene un préstamo activo.')
    const errorCondicion = validarCondicion(condicionDevolucion, 'La condición de devolución')
    if (errorCondicion) throw new Error(errorCondicion)

    const fechaDevolucion = new Date().toISOString()
    const nuevoEstado = mismasCondiciones ? 'Disponible' : 'En mantenimiento'
    // null = vuelve a la ubicación original
    const nuevaUbicacion = moverEquipo(equipoId, mismasCondiciones ? null : UBICACION_REPARACION)

    // map devuelve un arreglo nuevo: se cambia solo el préstamo activo
    setHistorial((anterior) =>
      anterior.map((prestamo) =>
        prestamo.id === prestamoActivo.id
          ? {
              ...prestamo,
              fechaDevolucion,
              condicionDevolucion: condicionDevolucion.trim(),
              mismasCondiciones,
              ubicacionDevolucion: nuevaUbicacion,
              // "Recibido por": el técnico en turno al momento de la devolución
              recibidoPorId: tecnicoEnTurno.id,
              recibidoPor: tecnicoEnTurno.nombreCompleto,
            }
          : prestamo,
      ),
    )

    cambiarEstado(equipoId, nuevoEstado)
    return { estado: nuevoEstado, ubicacion: nuevaUbicacion }
  }

  /**
   * Un equipo En mantenimiento vuelve a estar Disponible
   * y regresa a su ubicación original.
   * @returns {string} la ubicación a la que volvió
   */
  const marcarReparado = (equipoId) => {
    const equipo = equipos.find((e) => e.id === equipoId)
    if (!equipo || equipo.estado !== 'En mantenimiento') throw new Error('Este equipo no está en mantenimiento.')
    cambiarEstado(equipoId, 'Disponible')
    return moverEquipo(equipoId, null)
  }

  // ---------------------------------------------------------
  // Acciones: CRUD del inventario (agregar, editar, eliminar).
  // Igual que los préstamos: validan otra vez y, si algo no es válido,
  // lanzan un Error con el mensaje para el usuario.
  // Nunca se modifica el arreglo anterior: se crea uno NUEVO con
  // [...lista, nuevo], map (editar) o filter (eliminar).
  // ---------------------------------------------------------

  // Lanza el primer mensaje de error de una validación (si hay alguno)
  const lanzarSiHayErrores = (errores) => {
    const primerError = Object.values(errores)[0]
    if (primerError) throw new Error(primerError)
  }

  /**
   * Guarda una lista (inventario o colaboradores) en localStorage ANTES de
   * cambiar el estado. Si no hay espacio lanza un Error con un mensaje
   * claro: el formulario lo muestra y no se pierde nada de lo que había.
   * Así una foto que no cabe nunca "aparece" para luego desaparecer al recargar.
   */
  const guardarListaOFallar = (clave, lista) => {
    if (guardarLocal(clave, lista) === GUARDADO.sinEspacio) throw new Error(MENSAJE_SIN_ESPACIO)
  }

  const guardarInventario = (nuevoInventario) => {
    guardarListaOFallar(CLAVES.inventario, nuevoInventario)
    setInventarioGuardado(nuevoInventario)
  }

  const guardarColaboradores = (nuevaLista) => {
    guardarListaOFallar(CLAVES.colaboradores, nuevaLista)
    setColaboradoresGuardados(nuevaLista)
  }

  // Ids de equipos que aparecen en el historial (para no reutilizarlos)
  const idsEquiposEnHistorial = () => historial.map((prestamo) => prestamo.equipoId)

  /**
   * Agrega un equipo nuevo al final del inventario.
   * @param {object} datos - los 8 atributos del formulario (la imagen es opcional)
   * @returns {object} el equipo creado, con su id
   */
  const agregarEquipo = (datos) => {
    lanzarSiHayErrores(validarEquipo(datos, equiposBase))
    const nuevo = { id: siguienteId(equiposBase, idsEquiposEnHistorial()), ...prepararEquipo(datos) }
    guardarInventario([...equiposBase, nuevo])
    return nuevo
  }

  /**
   * Agrega VARIOS equipos a la vez (importación desde Excel/CSV).
   * Se agregan al inventario existente, sin reemplazarlo. Cada equipo se
   * valida contra el inventario + los que ya se agregaron en esta misma
   * importación, así tampoco se repiten seriales dentro del archivo.
   * @param {Array<object>} listaDatos - los 8 atributos de cada equipo
   * @returns {number} cuántos equipos se agregaron
   */
  const agregarEquipos = (listaDatos) => {
    const nuevoInventario = [...equiposBase]
    listaDatos.forEach((datos) => {
      lanzarSiHayErrores(validarEquipo(datos, nuevoInventario))
      nuevoInventario.push({ id: siguienteId(nuevoInventario, idsEquiposEnHistorial()), ...prepararEquipo(datos) })
    })
    guardarInventario(nuevoInventario)
    return listaDatos.length
  }

  /**
   * Edita los atributos de un equipo. El estado NO se edita aquí:
   * solo cambia con préstamo, devolución o reparación.
   * La ubicación del formulario es la ORIGINAL (bodega u oficina de TI).
   * @returns {object} el equipo editado
   */
  const editarEquipo = (equipoId, datos) => {
    const anterior = equiposBase.find((e) => e.id === equipoId)
    if (!anterior) throw new Error('El equipo ya no existe en el inventario.')
    lanzarSiHayErrores(validarEquipo(datos, equiposBase, { idActual: equipoId, validarEstado: false }))

    const editado = { id: equipoId, ...prepararEquipo({ ...datos, estado: anterior.estado }) }
    guardarInventario(equiposBase.map((equipo) => (equipo.id === equipoId ? editado : equipo)))

    // Si el equipo está fuera de su sitio (prestado o en reparación) se
    // actualiza la ubicación a la que volverá; la actual no cambia.
    if (ubicacionesGuardadas[equipoId]) {
      setUbicacionesGuardadas((anteriores) => ({
        ...anteriores,
        [equipoId]: { ...anteriores[equipoId], original: editado.ubicacion },
      }))
    }
    return editado
  }

  /**
   * Elimina un equipo del inventario. Un equipo Prestado NO se puede
   * eliminar: primero hay que registrar su devolución.
   * Sus préstamos anteriores se quedan en el historial (son una copia).
   * @returns {object} el equipo eliminado
   */
  const eliminarEquipo = (equipoId) => {
    const equipo = equipos.find((e) => e.id === equipoId)
    if (!equipo) throw new Error('El equipo ya no existe en el inventario.')
    if (equipo.estado === 'Prestado' || buscarPrestamoActivo(historial, equipoId))
      throw new Error('No se puede eliminar un equipo prestado. Registra primero su devolución.')

    guardarInventario(equiposBase.filter((e) => e.id !== equipoId))
    // Se borra también lo guardado de ese equipo (estado y ubicación)
    const sinEsteEquipo = (anteriores) => {
      const copia = { ...anteriores }
      delete copia[equipoId]
      return copia
    }
    setEstadosGuardados(sinEsteEquipo)
    setUbicacionesGuardadas(sinEsteEquipo)
    if (equipoSeleccionadoId === equipoId) setEquipoSeleccionadoId(null)
    return equipo
  }

  // ---------------------------------------------------------
  // Acciones: CRUD de colaboradores (mismo patrón que los equipos)
  // ---------------------------------------------------------

  // Ids de colaboradores que aparecen en el historial (para no reutilizarlos)
  const idsColaboradoresEnHistorial = () => historial.map((prestamo) => prestamo.colaboradorId)

  /** Agrega un colaborador. @returns {object} el colaborador creado */
  const agregarColaborador = (datos) => {
    lanzarSiHayErrores(validarColaborador(datos, colaboradores))
    const nuevo = { id: siguienteId(colaboradores, idsColaboradoresEnHistorial()), ...prepararColaborador(datos) }
    guardarColaboradores([...colaboradores, nuevo])
    return nuevo
  }

  /**
   * Edita un colaborador. Los préstamos ya registrados no cambian:
   * guardan una copia de sus datos del momento (como la hoja de papel).
   * @returns {object} el colaborador editado
   */
  const editarColaborador = (colaboradorId, datos) => {
    if (!colaboradores.some((c) => c.id === colaboradorId)) throw new Error('El colaborador ya no existe.')
    lanzarSiHayErrores(validarColaborador(datos, colaboradores, colaboradorId))
    const editado = { id: colaboradorId, ...prepararColaborador(datos) }
    guardarColaboradores(colaboradores.map((c) => (c.id === colaboradorId ? editado : c)))
    return editado
  }

  /**
   * Elimina un colaborador. Si tiene préstamos activos NO se puede:
   * primero hay que registrar la devolución de esos equipos.
   * @returns {object} el colaborador eliminado
   */
  const eliminarColaborador = (colaboradorId) => {
    const colaborador = colaboradores.find((c) => c.id === colaboradorId)
    if (!colaborador) throw new Error('El colaborador ya no existe.')
    if (contarPrestamosActivos(historial, colaboradorId) > 0)
      throw new Error(`${colaborador.nombreCompleto} tiene préstamos activos. Registra primero la devolución de sus equipos.`)
    guardarColaboradores(colaboradores.filter((c) => c.id !== colaboradorId))
    return colaborador
  }

  // ---------------------------------------------------------
  // Acciones: CRUD de técnicos de TI (mismo patrón que los colaboradores).
  // Un técnico con movimientos en el historial no se puede eliminar.
  // ---------------------------------------------------------

  const guardarTecnicos = (nuevaLista) => {
    guardarListaOFallar(CLAVES.tecnicos, nuevaLista)
    setTecnicosGuardados(nuevaLista)
  }

  // Ids de técnicos que aparecen en el historial (para no reutilizarlos)
  const idsTecnicosEnHistorial = () =>
    historial.flatMap((prestamo) => [prestamo.prestadoPorId, prestamo.recibidoPorId]).filter((id) => id != null)

  /** Agrega un técnico. @returns {object} el técnico creado */
  const agregarTecnico = (nombre) => {
    const errorNombre = validarTecnico(nombre, tecnicos)
    if (errorNombre) throw new Error(errorNombre)
    const nuevo = { id: siguienteId(tecnicos, idsTecnicosEnHistorial()), ...prepararTecnico(nombre) }
    guardarTecnicos([...tecnicos, nuevo])
    return nuevo
  }

  /**
   * Cambia el nombre de un técnico. Los préstamos ya registrados guardan
   * una copia del nombre del momento, así que no cambian.
   * @returns {object} el técnico editado
   */
  const editarTecnico = (tecnicoId, nombre) => {
    if (!tecnicos.some((t) => t.id === tecnicoId)) throw new Error('El técnico ya no existe.')
    const errorNombre = validarTecnico(nombre, tecnicos, tecnicoId)
    if (errorNombre) throw new Error(errorNombre)
    const editado = { id: tecnicoId, ...prepararTecnico(nombre) }
    guardarTecnicos(tecnicos.map((t) => (t.id === tecnicoId ? editado : t)))
    return editado
  }

  /**
   * Elimina un técnico. Si ya registró préstamos o recibió devoluciones
   * NO se puede: el historial debe seguir diciendo quién atendió cada uno.
   * @returns {object} el técnico eliminado
   */
  const eliminarTecnico = (tecnicoId) => {
    const tecnico = tecnicos.find((t) => t.id === tecnicoId)
    if (!tecnico) throw new Error('El técnico ya no existe.')
    if (contarMovimientosTecnico(historial, tecnicoId) > 0)
      throw new Error(`${tecnico.nombreCompleto} tiene movimientos registrados en el historial y no se puede eliminar.`)
    guardarTecnicos(tecnicos.filter((t) => t.id !== tecnicoId))
    // Si era el técnico en turno, el turno queda sin nadie
    if (tecnicoEnTurnoId === tecnicoId) setTecnicoEnTurnoId(null)
    return tecnico
  }

  /**
   * Borra lo guardado en localStorage y vuelve a los datos de ejemplo:
   * los 60 equipos y los 11 colaboradores del JSON y los 3 técnicos de
   * ejemplo (sin los agregados, editados o eliminados), estados y
   * ubicaciones iniciales e historial vacío.
   * El técnico en turno se conserva si sigue en la lista de ejemplo
   * (por su id); si era uno agregado, el turno queda sin técnico.
   */
  const restablecerDatos = () => {
    borrarLocal(CLAVES.estados)
    borrarLocal(CLAVES.ubicaciones)
    borrarLocal(CLAVES.historial)
    borrarLocal(CLAVES.inventario)
    borrarLocal(CLAVES.colaboradores)
    borrarLocal(CLAVES.tecnicos)
    setEstadosGuardados({})
    setUbicacionesGuardadas({})
    setHistorial([])
    setInventarioGuardado(null)
    setColaboradoresGuardados(null)
    setTecnicosGuardados(null)
    if (!TECNICOS_EJEMPLO.some((tecnico) => tecnico.id === tecnicoEnTurnoId)) setTecnicoEnTurnoId(null)
    setEquipoSeleccionadoId(null)
  }

  // Busca el préstamo activo de un equipo (para el formulario de devolución)
  const obtenerPrestamoActivo = (equipoId) => buscarPrestamoActivo(historial, equipoId)

  // Objeto con todo lo que comparte el contexto
  const valor = {
    equipos,
    colaboradores,
    tecnicos,
    tecnicoEnTurno,
    elegirTecnicoEnTurno,
    historial,
    cargando,
    error,
    equipoSeleccionado,
    filtros,
    tema,
    equiposFiltrados,
    conteo,
    seleccionarEquipo,
    cerrarDetalle,
    aplicarFiltros,
    limpiarFiltros,
    alternarTema,
    registrarPrestamo,
    registrarDevolucion,
    marcarReparado,
    restablecerDatos,
    agregarEquipo,
    agregarEquipos,
    editarEquipo,
    eliminarEquipo,
    agregarColaborador,
    editarColaborador,
    eliminarColaborador,
    agregarTecnico,
    editarTecnico,
    eliminarTecnico,
    obtenerPrestamoActivo,
    ubicacionOriginalDe,
  }

  return <PrestamosContext.Provider value={valor}>{children}</PrestamosContext.Provider>
}

export default PrestamosProvider
