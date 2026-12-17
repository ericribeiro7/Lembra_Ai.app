import addIcon from '../../icons/adicionar.svg'
import cartIcon from '../../icons/carrinho.svg'
import cameraIcon from '../../icons/camera.svg'
import checkIcon from '../../icons/check-logo.svg'
import closeIcon from '../../icons/fechar.svg'
import editIcon from '../../icons/editar.svg'
import forwardIcon from '../../icons/avancar.svg'
import galleryIcon from '../../icons/galeria.svg'
import homeIcon from '../../icons/inicio.svg'
import listIcon from '../../icons/listas.svg'
import moreIcon from '../../icons/mais-opcoes.svg'
import noteIcon from '../../icons/notas.svg'
import pinIcon from '../../icons/fixar.svg'
import backIcon from '../../icons/voltar.svg'
import trashIcon from '../../icons/excluir.svg'

const icons = {
  add: addIcon,
  back: backIcon,
  cart: cartIcon,
  camera: cameraIcon,
  check: checkIcon,
  close: closeIcon,
  edit: editIcon,
  forward: forwardIcon,
  gallery: galleryIcon,
  home: homeIcon,
  lists: listIcon,
  more: moreIcon,
  note: noteIcon,
  pin: pinIcon,
  trash: trashIcon
}

function Icon({ name, className = '' }) {
  return (
    <span
      className={`app-icon ${className}`.trim()}
      style={{ maskImage: `url("${icons[name]}")`, WebkitMaskImage: `url("${icons[name]}")` }}
      aria-hidden="true"
    />
  )
}

export default Icon
