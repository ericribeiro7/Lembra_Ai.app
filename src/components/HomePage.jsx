import Icon from './Icon'

function HomePage({ pendingItems, recentNotes, onOpenShopping, onOpenNotes }) {
  return (
    <div className="home-page">
      <div className="greeting">
        <p className="greeting-hello">Olá!</p>
        <h1>O que vamos organizar hoje?</h1>
        <p className="greeting-subtitle">Simplifique sua rotina com um clique.</p>
      </div>

      <div className="home-cards">
        <div className="home-card shopping-card">
          <div className="shopping-card-top">
            <span className="card-icon"><Icon name="cart" /></span>
            <div className="pending-count">
              <strong>{pendingItems}</strong>
              <span>itens pendentes</span>
            </div>
          </div>
          <div className="card-info">
            <h2>Lista de Compras</h2>
            <p>Gerencie seus itens essenciais sem esquecer de nada.</p>
          </div>
          <div className="card-footer">
            <button className="card-btn" onClick={onOpenShopping}>
              Abrir Lista
            </button>
          </div>
        </div>

        <button className="notes-home-card" onClick={onOpenNotes}>
          <span className="notes-home-icon"><Icon name="note" /></span>
          <span className="notes-home-copy">
            <strong>Notas</strong>
            <span>Anote o que não pode esquecer.</span>
          </span>
          <span className="notes-home-count">{recentNotes}</span>
        </button>
      </div>
    </div>
  )
}

export default HomePage
