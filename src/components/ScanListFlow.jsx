import { useEffect, useRef, useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { Camera, CameraDirection, MediaType, MediaTypeSelection } from '@capacitor/camera'
import { Filesystem } from '@capacitor/filesystem'
import Icon from './Icon'

const MAX_IMAGE_SIZE = 1600

function isCancelled(error) {
  const code = String(error?.code || '')
  const message = error?.message || ''
  return error?.name === 'AbortError' ||
    code.endsWith('0006') ||
    code.endsWith('0020') ||
    /cancel(?:led|ed)?/i.test(message)
}

function captureErrorMessage(error, source) {
  const code = String(error?.code || '')
  if (/permission|denied/i.test(error?.message || '')) {
    return 'A permissão foi negada. Você ainda pode escolher uma foto da galeria.'
  }
  if (code.endsWith('0003')) {
    return 'A câmera não tem permissão. Você ainda pode escolher uma foto da galeria.'
  }
  if (code.endsWith('0005') || code.endsWith('0018')) {
    return 'Não foi possível acessar a galeria. Verifique a permissão ou tente tirar uma foto.'
  }
  return source === 'camera'
    ? 'Não foi possível abrir a câmera. Tente escolher uma foto da galeria.'
    : 'Não foi possível abrir a galeria. Tente tirar uma foto.'
}

function base64ToBlob(value) {
  const [header, encoded] = value.includes(',')
    ? value.split(',', 2)
    : ['data:image/jpeg;base64', value]
  const mimeType = header.match(/data:([^;]+)/)?.[1] || 'image/jpeg'
  const binary = atob(encoded)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index)
  }
  return new Blob([bytes], { type: mimeType })
}

async function mediaToBlob(media) {
  if (media.webPath) {
    const response = await fetch(media.webPath)
    if (!response.ok) throw new Error('A foto selecionada não pôde ser carregada.')
    return response.blob()
  }
  if (media.uri) {
    const response = await fetch(Capacitor.convertFileSrc(media.uri))
    if (!response.ok) throw new Error('A foto selecionada não pôde ser carregada.')
    return response.blob()
  }
  if (media.thumbnail) return base64ToBlob(media.thumbnail)
  throw new Error('A câmera não retornou uma imagem válida.')
}

async function removeTemporaryPhoto(uri) {
  if (!uri || !Capacitor.isNativePlatform()) return
  const normalizedPath = decodeURIComponent(uri).toLowerCase()
  if (!normalizedPath.includes('/cache/') && !normalizedPath.includes('/tmp/')) return
  await Filesystem.deleteFile({ path: uri })
}

async function compressImage(blob) {
  const bitmap = await createImageBitmap(blob)
  const scale = Math.min(1, MAX_IMAGE_SIZE / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))
  const context = canvas.getContext('2d')
  if (!context) {
    bitmap.close()
    throw new Error('Não foi possível preparar a imagem.')
  }
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      compressed => {
        if (compressed) resolve(compressed)
        else reject(new Error('Não foi possível comprimir a imagem.'))
      },
      'image/jpeg',
      0.84
    )
  })
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(',', 2)[1])
    reader.onerror = () => reject(new Error('Não foi possível preparar a imagem.'))
    reader.readAsDataURL(blob)
  })
}

async function transcribeHandwrittenList(blob) {
  const imageBase64 = await blobToBase64(blob)
  const configuredEndpoint = import.meta.env.VITE_TRANSCRIPTION_API_URL
  if (Capacitor.isNativePlatform() && !configuredEndpoint) {
    throw new Error('Configure o endereço do servidor antes de gerar o aplicativo.')
  }
  const endpoint = configuredEndpoint || '/api/transcribe'
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      imageBase64,
      mimeType: blob.type || 'image/jpeg'
    })
  })
  if (!response.ok) {
    throw new Error('O serviço de transcrição não está disponível.')
  }
  const data = await response.json()
  return Array.isArray(data.items) ? data.items : []
}

async function prepareImageForOcr(blob) {
  const bitmap = await createImageBitmap(blob)
  const scale = 2
  const canvas = document.createElement('canvas')
  canvas.width = bitmap.width * scale
  canvas.height = bitmap.height * scale
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) {
    bitmap.close()
    throw new Error('Não foi possível preparar a imagem para leitura.')
  }

  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()

  const image = context.getImageData(0, 0, canvas.width, canvas.height)
  const pixels = image.data
  const histogram = new Uint32Array(256)

  for (let y = 2; y < canvas.height - 2; y += 1) {
    let sum = 0
    let sumSquares = 0
    let brightPixels = 0
    const samples = canvas.width
    for (let x = 0; x < canvas.width; x += 1) {
      const index = ((y * canvas.width) + x) * 4
      const luminance = (
        pixels[index] * 0.299 +
        pixels[index + 1] * 0.587 +
        pixels[index + 2] * 0.114
      )
      sum += luminance
      sumSquares += luminance * luminance
      if (luminance > 175) brightPixels += 1
    }

    const mean = sum / samples
    const variance = (sumSquares / samples) - (mean * mean)
    if (mean > 175 && mean < 235 && variance < 180 && brightPixels / samples > 0.75) {
      for (let lineY = y - 1; lineY <= y + 1; lineY += 1) {
        for (let x = 0; x < canvas.width; x += 1) {
          const index = ((lineY * canvas.width) + x) * 4
          pixels[index] = 255
          pixels[index + 1] = 255
          pixels[index + 2] = 255
        }
      }
    }
  }

  for (let index = 0; index < pixels.length; index += 4) {
    const luminance = Math.round(
      (pixels[index] * 0.299) +
      (pixels[index + 1] * 0.587) +
      (pixels[index + 2] * 0.114)
    )
    histogram[luminance] += 1
  }

  let weightedSum = 0
  let totalPixels = 0
  for (let value = 0; value < 256; value += 1) {
    weightedSum += value * histogram[value]
    totalPixels += histogram[value]
  }

  let sumBefore = 0
  let pixelsBefore = 0
  let maximumVariance = -1
  let threshold = 128
  for (let value = 0; value < 256; value += 1) {
    pixelsBefore += histogram[value]
    if (pixelsBefore === 0) continue

    const pixelsAfter = totalPixels - pixelsBefore
    if (pixelsAfter === 0) break

    sumBefore += value * histogram[value]
    const meanBefore = sumBefore / pixelsBefore
    const meanAfter = (weightedSum - sumBefore) / pixelsAfter
    const variance = pixelsBefore * pixelsAfter * (meanBefore - meanAfter) ** 2
    if (variance > maximumVariance) {
      maximumVariance = variance
      threshold = value
    }
  }

  for (let index = 0; index < pixels.length; index += 4) {
    const luminance = (
      pixels[index] * 0.299 +
      pixels[index + 1] * 0.587 +
      pixels[index + 2] * 0.114
    )
    const contrasted = luminance < threshold
      ? Math.max(0, luminance - 18)
      : Math.min(255, luminance + 18)
    pixels[index] = contrasted
    pixels[index + 1] = contrasted
    pixels[index + 2] = contrasted
  }
  context.putImageData(image, 0, 0)

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      prepared => {
        if (prepared) resolve(prepared)
        else reject(new Error('Não foi possível preparar a imagem para leitura.'))
      },
      'image/png',
      1
    )
  })
}

function normalizeItemName(name) {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/^\s*\d+(?:[.,]\d+)?\s*(?:x|×)?\s*/i, '')
    .replace(/[^a-z0-9]/g, '')
}

function isListHeading(text, index) {
  return index === 0 && /^(lista(?:\s+de\s+compras)?|compras|mercado|supermercado)\s*:?\s*$/i.test(text)
}

function isProbablyCrossedOut(context, bbox) {
  if (!bbox) return false
  const xStart = Math.max(0, Math.floor(bbox.x0) + 2)
  const xEnd = Math.min(context.canvas.width, Math.ceil(bbox.x1) - 2)
  const yStart = Math.max(0, Math.floor(bbox.y0 + (bbox.y1 - bbox.y0) * 0.3))
  const yEnd = Math.min(context.canvas.height, Math.ceil(bbox.y0 + (bbox.y1 - bbox.y0) * 0.7))
  const lineWidth = xEnd - xStart
  if (lineWidth < 24 || yEnd <= yStart) return false

  for (let y = yStart; y <= yEnd; y += 1) {
    const pixels = context.getImageData(xStart, y, lineWidth, 1).data
    let longestDarkRun = 0
    let darkRun = 0
    for (let x = 0; x < lineWidth; x += 1) {
      const offset = x * 4
      const luminance = (pixels[offset] * 0.299) + (pixels[offset + 1] * 0.587) + (pixels[offset + 2] * 0.114)
      darkRun = luminance < 115 ? darkRun + 1 : 0
      longestDarkRun = Math.max(longestDarkRun, darkRun)
    }
    if (longestDarkRun / lineWidth >= 0.62) return true
  }
  return false
}

function makeReviewItems(lines, imageContext, existingItems) {
  const existingNames = new Set(existingItems.map(item => normalizeItemName(item.name)))
  const seenNames = new Set(existingNames)
  const reviewItems = []

  lines.forEach((line, index) => {
    const name = line.text
      .replace(/^\s*(?:[-*•☐□✓✔]+|\d+[.)])\s*/, '')
      .replace(/[|~_`^\\]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
    if (!name || name.length < 2 || isListHeading(name, index)) return

    const legibleCharacters = (name.match(/[a-zA-ZÀ-ÿ]/g) || []).length
    if (legibleCharacters / name.length < 0.6) return

    const normalizedName = normalizeItemName(name)
    if (!normalizedName) return

    const duplicate = seenNames.has(normalizedName)
    if (!duplicate) seenNames.add(normalizedName)
    const crossedOut = isProbablyCrossedOut(imageContext, line.bbox)
    reviewItems.push({
      id: `${Date.now().toString(36)}-${index}-${Math.random().toString(36).slice(2)}`,
      name,
      duplicate,
      crossedOut,
      checked: !duplicate && !crossedOut
    })
  })

  return reviewItems
}

function getOcrLines(data) {
  const blockLines = data.blocks?.flatMap(block => (
    (block.paragraphs || []).flatMap(paragraph => paragraph.lines || [])
  )) || []
  if (blockLines.length > 0) {
    return blockLines.map(line => ({
      text: line.text,
      bbox: line.bbox
    }))
  }
  if (data.lines?.length > 0) {
    return data.lines.map(line => ({
      text: line.text,
      bbox: line.bbox
    }))
  }
  return (data.text || '').split(/\r?\n/).map(text => ({ text, bbox: null }))
}

async function createImageContext(blob) {
  const bitmap = await createImageBitmap(blob)
  const canvas = document.createElement('canvas')
  canvas.width = bitmap.width
  canvas.height = bitmap.height
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) {
    bitmap.close()
    throw new Error('Não foi possível analisar a imagem.')
  }
  context.drawImage(bitmap, 0, 0)
  bitmap.close()
  return context
}

function ScanListFlow({ list, existingItems, onAddItems, onCancel }) {
  const [phase, setPhase] = useState('capture')
  const [captureError, setCaptureError] = useState('')
  const [cleanupWarning, setCleanupWarning] = useState('')
  const [readError, setReadError] = useState('')
  const [capturedImage, setCapturedImage] = useState(null)
  const [reviewItems, setReviewItems] = useState([])
  const [isSelecting, setIsSelecting] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [progress, setProgress] = useState(0)
  const [progressLabel, setProgressLabel] = useState('Preparando a leitura...')
  const workerRef = useRef(null)
  const runIdRef = useRef(0)
  const savingRef = useRef(false)

  useEffect(() => () => {
    runIdRef.current += 1
    const worker = workerRef.current
    workerRef.current = null
    if (worker) void worker.terminate()
  }, [])

  const cancelReading = () => {
    runIdRef.current += 1
    const worker = workerRef.current
    workerRef.current = null
    if (worker) void worker.terminate()
    setCapturedImage(null)
    setReadError('')
    setPhase('capture')
  }

  const readImage = async (image) => {
    const runId = ++runIdRef.current
    setPhase('processing')
    setReadError('')
    setProgress(0)
    setProgressLabel('Carregando o OCR em português...')

    let worker
    try {
      setProgressLabel('Transcrevendo a escrita à mão...')
      let aiDetectedItems = []

      try {
        const transcribedItems = await transcribeHandwrittenList(image)
        aiDetectedItems = makeReviewItems(
          transcribedItems.map(text => ({ text, bbox: null })),
          await createImageContext(image),
          existingItems
        )
      } catch (error) {
        console.warn('Transcrição por IA indisponível; usando OCR local.', error)
      }

      if (aiDetectedItems.length > 0) {
        setReviewItems(aiDetectedItems)
        setCapturedImage(null)
        setPhase('review')
        return
      }

      const { createWorker, PSM } = await import('tesseract.js')
      if (runId !== runIdRef.current) return

      worker = await createWorker('por', 1, {
        logger: (message) => {
          if (runId !== runIdRef.current) return
          setProgress(message.progress || 0)
          setProgressLabel(message.status === 'recognizing text'
            ? 'Lendo o texto da imagem...'
            : 'Preparando o OCR em português...')
        }
      })
      if (runId !== runIdRef.current) {
        await worker.terminate()
        return
      }
      workerRef.current = worker

      let preparedImage = image
      try {
        preparedImage = await prepareImageForOcr(image)
      } catch (error) {
        console.warn('Não foi possível pré-processar a imagem; usando a foto original.', error)
      }

      const [result, imageContext] = await Promise.all([
        worker.recognize(preparedImage, {
          tessedit_pageseg_mode: PSM.SINGLE_BLOCK,
          preserve_interword_spaces: '1',
          tessedit_do_invert: '0'
        }, { blocks: true, text: true }),
        createImageContext(image)
      ])
      if (runId !== runIdRef.current) return

      const detectedItems = makeReviewItems(getOcrLines(result.data), imageContext, existingItems)
      if (detectedItems.length === 0) {
        setReadError('Não encontrei itens legíveis. Tente outra foto com o papel inteiro e bem iluminado.')
        setPhase('failure')
        return
      }

      setReviewItems(detectedItems)
      setCapturedImage(null)
      setPhase('review')
    } catch (error) {
      console.error('Erro no OCR local:', error)
      if (runId === runIdRef.current) {
        setReadError('Não foi possível ler a imagem. Verifique a conexão para carregar o OCR e tente novamente.')
        setPhase('failure')
      }
    } finally {
      if (worker && workerRef.current === worker) {
        workerRef.current = null
        await worker.terminate()
      }
    }
  }

  const selectImage = async (source) => {
    if (isSelecting) return
    setIsSelecting(true)
    setCaptureError('')

    let temporaryPhotoUri = ''
    const cleanupPhoto = async (uri) => {
      if (!uri) return
      try {
        await removeTemporaryPhoto(uri)
      } catch (error) {
        console.error('Não foi possível remover o arquivo temporário da foto:', error)
        setCleanupWarning('Não foi possível remover a foto temporária do dispositivo.')
      }
    }

    try {
      let media
      if (source === 'camera') {
        media = await Camera.takePhoto({
          cameraDirection: CameraDirection.Rear,
          quality: 90,
          targetWidth: MAX_IMAGE_SIZE,
          targetHeight: MAX_IMAGE_SIZE,
          correctOrientation: true,
          saveToGallery: false,
          webUseInput: true
        })
      } else {
        const result = await Camera.chooseFromGallery({
          mediaType: MediaTypeSelection.Photo,
          allowMultipleSelection: false,
          quality: 90,
          targetWidth: MAX_IMAGE_SIZE,
          targetHeight: MAX_IMAGE_SIZE
        })
        media = result.results.find(item => item.type === MediaType.Photo)
        if (!media) return
      }

      if (media.type !== MediaType.Photo) throw new Error('Selecione uma foto para continuar.')
      temporaryPhotoUri = media.uri || ''
      const sourceImage = await mediaToBlob(media)
      const compressedImage = await compressImage(sourceImage)
      await cleanupPhoto(temporaryPhotoUri)
      temporaryPhotoUri = ''
      setCapturedImage(compressedImage)
      await readImage(compressedImage)
    } catch (error) {
      if (isCancelled(error)) return
      console.error('Erro ao capturar ou abrir a foto:', error)
      setCaptureError(captureErrorMessage(error, source))
    } finally {
      await cleanupPhoto(temporaryPhotoUri)
      setIsSelecting(false)
    }
  }

  const changeItemName = (id, name) => {
    setReviewItems(currentItems => {
      const renamedItems = currentItems.map(item => (
        item.id === id ? { ...item, name } : item
      ))
      const seenNames = new Set(existingItems.map(item => normalizeItemName(item.name)))

      return renamedItems.map((item, index) => {
        const duplicate = seenNames.has(normalizeItemName(item.name))
        if (!duplicate) seenNames.add(normalizeItemName(item.name))
        const checked = duplicate && !currentItems[index].duplicate
          ? false
          : !duplicate && currentItems[index].duplicate
            ? true
            : item.checked
        return { ...item, duplicate, checked }
      })
    })
  }

  const toggleItem = (id) => {
    setReviewItems(currentItems => currentItems.map(item => (
      item.id === id ? { ...item, checked: !item.checked } : item
    )))
  }

  const selectedItems = reviewItems.filter(item => item.checked && item.name.trim())
  const addSelectedItems = () => {
    if (savingRef.current || selectedItems.length === 0) return
    savingRef.current = true
    setIsSaving(true)
    const saved = onAddItems(selectedItems.map(item => item.name.trim()).filter(Boolean))
    if (!saved) {
      savingRef.current = false
      setIsSaving(false)
    }
  }

  const retake = () => {
    setReviewItems([])
    setCapturedImage(null)
    setReadError('')
    setCaptureError('')
    setPhase('capture')
  }

  if (phase === 'capture') {
    return (
      <main className="scan-capture-screen">
        <header className="scan-capture-header">
          <button type="button" className="scan-close-button" onClick={onCancel} aria-label="Cancelar digitalização">
            <Icon name="close" />
          </button>
          <h1>Digitalizar lista</h1>
          <span className="scan-header-spacer" aria-hidden="true" />
        </header>
        <div className="scan-capture-body">
          <div className="scan-camera-frame" aria-hidden="true">
            <div className="scan-paper-preview">
              <span />
              <span />
              <span />
              <span />
              <span />
              <span />
            </div>
          </div>
          <p className="scan-capture-hint">Enquadre o papel inteiro, num lugar bem iluminado.</p>
          {captureError && <p className="scan-error" role="alert">{captureError}</p>}
          {cleanupWarning && <p className="scan-error" role="alert">{cleanupWarning}</p>}
        </div>
        <div className="scan-capture-actions">
          <button
            type="button"
            className="scan-gallery-button"
            onClick={() => selectImage('gallery')}
            disabled={isSelecting}
          >
            <Icon name="gallery" />
            Escolher da galeria
          </button>
          <button
            type="button"
            className="scan-camera-button"
            onClick={() => selectImage('camera')}
            disabled={isSelecting}
          >
            <Icon name="camera" />
            {isSelecting ? 'Abrindo...' : 'Tirar foto'}
          </button>
        </div>
      </main>
    )
  }

  if (phase === 'processing') {
    return (
      <main className="scan-processing-screen">
        <div className="scan-spinner" aria-hidden="true" />
        <h1>Lendo sua lista...</h1>
        <p>{progressLabel}</p>
        <progress className="scan-progress" value={progress} max="1" />
        <button type="button" className="scan-secondary-button" onClick={cancelReading}>
          Cancelar
        </button>
      </main>
    )
  }

  if (phase === 'failure') {
    return (
      <main className="scan-failure-screen">
        <button type="button" className="round-icon-btn" onClick={onCancel} aria-label="Voltar à lista">
          <Icon name="back" />
        </button>
        <div className="scan-failure-content">
          <Icon name="camera" />
          <h1>Não foi possível ler a lista</h1>
          <p role="alert">{readError}</p>
          {cleanupWarning && <p role="alert">{cleanupWarning}</p>}
          <button
            type="button"
            className="scan-primary-button"
            onClick={() => capturedImage && readImage(capturedImage)}
            disabled={!capturedImage}
          >
            Tentar de novo
          </button>
          <button type="button" className="scan-secondary-button" onClick={retake}>
            Tirar outra
          </button>
        </div>
      </main>
    )
  }

  return (
    <main className="scan-review-screen">
      <header className="scan-review-header">
        <button type="button" className="round-icon-btn" onClick={onCancel} aria-label="Voltar à lista">
          <Icon name="back" />
        </button>
        <button type="button" className="scan-retake-button" onClick={retake}>
          <Icon name="camera" />
          Tirar outra
        </button>
      </header>
      <section className="scan-review-content">
        <h1>Confira os itens</h1>
        <p className="scan-review-hint">Toque no nome pra corrigir. Desmarque o que não quiser.</p>
        <p className="scan-review-disclaimer">A escrita à mão pode ser lida incorretamente. Revise cada item antes de adicionar.</p>
        {cleanupWarning && <p className="scan-error scan-review-cleanup-warning" role="alert">{cleanupWarning}</p>}
        <ul className="scan-review-list">
          {reviewItems.map((item) => (
            <li
              key={item.id}
              className={`scan-review-item ${item.duplicate ? 'is-duplicate' : ''} ${item.crossedOut ? 'is-crossed-out' : ''}`}
            >
              <input
                type="checkbox"
                checked={item.checked}
                onChange={() => toggleItem(item.id)}
                aria-label={`Adicionar ${item.name}`}
              />
              <div className="scan-review-item-info">
                <input
                  type="text"
                  value={item.name}
                  onChange={(event) => changeItemName(item.id, event.target.value)}
                  aria-label="Nome do item reconhecido"
                />
                {item.duplicate && <span>Já está na lista</span>}
                {item.crossedOut && <span>Possivelmente riscado — confira</span>}
              </div>
            </li>
          ))}
        </ul>
      </section>
      <footer className="scan-review-footer">
        <button
          type="button"
          className="scan-primary-button"
          onClick={addSelectedItems}
          disabled={selectedItems.length === 0 || isSaving}
        >
          {isSaving ? 'Adicionando...' : `Adicionar ${selectedItems.length} ${selectedItems.length === 1 ? 'item' : 'itens'} à lista`}
        </button>
      </footer>
    </main>
  )
}

export default ScanListFlow
