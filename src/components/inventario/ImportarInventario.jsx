import { useState } from 'react'
import { usePrestamos } from '../../context/PrestamosContext'
import { leerArchivoInventario, validarFilasImportadas, descargarPlantilla } from '../../utils/importarInventario'
import { pluralizar } from '../../utils/texto'
import './ImportarInventario.css'

/**
 * Importar inventario desde Excel (.xlsx / .xls) o CSV.
 * Va dentro de un <Modal>. Pasos:
 *  1. El usuario elige el archivo (evento onChange del input).
 *  2. Se lee con SheetJS y se valida cada fila (async/await).
 *  3. Vista previa: cuántas filas son válidas y qué errores tienen las demás.
 *  4. Al confirmar, SOLO las filas válidas se AGREGAN al inventario.
 * Props:
 *  - onImportar: recibe el arreglo de equipos válidos (datos) y los guarda
 *  - onCancelar: cierra sin importar
 */
function ImportarInventario({ onImportar, onCancelar }) {
  const { equipos } = usePrestamos()

  const [nombreArchivo, setNombreArchivo] = useState('')
  const [leyendo, setLeyendo] = useState(false)
  const [error, setError] = useState('')
  // Resultado de la validación: { validas, invalidas } o null si aún no hay archivo
  const [resultado, setResultado] = useState(null)

  // Evento onChange del <input type="file">
  const manejarArchivo = async (evento) => {
    const archivo = evento.target.files[0]
    // Se limpia el input para poder elegir otra vez el mismo archivo
    evento.target.value = ''
    if (!archivo) return

    setNombreArchivo(archivo.name)
    setResultado(null)
    setError('')
    setLeyendo(true)
    try {
      const filas = await leerArchivoInventario(archivo)
      setResultado(validarFilasImportadas(filas, equipos))
    } catch (err) {
      // Errores de formato (faltan columnas, archivo vacío…) o archivo dañado
      setError(err.message || 'No se pudo leer el archivo. Revisa que sea un Excel o CSV válido.')
    } finally {
      setLeyendo(false)
    }
  }

  const manejarPlantilla = async () => {
    try {
      await descargarPlantilla()
    } catch {
      setError('No se pudo generar la plantilla. Inténtalo de nuevo.')
    }
  }

  // Evento onClick de "Importar": se envían solo los datos de las filas válidas
  const manejarConfirmar = () => {
    try {
      onImportar(resultado.validas.map((fila) => fila.datos))
    } catch (err) {
      setError(err.message)
    }
  }

  const cantidadValidas = resultado?.validas.length ?? 0

  return (
    <div className="importar">
      <p className="importar-texto">
        Sube un archivo <strong>.xlsx</strong>, <strong>.xls</strong> o <strong>.csv</strong> con una fila por equipo.
        Los equipos se <strong>agregan</strong> al inventario actual (no lo reemplazan) y las filas con seriales
        repetidos se rechazan. Usa la plantilla para tener las columnas correctas.
      </p>

      <div className="importar-acciones">
        {/* El <label> se ve como botón y abre el selector de archivos */}
        <label className="boton boton-primario importar-elegir">
          {leyendo ? 'Leyendo archivo…' : 'Elegir archivo'}
          <input
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={manejarArchivo}
            disabled={leyendo}
            className="solo-lector"
          />
        </label>
        <button type="button" className="boton boton-secundario" onClick={manejarPlantilla}>
          Descargar plantilla
        </button>
      </div>

      {nombreArchivo && (
        <p className="importar-archivo">
          Archivo: <strong>{nombreArchivo}</strong>
        </p>
      )}

      {error && (
        <p className="importar-error" role="alert">
          {error}
        </p>
      )}

      {/* Vista previa: se muestra después de leer el archivo */}
      {resultado && (
        <div className="importar-previa" aria-live="polite">
          <ul className="importar-resumen">
            <li className="importar-resumen-ok">
              <strong>{resultado.validas.length}</strong>{' '}
              {resultado.validas.length === 1 ? 'fila válida' : 'filas válidas'}
            </li>
            <li className={resultado.invalidas.length > 0 ? 'importar-resumen-error' : ''}>
              <strong>{resultado.invalidas.length}</strong>{' '}
              {resultado.invalidas.length === 1 ? 'fila con errores' : 'filas con errores'} (no se importan)
            </li>
          </ul>

          {resultado.invalidas.length > 0 && (
            <div className="importar-errores">
              <h3>Filas con errores</h3>
              <ul>
                {resultado.invalidas.map((fila) => (
                  <li key={fila.numeroFila}>
                    <strong>
                      Fila {fila.numeroFila} · {fila.serial}
                    </strong>
                    <ul>
                      {fila.errores.map((mensaje) => (
                        <li key={mensaje}>{mensaje}</li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {cantidadValidas > 0 && (
            <>
              <h3 className="importar-subtitulo">Equipos que se van a agregar</h3>
              <div className="importar-tabla" tabIndex={0} role="region" aria-label="Vista previa de equipos válidos">
                <table>
                  <thead>
                    <tr>
                      <th scope="col">Fila</th>
                      <th scope="col">Serial</th>
                      <th scope="col">Nombre</th>
                      <th scope="col">Categoría</th>
                      <th scope="col">Marca</th>
                      <th scope="col">Estado</th>
                      <th scope="col">Ubicación</th>
                    </tr>
                  </thead>
                  <tbody>
                    {resultado.validas.map(({ numeroFila, datos }) => (
                      <tr key={numeroFila}>
                        <td>{numeroFila}</td>
                        <td>{datos.serial.toUpperCase()}</td>
                        <td>{datos.nombre}</td>
                        <td>{datos.categoria}</td>
                        <td>{datos.marca}</td>
                        <td>{datos.estado}</td>
                        <td>{datos.ubicacion}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      <div className="importar-botones">
        <button type="button" className="boton boton-secundario" onClick={onCancelar}>
          Cancelar
        </button>
        <button type="button" className="boton boton-primario" onClick={manejarConfirmar} disabled={cantidadValidas === 0}>
          {cantidadValidas > 0 ? `Importar ${pluralizar(cantidadValidas, 'equipo', 'equipos')}` : 'Importar'}
        </button>
      </div>
    </div>
  )
}

export default ImportarInventario
