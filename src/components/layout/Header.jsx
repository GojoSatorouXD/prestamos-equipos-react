import { Link } from 'react-router-dom'
import Navbar from './Navbar'
import BotonTema from './BotonTema'
import SelectorTecnico from '../tecnicos/SelectorTecnico'
import { usePrestamos } from '../../context/PrestamosContext'
import { enlaces } from '../../data/navegacion'
import './Header.css'

/**
 * Encabezado fijo en la parte superior de todas las vistas.
 * Muestra el nombre del sitio, el Navbar y el botón de tema.
 * Debajo, una franja con el selector "Técnico en turno": si no hay
 * técnico elegido se pinta de amarillo con un aviso.
 */
function Header() {
  const { tecnicoEnTurno } = usePrestamos()

  return (
    <header className="header">
      <div className="contenedor header-contenido">
        <Link to="/" className="header-logo">
          <span aria-hidden="true">💻</span>
          <span>
            Presta<strong>Tech</strong>
          </span>
        </Link>
        <div className="header-acciones">
          <Navbar enlaces={enlaces} />
          <BotonTema />
        </div>
      </div>
      <div className={tecnicoEnTurno ? 'header-turno' : 'header-turno sin-tecnico'}>
        <div className="contenedor header-turno-contenido">
          {!tecnicoEnTurno && (
            <p className="header-turno-aviso">⚠ Sin técnico en turno: no se pueden registrar préstamos ni devoluciones.</p>
          )}
          <SelectorTecnico compacto />
        </div>
      </div>
    </header>
  )
}

export default Header
