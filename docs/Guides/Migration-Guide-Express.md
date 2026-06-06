# Migrating from Express to Fastify

This guide helps developers transition an existing Express application
to Fastify. It maps common Express patterns to their Fastify equivalents
with side-by-side code examples.

Fastify provides a similar developer experience to Express but with
a [plugin-based architecture](./Plugins-Guide.md), built-in JSON Schema
validation, and significantly better throughput. Most Express concepts
have a direct counterpart in Fastify.

## Table of Contents

- [Application Setup](#application-setup)
- [Routing](#routing)
  - [Basic Routes](#basic-routes)
  - [Route Parameters](#route-parameters)
  - [Route Prefix Groups](#route-prefix-groups)
- [Request and Reply](#request-and-reply)
  - [Accessing Request Data](#accessing-request-data)
  - [Sending Responses](#sending-responses)
  - [Status Codes and Headers](#status-codes-and-headers)
  - [Redirects](#redirects)
- [Middleware to Hooks and Plugins](#middleware-to-hooks-and-plugins)
  - [Application-Level Middleware](#application-level-middleware)
  - [Route-Level Middleware](#route-level-middleware)
  - [Error-Handling Middleware](#error-handling-middleware)
  - [Using Express Middleware in Fastify](#using-express-middleware-in-fastify)
- [Request Body Parsing](#request-body-parsing)
- [Validation and Serialization](#validation-and-serialization)
- [Decorators Instead of req/res
  Mutation](#decorators-instead-of-reqres-mutation)
- [Plugins Instead of app.set and
  app.locals](#plugins-instead-of-appset-and-applocals)
- [Static Files](#static-files)
- [Template Rendering](#template-rendering)
- [CORS](#cors)
- [Cookie and Session Management](#cookie-and-session-management)
- [Authentication Patterns](#authentication-patterns)
- [Error Handling](#error-handling)
- [Logging](#logging)
- [Testing](#testing)
- [Incremental Migration with
  @fastify/express](#incremental-migration-with-fastifyexpress)

## Application Setup
<a id="application-setup"></a>

**Express:**

```js
const express = require('express')
const app = express()

app.listen(3000, () => {
  console.log('Server listening on port 3000')
})
```

**Fastify:**

```js
const fastify = require('fastify')({ logger: true })

fastify.listen({ port: 3000 }, (err) => {
  if (err) {
    fastify.log.error(err)
    process.exit(1)
  }
})
```

Fastify enables structured logging by default via
[Pino](https://github.com/pinojs/pino). Pass `{ logger: true }` to the
factory function to activate it. See the
[Logging](../Reference/Logging.md) reference for configuration options.

Using `async/await`:

```js
const fastify = require('fastify')({ logger: true })

const start = async () => {
  try {
    await fastify.listen({ port: 3000 })
  } catch (err) {
    fastify.log.error(err)
    process.exit(1)
  }
}
start()
```

## Routing
<a id="routing"></a>

### Basic Routes
<a id="basic-routes"></a>

**Express:**

```js
app.get('/', (req, res) => {
  res.json({ hello: 'world' })
})

app.post('/users', (req, res) => {
  res.status(201).json({ id: 1, name: req.body.name })
})
```

**Fastify:**

```js
fastify.get('/', async (request, reply) => {
  return { hello: 'world' }
})

fastify.post('/users', async (request, reply) => {
  reply.code(201)
  return { id: 1, name: request.body.name }
})
```

In Fastify, returning a value from an `async` handler automatically
sends it as the response. There is no need to call `reply.send()`
explicitly, although it is still supported.

Fastify supports the same HTTP methods as Express: `get`, `post`,
`put`, `delete`, `patch`, `options`, and `head`.

### Route Parameters
<a id="route-parameters"></a>

**Express:**

```js
app.get('/users/:id', (req, res) => {
  res.json({ userId: req.params.id })
})
```

**Fastify:**

```js
fastify.get('/users/:id', async (request, reply) => {
  return { userId: request.params.id }
})
```

Fastify uses the same `:param` syntax. It also supports wildcard
routes with `*`:

```js
fastify.get('/assets/*', async (request, reply) => {
  return { path: request.params['*'] }
})
```

### Route Prefix Groups
<a id="route-prefix-groups"></a>

**Express** uses `express.Router()` to group routes under a prefix:

```js
const router = express.Router()

router.get('/profile', (req, res) => {
  res.json({ name: 'Alice' })
})

router.get('/settings', (req, res) => {
  res.json({ theme: 'dark' })
})

app.use('/user', router)
```

**Fastify** uses [`register`](../Reference/Plugins.md) with a
`prefix` option:

```js
async function userRoutes (fastify, options) {
  fastify.get('/profile', async (request, reply) => {
    return { name: 'Alice' }
  })

  fastify.get('/settings', async (request, reply) => {
    return { theme: 'dark' }
  })
}

fastify.register(userRoutes, { prefix: '/user' })
```

Each registered plugin creates an
[encapsulated context](../Reference/Encapsulation.md), so decorators
and hooks defined inside the plugin do not leak to sibling routes.

## Request and Reply
<a id="request-and-reply"></a>

### Accessing Request Data
<a id="accessing-request-data"></a>

| Express          | Fastify              |
|:---------------- |:-------------------- |
| `req.params`     | `request.params`     |
| `req.query`      | `request.query`      |
| `req.body`       | `request.body`       |
| `req.headers`    | `request.headers`    |
| `req.ip`         | `request.ip`         |
| `req.hostname`   | `request.hostname`   |
| `req.method`     | `request.method`     |
| `req.url`        | `request.url`        |

Fastify wraps the raw Node.js request in a
[Request](../Reference/Request.md) object. Access the underlying
`http.IncomingMessage` via `request.raw`.

### Sending Responses
<a id="sending-responses"></a>

**Express:**

```js
res.json({ ok: true })
res.send('plain text')
res.send(Buffer.from('binary'))
```

**Fastify:**

```js
reply.send({ ok: true })
reply.send('plain text')
reply.send(Buffer.from('binary'))
```

Or return directly from an `async` handler:

```js
fastify.get('/', async () => {
  return { ok: true }
})
```

Fastify automatically serializes objects to JSON. Strings are sent
as-is with `text/plain`, and Buffers are sent as
`application/octet-stream`. See the
[Reply](../Reference/Reply.md) reference for the full API.

### Status Codes and Headers
<a id="status-codes-and-headers"></a>

**Express:**

```js
res.status(201).set('X-Custom', 'value').json({ created: true })
```

**Fastify:**

```js
reply.code(201).header('X-Custom', 'value').send({ created: true })
```

Fastify uses `reply.code()` instead of `res.status()` and
`reply.header()` instead of `res.set()`.

### Redirects
<a id="redirects"></a>

**Express:**

```js
res.redirect(301, '/new-location')
```

**Fastify:**

```js
reply.redirect('/new-location', 301)
```

## Middleware to Hooks and Plugins
<a id="middleware-to-hooks-and-plugins"></a>

Express relies heavily on middleware functions. Fastify replaces this
pattern with [Hooks](../Reference/Hooks.md) and
[Plugins](../Reference/Plugins.md).

### Application-Level Middleware
<a id="application-level-middleware"></a>

**Express:**

```js
app.use((req, res, next) => {
  console.log(`${req.method} ${req.url}`)
  next()
})
```

**Fastify** uses the `onRequest` hook:

```js
fastify.addHook('onRequest', async (request, reply) => {
  request.log.info(`${request.method} ${request.url}`)
})
```

Fastify provides several hooks that run at different points in the
[request lifecycle](../Reference/Lifecycle.md):

| Lifecycle Phase     | Hook            |
|:------------------- |:--------------- |
| Request received    | `onRequest`     |
| Before body parsing | `preParsing`    |
| Before validation   | `preValidation` |
| Before handler      | `preHandler`    |
| Before serializing  | `preSerialization` |
| Before sending      | `onSend`        |
| After response sent | `onResponse`    |
| On error            | `onError`       |

### Route-Level Middleware
<a id="route-level-middleware"></a>

**Express:**

```js
function checkAuth (req, res, next) {
  if (!req.headers.authorization) {
    return res.status(401).json({ error: 'Unauthorized' })
  }
  next()
}

app.get('/protected', checkAuth, (req, res) => {
  res.json({ secret: 'data' })
})
```

**Fastify** uses the `preHandler` hook on a route:

```js
async function checkAuth (request, reply) {
  if (!request.headers.authorization) {
    reply.code(401)
    throw new Error('Unauthorized')
  }
}

fastify.get('/protected', {
  preHandler: checkAuth
}, async (request, reply) => {
  return { secret: 'data' }
})
```

Multiple hooks can be passed as an array:

```js
fastify.get('/admin', {
  preHandler: [checkAuth, checkRole]
}, async (request, reply) => {
  return { admin: true }
})
```

### Error-Handling Middleware
<a id="error-handling-middleware"></a>

**Express** uses four-argument middleware:

```js
app.use((err, req, res, next) => {
  console.error(err.stack)
  res.status(500).json({ error: 'Internal Server Error' })
})
```

**Fastify** uses `setErrorHandler`:

```js
fastify.setErrorHandler((error, request, reply) => {
  request.log.error(error)
  reply.code(500).send({ error: 'Internal Server Error' })
})
```

See the [Errors](../Reference/Errors.md) reference for built-in
error handling behavior.

### Using Express Middleware in Fastify
<a id="using-express-middleware-in-fastify"></a>

To ease the transition, Fastify can run Express middleware via
[`@fastify/express`](https://github.com/fastify/fastify-express) or
[`@fastify/middie`](https://github.com/fastify/middie):

```js
await fastify.register(require('@fastify/express'))
fastify.use(require('helmet')())
fastify.use(require('cors')())
```

This approach is useful during incremental migration. Replace Express
middleware with native Fastify plugins over time for better
performance. See the [Middleware](../Reference/Middleware.md) reference
for details.

## Request Body Parsing
<a id="request-body-parsing"></a>

**Express** requires explicit parser middleware:

```js
app.use(express.json())
app.use(express.urlencoded({ extended: true }))
```

**Fastify** parses `application/json` and `text/plain` bodies out
of the box. No additional setup is required.

To add custom content types, use
[`addContentTypeParser`](../Reference/ContentTypeParser.md):

```js
fastify.addContentTypeParser(
  'application/x-www-form-urlencoded',
  { parseAs: 'string' },
  (req, body, done) => {
    const parsed = new URLSearchParams(body)
    done(null, Object.fromEntries(parsed))
  }
)
```

## Validation and Serialization
<a id="validation-and-serialization"></a>

Express does not include built-in validation. Most projects add a
library such as `joi` or `express-validator`.

Fastify has built-in request validation and response serialization
powered by [JSON Schema](https://json-schema.org/):

```js
fastify.post('/users', {
  schema: {
    body: {
      type: 'object',
      required: ['name', 'email'],
      properties: {
        name: { type: 'string' },
        email: { type: 'string', format: 'email' }
      }
    },
    response: {
      201: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          name: { type: 'string' }
        }
      }
    }
  }
}, async (request, reply) => {
  const user = await createUser(request.body)
  reply.code(201)
  return user
})
```

Invalid requests receive an automatic `400` response. Response schemas
also speed up serialization. See the
[Validation and Serialization](../Reference/Validation-and-Serialization.md)
reference for more details.

## Decorators Instead of req/res Mutation
<a id="decorators-instead-of-reqres-mutation"></a>

In Express, it is common to attach properties directly to `req`:

```js
app.use((req, res, next) => {
  req.startTime = Date.now()
  next()
})
```

Fastify discourages direct mutation. Use
[Decorators](../Reference/Decorators.md) instead to define the
property shape upfront:

```js
fastify.decorateRequest('startTime', 0)

fastify.addHook('onRequest', async (request, reply) => {
  request.startTime = Date.now()
})
```

This allows the JavaScript engine to optimize property access. See the
[Decorators](../Reference/Decorators.md) reference for more
information.

## Plugins Instead of app.set and app.locals
<a id="plugins-instead-of-appset-and-applocals"></a>

**Express** uses `app.set()` and `app.locals` for shared state:

```js
app.set('views', './views')
app.locals.title = 'My App'
```

**Fastify** uses `decorate` on the server instance:

```js
fastify.decorate('config', {
  title: 'My App',
  viewsDir: './views'
})

// Access it anywhere via fastify.config
```

To share a value across a specific plugin scope, use `register`
with a decorator:

```js
const fp = require('fastify-plugin')

async function configPlugin (fastify, options) {
  fastify.decorate('config', { title: 'My App' })
}

fastify.register(fp(configPlugin))
```

Wrapping with
[`fastify-plugin`](https://github.com/fastify/fastify-plugin) breaks
encapsulation, making the decorator available to the parent scope.

## Static Files
<a id="static-files"></a>

**Express:**

```js
app.use(express.static('public'))
```

**Fastify** uses
[`@fastify/static`](https://github.com/fastify/fastify-static):

```js
fastify.register(require('@fastify/static'), {
  root: require('node:path').join(__dirname, 'public')
})
```

## Template Rendering
<a id="template-rendering"></a>

**Express:**

```js
app.set('view engine', 'ejs')

app.get('/', (req, res) => {
  res.render('index', { title: 'Home' })
})
```

**Fastify** uses
[`@fastify/view`](https://github.com/fastify/point-of-view):

```js
fastify.register(require('@fastify/view'), {
  engine: { ejs: require('ejs') }
})

fastify.get('/', async (request, reply) => {
  return reply.view('index.ejs', { title: 'Home' })
})
```

## CORS
<a id="cors"></a>

**Express:**

```js
const cors = require('cors')
app.use(cors({ origin: 'https://example.com' }))
```

**Fastify** uses
[`@fastify/cors`](https://github.com/fastify/fastify-cors):

```js
fastify.register(require('@fastify/cors'), {
  origin: 'https://example.com'
})
```

## Cookie and Session Management
<a id="cookie-and-session-management"></a>

**Express:**

```js
const cookieParser = require('cookie-parser')
const session = require('express-session')

app.use(cookieParser())
app.use(session({ secret: 'my-secret', resave: false }))
```

**Fastify** uses
[`@fastify/cookie`](https://github.com/fastify/fastify-cookie) and
[`@fastify/session`](https://github.com/fastify/session):

```js
fastify.register(require('@fastify/cookie'))
fastify.register(require('@fastify/session'), {
  secret: 'a-secret-with-minimum-length-of-32-characters'
})
```

Access cookies via `request.cookies` and sessions via
`request.session`, similar to Express.

## Authentication Patterns
<a id="authentication-patterns"></a>

**Express** (with Passport):

```js
const passport = require('passport')
app.use(passport.initialize())

app.get('/protected',
  passport.authenticate('jwt', { session: false }),
  (req, res) => {
    res.json({ user: req.user })
  }
)
```

**Fastify** offers
[`@fastify/passport`](https://github.com/fastify/fastify-passport),
or you can use hooks directly:

```js
const jwt = require('@fastify/jwt')

fastify.register(jwt, { secret: 'supersecret' })

fastify.decorate('authenticate', async (request, reply) => {
  await request.jwtVerify()
})

fastify.get('/protected', {
  preHandler: [fastify.authenticate]
}, async (request, reply) => {
  return { user: request.user }
})
```

## Error Handling
<a id="error-handling"></a>

**Express:**

```js
app.get('/item/:id', (req, res, next) => {
  const item = items.find(i => i.id === req.params.id)
  if (!item) {
    const err = new Error('Not Found')
    err.status = 404
    return next(err)
  }
  res.json(item)
})

app.use((err, req, res, next) => {
  res.status(err.status || 500).json({ error: err.message })
})
```

**Fastify:**

```js
fastify.get('/item/:id', async (request, reply) => {
  const item = items.find(i => i.id === request.params.id)
  if (!item) {
    reply.code(404)
    throw new Error('Not Found')
  }
  return item
})

fastify.setErrorHandler((error, request, reply) => {
  const statusCode = error.statusCode || 500
  reply.code(statusCode).send({ error: error.message })
})
```

Throw errors directly in `async` handlers. Fastify catches them and
routes them to `setErrorHandler`. You can also use
`reply.code(statusCode)` before throwing to set a specific status.

## Logging
<a id="logging"></a>

**Express** typically uses a separate logger like `morgan`:

```js
const morgan = require('morgan')
app.use(morgan('combined'))
```

**Fastify** includes structured logging via Pino:

```js
const fastify = require('fastify')({ logger: true })

fastify.get('/', async (request, reply) => {
  request.log.info('Processing request')
  return { hello: 'world' }
})
```

Each request receives a child logger with a unique request ID. See the
[Logging](../Reference/Logging.md) reference for configuration.

## Testing
<a id="testing"></a>

**Express** (with `supertest`):

```js
const request = require('supertest')
const app = require('./app')

test('GET / returns 200', async () => {
  const res = await request(app).get('/')
  expect(res.status).toBe(200)
  expect(res.body).toEqual({ hello: 'world' })
})
```

**Fastify** has a built-in `inject` method that simulates HTTP
requests without starting a server:

```js
const build = require('./app')

test('GET / returns 200', async () => {
  const fastify = build()
  const res = await fastify.inject({
    method: 'GET',
    url: '/'
  })
  expect(res.statusCode).toBe(200)
  expect(res.json()).toEqual({ hello: 'world' })
})
```

No network binding is needed, making tests faster and simpler. See
the [Testing](./Testing.md) guide for more patterns.

## Incremental Migration with @fastify/express
<a id="incremental-migration-with-fastifyexpress"></a>

A full rewrite is not always practical. The
[`@fastify/express`](https://github.com/fastify/fastify-express) plugin
lets you mount an entire Express application inside Fastify:

```js
const fastify = require('fastify')({ logger: true })
const expressApp = require('./legacy-express-app')

fastify.register(require('@fastify/express'))
  .after(() => {
    fastify.use(expressApp)
  })

// New routes use Fastify directly
fastify.get('/api/v2/health', async () => {
  return { status: 'ok' }
})

fastify.listen({ port: 3000 })
```

This approach allows migrating routes one at a time:

1. Wrap the existing Express app with `@fastify/express`.
2. Write new routes in Fastify.
3. Gradually move existing Express routes to Fastify equivalents.
4. Remove `@fastify/express` when migration is complete.

## Quick Reference

| Express                      | Fastify Equivalent            |
|:---------------------------- |:----------------------------- |
| `express()`                  | `fastify()`                   |
| `app.use(middleware)`        | `fastify.addHook()` / plugin  |
| `express.Router()`           | `fastify.register(fn, { prefix })` |
| `req.params`                 | `request.params`              |
| `req.query`                  | `request.query`               |
| `req.body`                   | `request.body`                |
| `res.json()`                 | `reply.send()` / `return`     |
| `res.status()`               | `reply.code()`                |
| `res.set()`                  | `reply.header()`              |
| `res.redirect()`             | `reply.redirect()`            |
| `app.set('view engine', x)`  | `@fastify/view`               |
| `express.static()`           | `@fastify/static`             |
| `cors()`                     | `@fastify/cors`               |
| `cookie-parser`              | `@fastify/cookie`             |
| `express-session`            | `@fastify/session`            |
| `helmet`                     | `@fastify/helmet`             |
| `passport`                   | `@fastify/passport`           |
| `morgan`                     | Built-in Pino logger          |
| `express-validator` / `joi`  | Built-in JSON Schema          |
| `supertest`                  | `fastify.inject()`            |
