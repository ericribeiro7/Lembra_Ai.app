import { useEffect, useState } from 'react'
import Header from './components/Header'
import BottomNav from './components/BottomNav'
import HomePage from './components/HomePage'
import NotesList from './components/NotesList'
import ShoppingLists from './components/ShoppingLists'
import ShoppingList from './components/ShoppingList'
import AddNoteModal from './components/AddNoteModal'
import AddListModal from './components/AddListModal'
import Icon from './components/Icon'
import ScanListFlow from './components/ScanListFlow'
import './App.css'

const NOTES_KEY = 'lembra-ai:notes'
const LISTS_KEY = 'lembra-ai:shopping-lists'
const ITEMS_KEY = 'lembra-ai:shopping-items:'

function readCollection(key) {
  const storedValue = localStorage.getItem(key)
  if (!storedValue) return []

  const value = JSON.parse(storedValue)
  if (!Array.isArray(value)) {
    throw new Error(`Os dados salvos em "${key}" estão inválidos.`)
  }
  return value
}

function saveCollection(key, value) {
  localStorage.setItem(key, JSON.stringify(value))
}

function createId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
}

function App() {
  const [activeView, setActiveView] = useState('home')
  const [notes, setNotes] = useState([])
  const [shoppingLists, setShoppingLists] = useState([])
  const [selectedList, setSelectedList] = useState(null)
  const [shoppingItems, setShoppingItems] = useState([])
  const [showAddListModal, setShowAddListModal] = useState(false)
  const [editingNote, setEditingNote] = useState(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [actionError, setActionError] = useState('')

  useEffect(() => {
    try {
      setNotes(readCollection(NOTES_KEY))
      setShoppingLists(readCollection(LISTS_KEY))
    } catch (error) {
      console.error('Erro ao carregar dados salvos:', error)
      setActionError('Não foi possível carregar os dados salvos neste dispositivo.')
    }
  }, [])

  useEffect(() => {
    if (!selectedList) return

    try {
      setShoppingItems(readCollection(`${ITEMS_KEY}${selectedList.id}`))
    } catch (error) {
      console.error('Erro ao carregar itens da lista:', error)
      setActionError('Não foi possível carregar os itens desta lista.')
    }
  }, [selectedList])

  const performAction = (errorMessage, action) => {
    try {
      action()
      setActionError('')
      return true
    } catch (error) {
      console.error(errorMessage, error)
      setActionError(errorMessage)
      return false
    }
  }

  const addNote = (note) => performAction(
    'Não foi possível salvar a nota. Tente novamente.',
    () => {
      const newNote = { ...note, id: createId(), created_at: new Date().toISOString() }
      const updatedNotes = [newNote, ...notes]
      saveCollection(NOTES_KEY, updatedNotes)
      setNotes(updatedNotes)
      setSearchTerm('')
      setActiveView('notes')
    }
  )

  const deleteNote = (id) => performAction(
    'Não foi possível excluir a nota. Tente novamente.',
    () => {
      const updatedNotes = notes.filter(note => note.id !== id)
      saveCollection(NOTES_KEY, updatedNotes)
      setNotes(updatedNotes)
    }
  )

  const updateNote = (id, noteChanges) => performAction(
    'Não foi possível atualizar a nota. Tente novamente.',
    () => {
      const updatedNotes = notes.map(note => (
        note.id === id ? { ...note, ...noteChanges } : note
      ))
      saveCollection(NOTES_KEY, updatedNotes)
      setNotes(updatedNotes)
      setEditingNote(null)
      setSearchTerm('')
      setActiveView('notes')
    }
  )

  const createShoppingList = (listData) => performAction(
    'Não foi possível criar a lista. Tente novamente.',
    () => {
      const newList = {
        ...listData,
        id: createId(),
        created_at: new Date().toISOString(),
        total_items: 0,
        pending_items: 0
      }
      const updatedLists = [newList, ...shoppingLists]
      saveCollection(LISTS_KEY, updatedLists)
      setShoppingLists(updatedLists)
      setShowAddListModal(false)
    }
  )

  const deleteShoppingList = (id) => performAction(
    'Não foi possível excluir a lista. Tente novamente.',
    () => {
      const updatedLists = shoppingLists.filter(list => list.id !== id)
      saveCollection(LISTS_KEY, updatedLists)
      localStorage.removeItem(`${ITEMS_KEY}${id}`)
      setShoppingLists(updatedLists)
      if (selectedList?.id === id) {
        setSelectedList(null)
        setShoppingItems([])
        setActiveView('shopping')
      }
    }
  )

  const addShoppingItem = (itemName, quantity) => {
    if (!selectedList) return
    performAction('Não foi possível adicionar o item. Tente novamente.', () => {
      const newItem = { id: createId(), name: itemName, quantity, checked: false }
      const updatedItems = [...shoppingItems, newItem]
      const updatedLists = shoppingLists.map(list => (
        list.id === selectedList.id
          ? { ...list, total_items: list.total_items + 1, pending_items: list.pending_items + 1 }
          : list
      ))
      saveCollection(`${ITEMS_KEY}${selectedList.id}`, updatedItems)
      saveCollection(LISTS_KEY, updatedLists)
      setShoppingItems(updatedItems)
      setShoppingLists(updatedLists)
    })
  }

  const updateShoppingItem = (id, name, quantity) => performAction(
    'Não foi possível atualizar o item. Tente novamente.',
    () => {
      const updatedItems = shoppingItems.map(item => (
        item.id === id ? { ...item, name: name.trim(), quantity } : item
      ))
      saveCollection(`${ITEMS_KEY}${selectedList.id}`, updatedItems)
      setShoppingItems(updatedItems)
    }
  )

  const updateShoppingItemQuantity = (id, quantity) => performAction(
    'Não foi possível atualizar a quantidade. Tente novamente.',
    () => {
      const updatedItems = shoppingItems.map(item => (
        item.id === id ? { ...item, quantity } : item
      ))
      saveCollection(`${ITEMS_KEY}${selectedList.id}`, updatedItems)
      setShoppingItems(updatedItems)
    }
  )

  const addScannedItems = (names) => {
    if (!selectedList || names.length === 0) return false
    return performAction('Não foi possível adicionar os itens. Tente novamente.', () => {
      const newItems = names.map(name => ({
        id: createId(),
        name: name.trim(),
        quantity: 1,
        checked: false
      }))
      const updatedItems = [...shoppingItems, ...newItems]
      const updatedLists = shoppingLists.map(list => (
        list.id === selectedList.id
          ? {
              ...list,
              total_items: (Number(list.total_items) || 0) + newItems.length,
              pending_items: (Number(list.pending_items) || 0) + newItems.length
            }
          : list
      ))
      saveCollection(`${ITEMS_KEY}${selectedList.id}`, updatedItems)
      saveCollection(LISTS_KEY, updatedLists)
      setShoppingItems(updatedItems)
      setShoppingLists(updatedLists)
      setActiveView('shopping-detail')
    })
  }

  const toggleShoppingItem = (id) => {
    const item = shoppingItems.find(currentItem => currentItem.id === id)
    if (!item || !selectedList) return

    performAction('Não foi possível atualizar o item. Tente novamente.', () => {
      const updatedItems = shoppingItems.map(currentItem => (
        currentItem.id === id ? { ...currentItem, checked: !currentItem.checked } : currentItem
      ))
      const pendingDelta = item.checked ? 1 : -1
      const updatedLists = shoppingLists.map(list => (
        list.id === selectedList.id
          ? { ...list, pending_items: list.pending_items + pendingDelta }
          : list
      ))
      saveCollection(`${ITEMS_KEY}${selectedList.id}`, updatedItems)
      saveCollection(LISTS_KEY, updatedLists)
      setShoppingItems(updatedItems)
      setShoppingLists(updatedLists)
    })
  }

  const deleteShoppingItem = (id) => {
    const item = shoppingItems.find(currentItem => currentItem.id === id)
    if (!item || !selectedList) return

    performAction('Não foi possível excluir o item. Tente novamente.', () => {
      const updatedItems = shoppingItems.filter(currentItem => currentItem.id !== id)
      const updatedLists = shoppingLists.map(list => (
        list.id === selectedList.id
          ? {
              ...list,
              total_items: list.total_items - 1,
              pending_items: item.checked ? list.pending_items : list.pending_items - 1
            }
          : list
      ))
      saveCollection(`${ITEMS_KEY}${selectedList.id}`, updatedItems)
      saveCollection(LISTS_KEY, updatedLists)
      setShoppingItems(updatedItems)
      setShoppingLists(updatedLists)
    })
  }

  const clearCompleted = () => {
    if (!selectedList) return
    performAction('Não foi possível limpar os itens concluídos. Tente novamente.', () => {
      const completedCount = shoppingItems.filter(item => item.checked).length
      const updatedItems = shoppingItems.filter(item => !item.checked)
      const updatedLists = shoppingLists.map(list => (
        list.id === selectedList.id
          ? { ...list, total_items: list.total_items - completedCount }
          : list
      ))
      saveCollection(`${ITEMS_KEY}${selectedList.id}`, updatedItems)
      saveCollection(LISTS_KEY, updatedLists)
      setShoppingItems(updatedItems)
      setShoppingLists(updatedLists)
    })
  }

  const openList = (list) => {
    setSelectedList(list)
    setActiveView('shopping-detail')
  }

  const closeList = () => {
    setSelectedList(null)
    setShoppingItems([])
    setActiveView('shopping')
  }

  const filteredNotes = notes.filter(note => (
    note.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    note.content.toLowerCase().includes(searchTerm.toLowerCase())
  ))
  const totalPendingItems = shoppingLists.reduce((sum, list) => sum + list.pending_items, 0)

  const renderContent = () => {
    switch (activeView) {
      case 'home':
        return (
          <HomePage
            pendingItems={totalPendingItems}
            onOpenShopping={() => setActiveView('shopping')}
            onOpenNotes={() => setActiveView('notes')}
          />
        )
      case 'shopping':
        return (
          <ShoppingLists
            lists={shoppingLists}
            onSelectList={openList}
            onCreateList={() => setShowAddListModal(true)}
            onDeleteList={deleteShoppingList}
            onBack={() => setActiveView('home')}
          />
        )
      case 'shopping-detail':
        return (
          <ShoppingList
            list={selectedList}
            items={shoppingItems}
            onAdd={addShoppingItem}
            onEditItem={updateShoppingItem}
            onUpdateQuantity={updateShoppingItemQuantity}
            onToggle={toggleShoppingItem}
            onDelete={deleteShoppingItem}
            onClearCompleted={clearCompleted}
            onScan={() => setActiveView('scan-list')}
            onBack={closeList}
          />
        )
      case 'notes':
        return (
          <NotesList
            notes={filteredNotes}
            onDelete={deleteNote}
            onEdit={(note) => {
              setEditingNote(note)
              setActiveView('note-edit')
            }}
            onBack={() => setActiveView('home')}
            searchTerm={searchTerm}
            setSearchTerm={setSearchTerm}
          />
        )
      case 'note-create':
        return (
          <AddNoteModal
            onAdd={addNote}
            onClose={() => setActiveView('notes')}
          />
        )
      case 'note-edit':
        return editingNote ? (
          <AddNoteModal
            note={editingNote}
            onSave={updateNote}
            onClose={() => {
              setEditingNote(null)
              setActiveView('notes')
            }}
          />
        ) : null
      case 'scan-list':
        return selectedList ? (
          <ScanListFlow
            list={selectedList}
            existingItems={shoppingItems}
            onAddItems={addScannedItems}
            onCancel={() => setActiveView('shopping-detail')}
          />
        ) : null
      default:
        return null
    }
  }

  return (
    <div className={`app ${['note-create', 'note-edit', 'scan-list'].includes(activeView) ? 'app-fullscreen' : ''} ${activeView === 'shopping-detail' ? 'app-shopping-detail' : ''}`}>
      {activeView === 'home' && <Header />}

      <main className="content">
        {renderContent()}
      </main>

      {actionError && <p className="app-error" role="alert">{actionError}</p>}

      {(activeView === 'notes' || (activeView === 'shopping' && shoppingLists.length > 0)) && (
        <button
          className={`fab ${activeView === 'shopping' ? 'shopping-fab' : ''}`}
          onClick={() => {
            if (activeView === 'notes') setActiveView('note-create')
            else setShowAddListModal(true)
          }}
          aria-label={activeView === 'notes' ? 'Criar nota' : 'Criar lista'}
        >
          <Icon name="add" className="fab-icon" />
        </button>
      )}

      {!['note-create', 'note-edit', 'scan-list'].includes(activeView) && (
        <BottomNav activeView={activeView} setActiveView={setActiveView} />
      )}

      {showAddListModal && (
        <AddListModal
          onAdd={createShoppingList}
          onClose={() => setShowAddListModal(false)}
        />
      )}
    </div>
  )
}

export default App
