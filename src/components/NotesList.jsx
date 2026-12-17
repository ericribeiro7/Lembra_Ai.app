import { useState } from 'react'
import Icon from './Icon'

function NotesList({ notes, onDelete, onEdit, onBack, searchTerm, setSearchTerm }) {
  const [notePendingDelete, setNotePendingDelete] = useState(null)

  const formatDate = (dateString) => {
    const date = new Date(dateString)
    return date.toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    })
  }

  const colors = ['#dcfce7', '#fef3c7', '#dbeafe', '#fce7f3', '#e0e7ff', '#fed7d7']

  return (
    <div className="notes-list-page">
      <header className="page-header">
        <button className="back-btn" onClick={onBack} aria-label="Voltar ao início">
          <Icon name="back" />
        </button>
        <h1 className="page-title">Bloco de Notas</h1>
        <Icon name="more" className="header-more-icon" />
      </header>

      <div className="notes-content">
        <div className="search-container">
          <input
            type="text"
            placeholder="Buscar notas..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="search-input"
          />
        </div>

        {notes.length === 0 ? (
          <div className="empty-state">
            <span className="empty-icon"><Icon name="note" /></span>
            <p>Nenhuma nota ainda!</p>
            <p className="empty-subtitle">Toque no + para criar sua primeira nota</p>
          </div>
        ) : (
          <div className="notes-grid">
            {notes.map((note, index) => (
              <article
                key={note.id} 
                className="note-card"
                style={{ backgroundColor: note.color || colors[index % colors.length] }}
              >
                <button
                  type="button"
                  className="note-card-open"
                  onClick={() => onEdit(note)}
                  aria-label={`Editar nota: ${note.title}`}
                >
                  <div className="note-header">
                    <h3 className="note-title">{note.title}</h3>
                    {note.pinned && <Icon name="pin" className="note-pin-icon" />}
                  </div>
                  <p className="note-content">{note.content}</p>
                  <span className="note-date">{formatDate(note.created_at)}</span>
                </button>
                <button
                  type="button"
                  className="delete-btn"
                  onClick={() => setNotePendingDelete(note)}
                  aria-label={`Excluir nota: ${note.title}`}
                >
                  <Icon name="close" />
                </button>
              </article>
            ))}
          </div>
        )}
      </div>

      {notePendingDelete && (
        <div className="modal-overlay" onClick={() => setNotePendingDelete(null)}>
          <section
            className="confirm-delete-dialog"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-delete-title"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 id="confirm-delete-title">Excluir nota?</h2>
            <p>Deseja realmente excluir “{notePendingDelete.title}”?</p>
            <div className="modal-actions">
              <button type="button" className="btn-cancel" onClick={() => setNotePendingDelete(null)}>
                Cancelar
              </button>
              <button
                type="button"
                className="btn-delete-confirm"
                onClick={() => {
                  if (onDelete(notePendingDelete.id)) setNotePendingDelete(null)
                }}
              >
                Excluir
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}

export default NotesList
