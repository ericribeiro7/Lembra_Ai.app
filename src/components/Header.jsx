import logoHorizontal from '../../lembra-ai-logo/3-svg/logo-horizontal.svg'

function Header() {
  return (
    <header className="header">
      <div className="header-logo">
        <img className="logo-image" src={logoHorizontal} alt="Lembra Aí" />
      </div>
    </header>
  )
}

export default Header
