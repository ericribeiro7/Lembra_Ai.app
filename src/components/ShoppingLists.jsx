import Icon from './Icon'

function ShoppingLists({ lists, onSelectList, onCreateList, onDeleteList, onBack }) {
  return (
    <div className="shopping-lists-page">
      <header className="shopping-page-header">
        <button className="round-icon-btn" onClick={onBack} aria-label="Voltar ao início">
          <Icon name="back" />
        </button>
        <Icon name="more" className="header-more-icon" />
      </header>

      <div className="lists-content">
        <h1 className="shopping-page-title">Listas de Compras</h1>
        {lists.length === 0 ? (
          <div className="lists-empty-card">
            <span className="lists-empty-icon"><Icon name="lists" /></span>
            <h2>Nenhuma lista ainda!</h2>
            <p>Crie sua primeira lista de compras</p>
            <button className="create-list-cta" onClick={onCreateList}>
              <><Icon name="add" /> Nova lista</>
            </button>
          </div>
        ) : (
          <div className="lists-grid">
            {lists.map((list, index) => {
              const total = Number(list.total_items) || 0
              const pending = Number(list.pending_items) || 0
              const completed = Math.max(total - pending, 0)
              const progress = total ? (completed / total) * 100 : 0
              const month = list.month?.replace(/\s+\d{4}$/, '')
              const status = total > 0 && pending === 0 ? 'Concluída' : `${pending} pendentes`

              return (
                <article
                  key={list.id}
                  className={`list-card ${index === 0 ? 'list-card-active' : ''}`}
                >
                  <button
                    type="button"
                    className="list-card-open"
                    onClick={() => onSelectList(list)}
                  >
                    <div className="list-card-main">
                      <span className="list-icon"><Icon name="cart" /></span>
                      <div className="list-card-copy">
                        <h2 className="list-name">{list.name}</h2>
                        <p className="list-summary">{month ? `${month} · ${status}` : status}</p>
                      </div>
                      <Icon name="forward" className="list-forward-icon" />
                    </div>
                    <div className="list-progress-row">
                      <div className="list-progress-track" aria-label={`${completed} de ${total} itens comprados`}>
                        <span style={{ width: `${progress}%` }} />
                      </div>
                      <span className="list-progress-count">{completed}/{total}</span>
                    </div>
                  </button>
                  <button
                    type="button"
                    className="list-delete-btn"
                    onClick={() => onDeleteList(list.id)}
                    aria-label={`Excluir ${list.name}`}
                  >
                    <Icon name="close" />
                  </button>
                </article>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

export default ShoppingLists
