import { useState } from 'react'
import Icon from './Icon'

function EditItemModal({ item, onSave, onClose }) {
  const [name, setName] = useState(item.name)
  const [quantity, setQuantity] = useState(String(
    Number.isInteger(Number(item.quantity)) && Number(item.quantity) > 0
      ? Number(item.quantity)
      : 1
  ))

  const handleSubmit = (event) => {
    event.preventDefault()
    const parsedQuantity = Number(quantity)
    if (name.trim() && Number.isInteger(parsedQuantity) && parsedQuantity > 0) {
      onSave(name.trim(), parsedQuantity)
    }
  }

  const parsedQuantity = Number(quantity)
  const initialQuantity = Number.isInteger(Number(item.quantity)) && Number(item.quantity) > 0
    ? Number(item.quantity)
    : 1

  return (
    <div className="modal-overlay" onClick={onClose}>
      <section
        className="modal edit-item-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-item-title"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="modal-header">
          <h2 id="edit-item-title">Editar item</h2>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Fechar">
            <Icon name="close" />
          </button>
        </header>
        <form className="modal-form" onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="edit-item-name">Nome do item</label>
            <input
              id="edit-item-name"
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              autoFocus
              required
            />
          </div>
          <div className="form-group">
            <label htmlFor="edit-item-quantity">Quantidade</label>
            <input
              id="edit-item-quantity"
              type="number"
              min="1"
              step="1"
              value={quantity}
              onChange={(event) => setQuantity(event.target.value)}
              required
            />
          </div>
          <div className="modal-actions">
            <button type="button" className="btn-cancel" onClick={onClose}>Cancelar</button>
            <button
              type="submit"
              className="btn-save"
              disabled={
                !name.trim() ||
                !Number.isInteger(parsedQuantity) ||
                parsedQuantity < 1 ||
                (name.trim() === item.name && parsedQuantity === initialQuantity)
              }
            >
              Salvar
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}

export default EditItemModal
