import { useState } from 'react'
import Icon from './Icon'
import EditItemModal from './EditItemModal'

function ShoppingList({ list, items, onAdd, onEditItem, onUpdateQuantity, onToggle, onDelete, onClearCompleted, onScan, onBack }) {
  const [newItem, setNewItem] = useState('')
  const [editingItem, setEditingItem] = useState(null)
  const [showListMenu, setShowListMenu] = useState(false)

  const handleSubmit = (e) => {
    e.preventDefault()
    const trimmedItem = newItem.trim()
    const quantityMatch = trimmedItem.match(/^(\d+)\s+(.+)$/)
    const quantity = quantityMatch ? Number(quantityMatch[1]) : 1
    const name = quantityMatch ? quantityMatch[2].trim() : trimmedItem
    if (name && Number.isInteger(quantity) && quantity > 0) {
      onAdd(name, quantity)
      setNewItem('')
    }
  }

  const renderItem = (item) => {
    const quantity = Number.isInteger(Number(item.quantity)) && Number(item.quantity) > 0
      ? Number(item.quantity)
      : 1

    return (
      <li key={item.id} className={`shopping-item ${item.checked ? 'checked' : ''}`} onClick={() => onToggle(item.id)}>
        <span className="item-checkbox-wrapper" aria-hidden="true">
          {item.checked && <Icon name="check" className="check-icon" />}
        </span>
        <div className="item-info">
          <span className="item-name">{item.name}</span>
          {item.checked && <span className="item-unit-quantity">{quantity} un.</span>}
        </div>
        {!item.checked && (
          <div className="item-quantity-stepper" aria-label={`Quantidade de ${item.name}`}>
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation()
                onUpdateQuantity(item.id, Math.max(1, quantity - 1))
              }}
              aria-label={`Diminuir quantidade de ${item.name}`}
            >
              −
            </button>
            <span aria-live="polite">{quantity}</span>
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation()
                onUpdateQuantity(item.id, quantity + 1)
              }}
              aria-label={`Aumentar quantidade de ${item.name}`}
            >
              +
            </button>
          </div>
        )}
        <button
          type="button"
          className="item-edit-btn"
          onClick={(event) => {
            event.stopPropagation()
            setEditingItem(item)
          }}
          aria-label={`Editar item ${item.name}`}
        >
          <Icon name="edit" />
        </button>
        <button
          type="button"
          className="item-delete-btn"
          onClick={(event) => {
            event.stopPropagation()
            onDelete(item.id)
          }}
          aria-label={`Excluir ${item.name}`}
        >
          <Icon name="trash" />
        </button>
      </li>
    )
  }

  const checkedItems = items.filter(item => item.checked)
  const uncheckedItems = items.filter(item => !item.checked)
  const completedCount = checkedItems.length
  const itemCount = items.length
  const monthLabel = (list?.month || (
    list?.created_at
      ? new Date(list.created_at).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
      : ''
  )).replace(/\s+de\s+/i, ' ')

  return (
    <div className="shopping-list">
      <header className="shopping-detail-header">
        <button className="round-icon-btn" onClick={onBack} aria-label="Voltar às listas">
          <Icon name="back" />
        </button>
        <h1>{list?.name || 'Lista de Compras'}</h1>
        <button
          type="button"
          className="round-icon-btn shopping-more-button"
          aria-label="Mais opções da lista"
          aria-expanded={showListMenu}
          onClick={() => setShowListMenu(open => !open)}
        >
          <Icon name="more" />
        </button>
        {showListMenu && (
          <div className="shopping-detail-menu">
            <button
              type="button"
              onClick={() => {
                onClearCompleted()
                setShowListMenu(false)
              }}
              disabled={checkedItems.length === 0}
            >
              Limpar comprados
            </button>
          </div>
        )}
      </header>

      <div className="detail-progress-card">
        <div className="detail-progress-summary">
          <span>{monthLabel}</span>
          <strong>{completedCount} de {itemCount} comprados</strong>
        </div>
        <div className="detail-progress-track" aria-label={`${completedCount} de ${itemCount} itens comprados`}>
          <span style={{ width: `${itemCount ? (completedCount / itemCount) * 100 : 0}%` }} />
        </div>
      </div>

      <div className="shopping-content">
        <form onSubmit={handleSubmit} className="add-item-form">
          <button
            type="button"
            className="add-item-camera"
            onClick={onScan}
            aria-label="Digitalizar lista escrita à mão"
          >
            <Icon name="camera" />
          </button>
          <input
            type="text"
            placeholder="Ex: 2 leite"
            value={newItem}
            onChange={(e) => setNewItem(e.target.value)}
            className="add-item-input"
          />
          <button type="submit" className="add-item-btn" aria-label="Adicionar item">
            <Icon name="add" />
          </button>
        </form>

        {items.length === 0 ? (
          <div className="empty-state">
            <span className="empty-icon"><Icon name="cart" /></span>
            <p>Lista vazia!</p>
            <p className="empty-subtitle">Adicione itens para sua lista de compras</p>
          </div>
        ) : (
          <>
            {uncheckedItems.length > 0 && (
              <div className="items-section">
                <div className="section-header">
                  <h3 className="section-title">PENDENTES ({uncheckedItems.length})</h3>
                </div>
                <ul className="items-list">
                  {uncheckedItems.map(renderItem)}
                </ul>
              </div>
            )}

            {checkedItems.length > 0 && (
              <div className="items-section">
                <div className="section-header">
                  <h3 className="section-title">COMPRADOS ({checkedItems.length})</h3>
                </div>
                <ul className="items-list">
                  {checkedItems.map(renderItem)}
                </ul>
              </div>
            )}
          </>
        )}
      </div>

      {editingItem && (
        <EditItemModal
          item={editingItem}
          onClose={() => setEditingItem(null)}
          onSave={(name, quantity) => {
            if (onEditItem(editingItem.id, name, quantity)) setEditingItem(null)
          }}
        />
      )}
    </div>
  )
}

export default ShoppingList
