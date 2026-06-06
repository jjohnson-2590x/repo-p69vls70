import { Hono } from 'hono'
import { serve } from '@hono/node-server'
import { cors } from 'hono/cors'
import { html } from 'hono/html'

// ── Types ──────────────────────────────────────────────────────────

interface ShortenedUrl {
  id: string
  originalUrl: string
  clicks: number
  createdAt: string
}

// ── In-memory store ────────────────────────────────────────────────

const urls = new Map<string, ShortenedUrl>()

function generateId(): string {
  const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
  let id = ''
  for (let i = 0; i < 6; i++) {
    id += chars[Math.floor(Math.random() * chars.length)]
  }
  return urls.has(id) ? generateId() : id
}

// ── App ────────────────────────────────────────────────────────────

const app = new Hono()
app.use('/api/*', cors())

// ── API routes ─────────────────────────────────────────────────────

app.post('/api/shorten', async (c) => {
  const body = await c.req.json<{ url?: string }>()
  const originalUrl = body.url?.trim()

  if (!originalUrl) {
    return c.json({ error: 'Missing "url" in request body' }, 400)
  }

  try {
    new URL(originalUrl)
  } catch {
    return c.json({ error: 'Invalid URL' }, 400)
  }

  const id = generateId()
  const entry: ShortenedUrl = {
    id,
    originalUrl,
    clicks: 0,
    createdAt: new Date().toISOString(),
  }
  urls.set(id, entry)

  const host = c.req.header('host') ?? 'localhost:3000'
  const protocol = c.req.header('x-forwarded-proto') ?? 'http'
  const shortUrl = `${protocol}://${host}/${id}`

  return c.json({ id, shortUrl, originalUrl }, 201)
})

app.get('/api/urls', (c) => {
  const list = Array.from(urls.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  )
  return c.json(list)
})

app.get('/api/urls/:id/stats', (c) => {
  const entry = urls.get(c.req.param('id'))
  if (!entry) {
    return c.json({ error: 'Not found' }, 404)
  }
  return c.json(entry)
})

// ── Redirect ───────────────────────────────────────────────────────

app.get('/s/:id', (c) => {
  const entry = urls.get(c.req.param('id'))
  if (!entry) {
    return c.text('Not found', 404)
  }
  entry.clicks++
  return c.redirect(entry.originalUrl, 302)
})

// ── Frontend ───────────────────────────────────────────────────────

app.get('/', (c) => {
  return c.html(
    html`<!doctype html>
      <html lang="en">
        <head>
          <meta charset="UTF-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1.0" />
          <title>URL Shortener — Hono</title>
          <style>
            *,
            *::before,
            *::after {
              box-sizing: border-box;
              margin: 0;
              padding: 0;
            }
            body {
              font-family: system-ui, -apple-system, sans-serif;
              background: #0f172a;
              color: #e2e8f0;
              min-height: 100vh;
              display: flex;
              flex-direction: column;
              align-items: center;
              padding: 2rem 1rem;
            }
            h1 {
              font-size: 2rem;
              margin-bottom: 0.25rem;
            }
            .subtitle {
              color: #94a3b8;
              margin-bottom: 2rem;
            }
            .card {
              background: #1e293b;
              border-radius: 12px;
              padding: 1.5rem;
              width: 100%;
              max-width: 560px;
              margin-bottom: 1.5rem;
            }
            form {
              display: flex;
              gap: 0.5rem;
            }
            input[type='url'] {
              flex: 1;
              padding: 0.6rem 0.8rem;
              border-radius: 8px;
              border: 1px solid #334155;
              background: #0f172a;
              color: #e2e8f0;
              font-size: 0.95rem;
            }
            input[type='url']:focus {
              outline: 2px solid #3b82f6;
            }
            button {
              padding: 0.6rem 1.2rem;
              border-radius: 8px;
              border: none;
              background: #3b82f6;
              color: #fff;
              font-weight: 600;
              cursor: pointer;
              font-size: 0.95rem;
            }
            button:hover {
              background: #2563eb;
            }
            .result {
              margin-top: 1rem;
              padding: 0.75rem;
              background: #0f172a;
              border-radius: 8px;
              display: none;
              word-break: break-all;
            }
            .result a {
              color: #60a5fa;
              text-decoration: none;
            }
            .result a:hover {
              text-decoration: underline;
            }
            #urls-table {
              width: 100%;
              border-collapse: collapse;
            }
            #urls-table th,
            #urls-table td {
              text-align: left;
              padding: 0.5rem 0.75rem;
              border-bottom: 1px solid #334155;
              font-size: 0.875rem;
            }
            #urls-table th {
              color: #94a3b8;
              font-weight: 500;
            }
            #urls-table td a {
              color: #60a5fa;
              text-decoration: none;
            }
            #urls-table td a:hover {
              text-decoration: underline;
            }
            .clicks-badge {
              display: inline-block;
              background: #334155;
              padding: 0.15rem 0.5rem;
              border-radius: 999px;
              font-size: 0.8rem;
              min-width: 2rem;
              text-align: center;
            }
            .empty-state {
              color: #64748b;
              text-align: center;
              padding: 1rem;
            }
            .original-url {
              max-width: 220px;
              overflow: hidden;
              text-overflow: ellipsis;
              white-space: nowrap;
            }
          </style>
        </head>
        <body>
          <h1>URL Shortener</h1>
          <p class="subtitle">Built with Hono</p>

          <div class="card">
            <form id="shorten-form">
              <input
                type="url"
                id="url-input"
                placeholder="https://example.com/very/long/url"
                required
              />
              <button type="submit">Shorten</button>
            </form>
            <div class="result" id="result">
              <span>Short URL: </span>
              <a id="short-link" href="#" target="_blank"></a>
            </div>
          </div>

          <div class="card">
            <h2 style="margin-bottom: 0.75rem; font-size: 1.1rem;">All URLs</h2>
            <div id="urls-container">
              <p class="empty-state">No URLs shortened yet.</p>
            </div>
          </div>

          <script>
            const form = document.getElementById('shorten-form')
            const urlInput = document.getElementById('url-input')
            const resultDiv = document.getElementById('result')
            const shortLink = document.getElementById('short-link')
            const urlsContainer = document.getElementById('urls-container')

            async function loadUrls() {
              const res = await fetch('/api/urls')
              const urls = await res.json()
              if (urls.length === 0) {
                urlsContainer.innerHTML =
                  '<p class="empty-state">No URLs shortened yet.</p>'
                return
              }
              const rows = urls
                .map(
                  (u) =>
                    '<tr>' +
                    '<td><a href="/s/' +
                    u.id +
                    '" target="_blank">/s/' +
                    u.id +
                    '</a></td>' +
                    '<td class="original-url" title="' +
                    u.originalUrl +
                    '">' +
                    u.originalUrl +
                    '</td>' +
                    '<td><span class="clicks-badge">' +
                    u.clicks +
                    '</span></td>' +
                    '</tr>'
                )
                .join('')
              urlsContainer.innerHTML =
                '<table id="urls-table"><thead><tr><th>Short</th><th>Original</th><th>Clicks</th></tr></thead><tbody>' +
                rows +
                '</tbody></table>'
            }

            form.addEventListener('submit', async (e) => {
              e.preventDefault()
              const url = urlInput.value.trim()
              if (!url) return
              const res = await fetch('/api/shorten', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ url }),
              })
              const data = await res.json()
              if (res.ok) {
                const shortUrl =
                  window.location.origin + '/s/' + data.id
                shortLink.textContent = shortUrl
                shortLink.href = shortUrl
                resultDiv.style.display = 'block'
                urlInput.value = ''
                loadUrls()
              } else {
                alert(data.error || 'Something went wrong')
              }
            })

            loadUrls()
            setInterval(loadUrls, 5000)
          </script>
        </body>
      </html>`
  )
})

// ── Server ─────────────────────────────────────────────────────────

const port = Number(process.env.PORT) || 3000
console.log(`URL Shortener running at http://localhost:${port}`)
serve({ fetch: app.fetch, port })
