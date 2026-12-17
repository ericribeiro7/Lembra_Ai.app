import { useState } from 'react'
import Icon from './Icon'

const noteColors = [
  { name: 'Branco', value: '#ffffff' },
  { name: 'Verde', value: '#b8f2d1' },
  { name: 'Amarelo', value: '#ffe58a' },
  { name: 'Azul', value: '#b7d5f8' },
  { name: 'Rosa', value: '#f4c5df' }
]

function AddNoteModal({ note, onAdd, onSave, onClose }) {
  const [title, setTitle] = useState(note?.title || '')
  const [content, setContent] = useState(note?.content || '')
  const [color, setColor] = useState(note?.color || noteColors[0].value)
  const [pinned, setPinned] = useState(note?.pinned || false)

  const handleSubmit = (event) => {
    event.preventDefault()
    if (title.trim() && content.trim()) {
      const values = { title: title.trim(), content: content.trim(), color, pinned }
      if (note) onSave(note.id, values)
      else onAdd(values)
    }
  }

  return (
    <div className="new-note-page">
      <header className="new-note-header">
        <button className="round-icon-btn" onClick={onClose} aria-label="Voltar às notas">
          <Icon name="back" />
        </button>
        <button
          className={`round-icon-btn pin-note-btn ${pinned ? 'is-pinned' : ''}`}
          onClick={() => setPinned(!pinned)}
          aria-label={pinned ? 'Desafixar nota' : 'Fixar nota'}
          aria-pressed={pinned}
        >
          <Icon name="pin" />
        </button>
      </header>

      <main className="new-note-content">
        <h1>{note ? 'Editar nota' : 'Nova nota'}</h1>
        <form id="new-note-form" className="note-editor-card" onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="title">Título</label>
            <input
              type="text"
              id="title"
              placeholder="Ex: Ligar pro dentista"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              required
              autoFocus
            />
          </div>

          <div className="form-group">
            <label htmlFor="content">Anotação</label>
            <textarea
              id="content"
              placeholder="Escreva aqui o que não pode esquecer..."
              value={content}
              onChange={(event) => setContent(event.target.value)}
              required
            />
          </div>

          <fieldset className="note-color-picker">
            <legend>Cor</legend>
            <div className="note-color-options">
              {noteColors.map(noteColor => (
                <button
                  key={noteColor.value}
                  type="button"
                  className={`note-color-option ${color === noteColor.value ? 'selected' : ''}`}
                  style={{ backgroundColor: noteColor.value }}
                  onClick={() => setColor(noteColor.value)}
                  aria-label={noteColor.name}
                  aria-pressed={color === noteColor.value}
                />
              ))}
            </div>
          </fieldset>
        </form>
      </main>

      <footer className="new-note-actions">
        <button type="button" className="btn-cancel" onClick={onClose}>
          Cancelar
        </button>
        <button
          type="submit"
          className="btn-save"
          form="new-note-form"
          disabled={!title.trim() || !content.trim()}
        >
          {note ? 'Salvar alterações' : 'Salvar nota'}
        </button>
      </footer>
    </div>
  )
}

export default AddNoteModal
