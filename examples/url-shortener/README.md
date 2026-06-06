# URL Shortener — Hono Example

A simple URL shortener API with a built-in frontend, powered by [Hono](https://hono.dev).

## Features

- **Create** short URLs via `POST /api/shorten`
- **Redirect** via `GET /s/:id`
- **Track** click counts via `GET /api/urls/:id/stats`
- **List** all URLs via `GET /api/urls`
- **Frontend** at `/` for creating and managing short URLs

## Quick Start

```bash
bun install
bun run dev
# or: npm install && npm run dev
```

Open <http://localhost:3000> in your browser.

## API Reference

### `POST /api/shorten`

Create a short URL.

```json
// Request
{ "url": "https://example.com/very/long/url" }

// Response 201
{ "id": "aBc123", "shortUrl": "http://localhost:3000/s/aBc123", "originalUrl": "https://example.com/very/long/url" }
```

### `GET /s/:id`

Redirects (302) to the original URL and increments the click counter.

### `GET /api/urls/:id/stats`

Returns URL details including click count.

```json
{ "id": "aBc123", "originalUrl": "https://...", "clicks": 42, "createdAt": "2024-01-01T00:00:00.000Z" }
```

### `GET /api/urls`

Lists all shortened URLs sorted by creation date (newest first).
