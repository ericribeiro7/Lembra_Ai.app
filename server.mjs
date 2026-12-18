import express from 'express'
import cors from 'cors'
import { rateLimit } from 'express-rate-limit'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const app = express()
const port = Number(process.env.PORT || 3001)
const geminiApiKey = process.env.GEMINI_API_KEY
const distDirectory = path.join(path.dirname(fileURLToPath(import.meta.url)), 'dist')
const allowedOrigins = new Set([
  'https://localhost',
  'capacitor://localhost',
  process.env.RENDER_EXTERNAL_URL,
  ...(process.env.ALLOWED_ORIGINS || '').split(',').map(origin => origin.trim())
].filter(Boolean))
const allowedImageTypes = new Set(['image/jpeg', 'image/png', 'image/webp'])
const maxImageBase64Length = Math.ceil((5 * 1024 * 1024) / 3) * 4

app.set('trust proxy', 1)
app.use(cors({
  origin: (origin, callback) => callback(null, !origin || allowedOrigins.has(origin)),
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type'],
  maxAge: 86400
}))
app.use(express.json({ limit: '8mb' }))
app.get('/health', (request, response) => response.json({ status: 'ok' }))
app.use(express.static(distDirectory))

const transcriptionLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Limite de transcrições atingido. Tente novamente mais tarde.' }
})

app.post('/api/transcribe', transcriptionLimiter, async (request, response) => {
  if (!geminiApiKey) {
    response.status(503).json({ error: 'O serviço de transcrição não está configurado.' })
    return
  }

  const { imageBase64, mimeType } = request.body || {}
  if (!imageBase64 || typeof imageBase64 !== 'string') {
    response.status(400).json({ error: 'Imagem não enviada.' })
    return
  }
  if (imageBase64.length > maxImageBase64Length) {
    response.status(413).json({ error: 'A imagem excede o tamanho máximo permitido.' })
    return
  }
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(imageBase64)) {
    response.status(400).json({ error: 'Formato de imagem inválido.' })
    return
  }
  if (mimeType && !allowedImageTypes.has(mimeType)) {
    response.status(415).json({ error: 'Formato de imagem não suportado.' })
    return
  }

  const prompt = `Transcreva os itens de uma lista de compras escrita à mão nesta imagem.
Retorne JSON válido no formato {"items":["nome do item"]}.
Corrija erros óbvios de ortografia em português do Brasil.
Ignore títulos como "lista", "compras", números de quantidade isolados, símbolos e texto riscado.
Não adicione itens que não estejam escritos.
Se não conseguir identificar nenhum item, retorne {"items":[]}.`

  try {
    const geminiResponse = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(geminiApiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{
            parts: [
              { text: prompt },
              {
                inlineData: {
                  mimeType: mimeType || 'image/jpeg',
                  data: imageBase64
                }
              }
            ]
          }],
          generationConfig: {
            temperature: 0,
            responseMimeType: 'application/json',
            responseSchema: {
              type: 'object',
              properties: {
                items: {
                  type: 'array',
                  items: { type: 'string' }
                }
              },
              required: ['items']
            }
          }
        })
      }
    )

    if (!geminiResponse.ok) {
      const details = await geminiResponse.text()
      console.error('Erro Gemini:', geminiResponse.status, details)
      response.status(502).json({ error: 'Não foi possível transcrever a imagem.' })
      return
    }

    const geminiData = await geminiResponse.json()
    const text = geminiData.candidates?.[0]?.content?.parts?.map(part => part.text || '').join('').trim()
    if (!text) {
      response.status(502).json({ error: 'O modelo não retornou uma transcrição.' })
      return
    }

    let parsed
    try {
      parsed = JSON.parse(text)
    } catch {
      const jsonMatch = text.match(/\{[\s\S]*\}/)
      if (!jsonMatch) {
        response.status(502).json({ error: 'O modelo retornou uma resposta inválida.' })
        return
      }
      try {
        parsed = JSON.parse(jsonMatch[0])
      } catch {
        response.status(502).json({ error: 'O modelo retornou uma resposta inválida.' })
        return
      }
    }

    if (!Array.isArray(parsed?.items) || parsed.items.some(item => typeof item !== 'string')) {
      response.status(502).json({ error: 'O modelo retornou uma lista inválida.' })
      return
    }

    const items = parsed.items
      .map(item => item.trim())
      .filter(item => item.length >= 2)

    response.json({ items })
  } catch (error) {
    console.error('Erro ao chamar Gemini:', error)
    response.status(502).json({ error: 'Não foi possível acessar o serviço de transcrição.' })
  }
})

app.use((error, request, response, next) => {
  if (error.type === 'entity.too.large') {
    response.status(413).json({ error: 'A imagem excede o tamanho máximo permitido.' })
    return
  }
  next(error)
})

app.listen(port, () => {
  console.log(`Servidor Lembra Aí disponível em http://localhost:${port}`)
})
