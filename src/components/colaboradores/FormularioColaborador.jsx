import { useState } from 'react'
import CampoFormulario from '../comunes/CampoFormulario'
import { usePrestamos } from '../../context/PrestamosContext'
import { COLABORADOR_VACIO, LIMITES_COLABORADOR, validarColaborador } from '../../utils/colaboradores'
import '../comunes/FormularioGestion.css'

/**
 * Formulario "Agregar colaborador" / "Editar colaborador".
 * Props:
 *  - colaborador: el colaborador a editar, o null para uno nuevo
 *  - onGuardar: recibe los valores; si algo no es válido lanza un Error
 *  - onCancelar: cierra sin guardar
 * Todos los campos son obligatorios.
 */
function FormularioColaborador({ colaborador = null, onGuardar, onCancelar }) {
  const { colaboradores } = usePrestamos()
  const editando = colaborador !== null
  const idActual = editando ? colaborador.id : null

  // Al editar se copian sus datos (sin el id); si no, el formulario vacío
  const [valores, setValores] = useState(() =>
    editando
      ? {
          nombreCompleto: colaborador.nombreCompleto,
          documento: colaborador.documento,
          correo: colaborador.correo,
          cargo: colaborador.cargo,
          area: colaborador.area,
        }
      : COLABORADOR_VACIO,
  )
  const [errores, setErrores] = useState({})
  const [errorGeneral, setErrorGeneral] = useState('')

  // Evento onChange: actualiza el campo y, si tenía error, lo revalida
  const manejarCambio = (evento) => {
    const { name, value } = evento.target
    const nuevosValores = { ...valores, [name]: value }
    setValores(nuevosValores)
    if (errores[name]) {
      const nuevosErrores = validarColaborador(nuevosValores, colaboradores, idActual)
      setErrores((anteriores) => ({ ...anteriores, [name]: nuevosErrores[name] }))
    }
  }

  // Evento onSubmit
  const manejarEnvio = (evento) => {
    evento.preventDefault()
    const nuevosErrores = validarColaborador(valores, colaboradores, idActual)
    setErrores(nuevosErrores)
    if (Object.keys(nuevosErrores).length > 0) return
    try {
      onGuardar(valores)
    } catch (error) {
      setErrorGeneral(error.message)
    }
  }

  return (
    <form className="form-gestion" onSubmit={manejarEnvio} noValidate>
      <p className="form-gestion-nota">Todos los campos son obligatorios.</p>

      <div className="form-gestion-grilla">
        <div className="form-gestion-completo">
          <CampoFormulario
            etiqueta="Nombre completo *"
            name="nombreCompleto"
            value={valores.nombreCompleto}
            onChange={manejarCambio}
            error={errores.nombreCompleto}
            maxLength={LIMITES_COLABORADOR.nombreCompleto.max}
            placeholder="Ej.: María Fernanda Gómez Ruiz"
          />
        </div>

        <CampoFormulario
          etiqueta="Documento *"
          name="documento"
          value={valores.documento}
          onChange={manejarCambio}
          error={errores.documento}
          inputMode="numeric"
          maxLength={15}
          placeholder="Ej.: 1.107.452.318"
        />

        <CampoFormulario
          etiqueta="Correo *"
          name="correo"
          type="email"
          value={valores.correo}
          onChange={manejarCambio}
          error={errores.correo}
          placeholder="nombre@empresa.com"
        />

        <CampoFormulario
          etiqueta="Cargo *"
          name="cargo"
          value={valores.cargo}
          onChange={manejarCambio}
          error={errores.cargo}
          maxLength={LIMITES_COLABORADOR.cargo.max}
          placeholder="Ej.: Docente de Ciencias"
        />

        <CampoFormulario
          etiqueta="Área *"
          name="area"
          value={valores.area}
          onChange={manejarCambio}
          error={errores.area}
          maxLength={LIMITES_COLABORADOR.area.max}
          placeholder="Ej.: Ciencias Naturales"
          ayuda='Se lee después de "Área de …" en la ubicación de los equipos prestados.'
        />
      </div>

      {editando && (
        <p className="form-gestion-nota">
          Los préstamos ya registrados conservan los datos que tenía el colaborador en ese momento.
        </p>
      )}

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
          {editando ? 'Guardar cambios' : 'Agregar colaborador'}
        </button>
      </div>
    </form>
  )
}

export default FormularioColaborador
