import Icon from './Icon'

function BottomNav({ activeView, setActiveView }) {
  const selectedView = activeView === 'shopping-detail' ? 'shopping' : activeView
  const navItems = [
    { id: 'home', icon: 'home', label: 'Início' },
    { id: 'shopping', icon: 'lists', label: 'Listas' },
    { id: 'notes', icon: 'note', label: 'Notas' }
  ]

  return (
    <nav className="bottom-nav">
      {navItems.map(item => (
        <button
          key={item.id}
          className={`nav-item ${selectedView === item.id ? 'active' : ''}`}
          onClick={() => setActiveView(item.id)}
        >
          <Icon name={item.icon} className="nav-icon" />
          <span className="nav-label">{item.label}</span>
        </button>
      ))}
    </nav>
  )
}

export default BottomNav
