import { useState } from 'react'
import CampoFormulario from '../comunes/CampoFormulario'
import BadgeEstado from '../comunes/BadgeEstado'
import { usePrestamos } from '../../context/PrestamosContext'
import { CATEGORIAS, imagenRespaldo, usarImagenRespaldo } from '../../utils/equipos'
import {
  EQUIPO_VACIO,
  ESTADOS_INICIALES,
  LIMITES_EQUIPO,
  validarEquipo,
  esImagenRespaldo,
} from '../../utils/inventario'
import '../comunes/FormularioGestion.css'

/**
 * Valores con los que arranca el formulario.
 * Al editar se copian los datos del equipo; la ubicación es la ORIGINAL
 * (bodega u oficina de TI) y, si la imagen es la ilustración de respaldo,
 * el campo queda vacío.
 */
function valoresIniciales(equipo, ubicacionOriginal) {
  if (!equipo) return EQUIPO_VACIO
  return {
    nombre: equipo.nombre,
    serial: equipo.serial,
    categoria: equipo.categoria,
    marca: equipo.marca,
    estado: equipo.estado,
    especificaciones: equipo.especificaciones,
    ubicacion: ubicacionOriginal ?? equipo.ubicacion,
    imagen: esImagenRespaldo(equipo.imagen) ? '' : equipo.imagen,
  }
}

/**
 * Formulario "Agregar equipo" / "Editar equipo" con los 8 atributos.
 * Props:
 *  - equipo: el equipo a editar, o null para agregar uno nuevo
 *  - ubicacionOriginal: (al editar) ubicación de bodega del equipo
 *  - onGuardar: recibe los valores; si algo no es válido lanza un Error
 *  - onCancelar: cierra el formulario sin guardar
 *
 * Todos los campos son obligatorios excepto la imagen.
 */
function FormularioEquipo({ equipo = null, ubicacionOriginal, onGuardar, onCancelar }) {
  const { equipos } = usePrestamos()
  const editando = equipo !== null

  // Estado del formulario: valores escritos, errores por campo y error general
  const [valores, setValores] = useState(() => valoresIniciales(equipo, ubicacionOriginal))
  const [errores, setErrores] = useState({})
  const [errorGeneral, setErrorGeneral] = useState('')

  // Opciones de la validación: al editar, el serial propio no cuenta como
  // repetido y el estado no se valida (no se edita a mano)
  const opciones = { idActual: editando ? equipo.id : null, validarEstado: !editando }

  // Evento onChange de cualquier campo (se usa "name" para saber cuál es)
  const manejarCambio = (evento) => {
    const { name, value } = evento.target
    const nuevosValores = { ...valores, [name]: value }
    setValores(nuevosValores)
    // Si el campo tenía error, se vuelve a validar mientras se corrige
    if (errores[name]) {
      const nuevosErrores = validarEquipo(nuevosValores, equipos, opciones)
      setErrores((anteriores) => ({ ...anteriores, [name]: nuevosErrores[name] }))
    }
  }

  // Evento onSubmit: valida todo y, si está bien, guarda
  const manejarEnvio = (evento) => {
    evento.preventDefault()
    const nuevosErrores = validarEquipo(valores, equipos, opciones)
    setErrores(nuevosErrores)
    if (Object.keys(nuevosErrores).length > 0) return

    try {
      onGuardar(valores)
    } catch (error) {
      setErrorGeneral(error.message)
    }
  }

  // Vista previa: la imagen escrita o, si está vacía, la ilustración de la categoría
  const vistaPrevia = valores.imagen.trim() || (valores.categoria ? imagenRespaldo(valores.categoria) : '')

  return (
    <form className="form-gestion" onSubmit={manejarEnvio} noValidate>
      <p className="form-gestion-nota">Todos los campos con * son obligatorios. La imagen es opcional.</p>

      <div className="form-gestion-grilla">
        <div className="form-gestion-completo">
          <CampoFormulario
            etiqueta="Nombre del equipo *"
            name="nombre"
            value={valores.nombre}
            onChange={manejarCambio}
            error={errores.nombre}
            maxLength={LIMITES_EQUIPO.nombre.max}
            placeholder="Ej.: Portátil Dell Latitude 3440"
          />
        </div>

        <CampoFormulario
          etiqueta="Serial *"
          name="serial"
          value={valores.serial}
          onChange={manejarCambio}
          error={errores.serial}
          maxLength={20}
          placeholder="Ej.: TI-PT-0061"
          ayuda="Único en el inventario. Se guarda en mayúsculas."
        />

        <CampoFormulario
          etiqueta="Categoría *"
          name="categoria"
          como="select"
          value={valores.categoria}
          onChange={manejarCambio}
          error={errores.categoria}
        >
          <option value="">Selecciona una categoría…</option>
          {CATEGORIAS.map((categoria) => (
            <option key={categoria} value={categoria}>
              {categoria}
            </option>
          ))}
        </CampoFormulario>

        <CampoFormulario
          etiqueta="Marca *"
          name="marca"
          value={valores.marca}
          onChange={manejarCambio}
          error={errores.marca}
          maxLength={LIMITES_EQUIPO.marca.max}
          placeholder="Ej.: Dell"
        />

        {/* El estado inicial se elige al agregar. Al editar solo se muestra:
            cambia con préstamo, devolución o "Marcar como reparado". */}
        {editando ? (
          <div className="form-gestion-fijo">
            <span>Estado</span>
            <span>
              <BadgeEstado estado={equipo.estado} />
            </span>
            <small>Cambia con préstamo, devolución o reparación.</small>
          </div>
        ) : (
          <CampoFormulario
            etiqueta="Estado inicial *"
            name="estado"
            como="select"
            value={valores.estado}
            onChange={manejarCambio}
            error={errores.estado}
            ayuda="Prestado solo se registra desde el detalle del equipo."
          >
            {ESTADOS_INICIALES.map((estado) => (
              <option key={estado} value={estado}>
                {estado}
              </option>
            ))}
          </CampoFormulario>
        )}

        <div className="form-gestion-completo">
          <CampoFormulario
            etiqueta={editando ? 'Ubicación en bodega u oficina de TI *' : 'Ubicación *'}
            name="ubicacion"
            value={valores.ubicacion}
            onChange={manejarCambio}
            error={errores.ubicacion}
            maxLength={LIMITES_EQUIPO.ubicacion.max}
            placeholder="Ej.: Bodega TI – Estante A3"
            ayuda={editando ? 'Es la ubicación a la que vuelve el equipo tras un préstamo o una reparación.' : undefined}
          />
        </div>

        <div className="form-gestion-completo">
          <CampoFormulario
            etiqueta="Especificaciones *"
            name="especificaciones"
            como="textarea"
            rows={3}
            value={valores.especificaciones}
            onChange={manejarCambio}
            error={errores.especificaciones}
            maxLength={LIMITES_EQUIPO.especificaciones.max}
            placeholder="Ej.: Intel Core i5, 16 GB RAM, SSD 512 GB, Windows 11 Pro"
          />
        </div>

        <div className="form-gestion-completo">
          <CampoFormulario
            etiqueta="Imagen (opcional)"
            name="imagen"
            type="url"
            value={valores.imagen}
            onChange={manejarCambio}
            error={errores.imagen}
            placeholder="https://… o /img/equipos/foto.jpg"
            ayuda="Si la dejas vacía se usa la ilustración de la categoría."
          />
        </div>

        {vistaPrevia && (
          <div className="form-gestion-completo form-gestion-vista-previa">
            {/* key: al cambiar la ruta, la <img> se crea de nuevo (por si antes falló) */}
            <img
              key={vistaPrevia}
              src={vistaPrevia}
              alt="Vista previa de la imagen del equipo"
              width="120"
              height="78"
              onError={(evento) => usarImagenRespaldo(evento, valores.categoria)}
            />
            <span className="form-gestion-nota">Vista previa de la imagen</span>
          </div>
        )}
      </div>

      {errorGeneral && (
        <p className="form-gestion-error" role="alert">
          {errorGeneral}
        </p>
      )}

      <div className="form-gestion-botones">
        <button type="button" className="boton boton-secundario" onClick={onCancelar}>
          Cancelar
        </button>
        <button type="submit" className="boton boton-primario">
          {editando ? 'Guardar cambios' : 'Agregar equipo'}
        </button>
      </div>
    </form>
  )
}

export default FormularioEquipo
