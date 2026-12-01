import { useState } from 'react'
import CampoFormulario from '../comunes/CampoFormulario'
import { usePrestamos } from '../../context/PrestamosContext'
import { LIMITES_TECNICO, validarTecnico } from '../../utils/tecnicos'
import '../comunes/FormularioGestion.css'

/**
 * Formulario "Agregar técnico" / "Editar técnico" (un solo campo: el nombre).
 * Props:
 *  - tecnico: el técnico a editar, o null para uno nuevo
 *  - onGuardar: recibe el nombre; si algo no es válido lanza un Error
 *  - onCancelar: cierra sin guardar
 */
function FormularioTecnico({ tecnico = null, onGuardar, onCancelar }) {
  const { tecnicos } = usePrestamos()
  const editando = tecnico !== null
  const [nombre, setNombre] = useState(editando ? tecnico.nombreCompleto : '')
  const [error, setError] = useState('')

  // Evento onSubmit: se valida antes de llamar al contexto
  const manejarEnvio = (evento) => {
    evento.preventDefault()
    const errorNombre = validarTecnico(nombre, tecnicos, editando ? tecnico.id : null)
    if (errorNombre) {
      setError(errorNombre)
      return
    }
    try {
      onGuardar(nombre)
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <form className="form-gestion" onSubmit={manejarEnvio} noValidate>
      <CampoFormulario
        etiqueta="Nombre completo del técnico *"
        name="nombreTecnico"
        value={nombre}
        onChange={(evento) => {
          setNombre(evento.target.value)
          if (error) setError('')
        }}
        error={error}
        maxLength={LIMITES_TECNICO.max}
        placeholder="Ej.: María Fernanda Gómez Ruiz"
      />

      {editando && (
        <p className="form-gestion-nota">
          Los préstamos y devoluciones ya registrados conservan el nombre que tenía el técnico en ese momento.
        </p>
      )}

      <div className="form-gestion-botones">
        <button type="button" className="boton boton-secundario" onClick={onCancelar}>
          Cancelar
        </button>
        <button type="submit" className="boton boton-primario">
          {editando ? 'Guardar cambios' : 'Agregar técnico'}
        </button>
      </div>
    </form>
  )
}

export default FormularioTecnico
