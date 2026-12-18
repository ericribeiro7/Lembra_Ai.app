import express from 'express'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const app = express()
const port = Number(process.env.PORT || 3001)
const geminiApiKey = process.env.GEMINI_API_KEY
const distDirectory = path.join(path.dirname(fileURLToPath(import.meta.url)), 'dist')

app.use(express.json({ limit: '8mb' }))
app.use(express.static(distDirectory))

app.post('/api/transcribe', async (request, response) => {
  if (!geminiApiKey) {
    response.status(503).json({ error: 'O serviço de transcrição não está configurado.' })
    return
  }

  const { imageBase64, mimeType } = request.body || {}
  if (!imageBase64 || typeof imageBase64 !== 'string') {
    response.status(400).json({ error: 'Imagem não enviada.' })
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
                  mimeType: mimeType?.startsWith('image/') ? mimeType : 'image/jpeg',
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
      parsed = jsonMatch ? JSON.parse(jsonMatch[0]) : null
    }

    const items = Array.isArray(parsed?.items)
      ? parsed.items
          .filter(item => typeof item === 'string')
          .map(item => item.trim())
          .filter(item => item.length >= 2)
      : []

    response.json({ items })
  } catch (error) {
    console.error('Erro ao chamar Gemini:', error)
    response.status(502).json({ error: 'Não foi possível acessar o serviço de transcrição.' })
  }
})

app.listen(port, () => {
  console.log(`Servidor Lembra Aí disponível em http://localhost:${port}`)
})
