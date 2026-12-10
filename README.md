# Poroto Mayorista

Sistema interno para manejar el catálogo mayorista de **Poroto Petshop**: productos, precios, stock, pedidos y generación del PDF para compartir.

## Qué incluye

- **Catálogo mobile-first** con los 797 productos del catálogo original (se excluyeron los que no tenían foto), imágenes, códigos y precios.
- Búsqueda por nombre/código, filtros por categoría y por stock.
- **Stock rápido**: tocá el interruptor de un producto para marcarlo con/sin stock. Los productos sin stock quedan tachados.
- **Edición de producto**: nombre, código, categoría, precio, stock y foto desde el celular o la computadora.
- **Alta de productos nuevos** con foto (se comprime automáticamente antes de subir).
- **Pedidos**: crear pedidos por mayorista/proveedor, agregar productos, cantidades, notas y checklist para tachar lo que ya pusiste en el carrito.
- **PDF actualizado**: se genera desde la app con los datos actuales; incluye portada, índice, categorías, fotos, precios, "Sin stock" y contactos. Se puede descargar o compartir.
- **Ajustes** de marca, Instagram, WhatsApp, edición y texto de portada.
- **Copia de seguridad** JSON desde Ajustes.

## Arquitectura

```
Netlify o Vercel (frontend React/Vite)  ──HTTPS──▶  Render (API Node + SQLite + Chrome)
                                                     └── disco persistente /app/server/data
```

- **Netlify o Vercel** sirven la app (CDN, HTTPS, PWA).
- **Render** ejecuta la API, guarda la base, las fotos subidas, los pedidos y genera el PDF con Chrome.
- Ninguno de los dos hostings estáticos puede correr este backend solo: necesitamos **base SQLite persistente, subida de archivos y Chrome headless** para el PDF.

## Requisitos

- Node.js 20 o superior.
- Google Chrome o Microsoft Edge en la máquina que genera el PDF.
- Para desarrollo local no hace falta cuenta de Netlify/Render.

## Puesta en marcha local

```bash
npm install
npm run build
npm start
```

Abrí `http://localhost:3001`. La primera vez se llena la base con `server/seed/catalog.json` y las fotos de `public/products/`.

### Más rápido en Windows

Doble clic en **`Iniciar Poroto.bat`**.

### Desarrollo

```bash
npm run dev
```

- App: `http://localhost:5173`
- API: `http://localhost:3001`

## Deploy en Netlify o Vercel + Render

La app React se puede hostear en **Netlify o Vercel**. El backend (base, fotos, pedidos y PDF) va en **Render**.

### 1. Subir el proyecto a GitHub

El proyecto ya está inicializado como repositorio Git con un commit. Creá un repositorio vacío en GitHub y conectalo:

```bash
git remote add origin https://github.com/TU-USUARIO/poroto-mayorista.git
git push -u origin main
```

### 2. Backend en Render

1. Entrá a [Render](https://render.com) → **New** → **Blueprint**.
2. Elegí el repositorio. Render detecta `render.yaml`.
3. El plan **Starter** es el mínimo que permite disco persistente. El plan free no sirve para este sistema porque no conserva la base ni las fotos.
4. Configurá `CORS_ORIGIN` con la URL de Netlify (la podés completar después del paso 3). Sin barra final. Si todavía no tenés la URL de Netlify, poné `*` y actualizala más tarde.
   `PUBLIC_BASE_URL` casi nunca hace falta: Render usa automáticamente `RENDER_EXTERNAL_URL`. Solo ponela si usás un dominio propio.
5. Deploy. Verificá que abra:
   `https://TU-API.onrender.com/api/health`

La base, las fotos subidas y los PDFs quedan en el disco `/app/server/data`.

### 3. Frontend en Netlify

1. Entrá a [Netlify](https://netlify.com) → **Add new site** → **Import an existing project**.
2. Elegí el repositorio. `netlify.toml` ya define:
   - build: `npm run build`
   - publish: `dist`
3. En **Site configuration → Environment variables** agregá:
   - `VITE_API_BASE` = `https://TU-API.onrender.com` (sin barra final)
4. Deploy. Netlify te da una URL `https://algo.netlify.app`.
5. Volvé a Render y poné esa URL en `CORS_ORIGIN`. Reiniciá el servicio.

> `VITE_API_BASE` se graba en el build: si lo cambiás, volvé a deployar el frontend.
>
> El PDF con Chrome consume bastante memoria. Si Render Starter no puede generarlo, subí el servicio a una instancia de 2 GB.

### 4. Probar

Entrá a la URL de Netlify. Deberías ver el catálogo cargado. Si la API no responde, revisá `VITE_API_BASE` y `CORS_ORIGIN`.

### Netlify CLI (opcional)

```bash
npm i -g netlify-cli
netlify login
netlify env:set VITE_API_BASE https://TU-API.onrender.com
netlify deploy --build --prod
```

### 3 bis. Frontend en Vercel (en lugar de Netlify)

Vercel sirve la app React; el backend sigue en Render. Ya está `vercel.json` con build, carpeta `dist` y fallback de SPA.

1. Entrá a [Vercel](https://vercel.com) → **Add New** → **Project** → importá el repo.
2. Vercel detecta Vite; `vercel.json` define build y salida.
3. En **Settings → Environment Variables** agregá:
   - `VITE_API_BASE` = `https://TU-API.onrender.com` (sin barra final)
4. Deploy. Copiá la URL de Vercel.
5. En Render, poné esa URL en `CORS_ORIGIN` y reiniciá el backend.

> Importante: en Vercel va **solo el frontend**. El backend actual no puede correr en Vercel tal cual porque necesita SQLite persistente, archivos y Chrome. Para un backend 100% Vercel hay que cambiar a una base Neon/Turso y generar el PDF en el navegador o con un servicio externo; no es el setup actual.

## Variables de entorno

`.env.example` tiene la referencia. Para producción:

| Variable | Dónde | Para qué |
|---|---|---|
| `VITE_API_BASE` | Netlify (build) | URL del backend. Se graba en el build. |
| `CORS_ORIGIN` | Render/backend | URL exacta de Netlify, sin barra final. |
| `PUBLIC_BASE_URL` | Render/backend | URL pública del backend (fotos y PDFs). Render usa `RENDER_EXTERNAL_URL` si falta. |
| `DATA_DIR` | Render/backend | Carpeta persistente. En el blueprint: `/app/server/data`. |
| `PORT` | Render/backend | Render la inyecta; local es 3001. |
| `CHROME_PATH` | Docker/VPS | Ruta a Chrome/Chromium. En la imagen Docker es `/usr/bin/chromium`. |

Si probás la API desde otro origen sin configurar `CORS_ORIGIN`, por defecto permite `*`. En producción conviene fijar la URL de Netlify.

## Docker / VPS

```bash
docker build -t poroto-mayorista .
docker run -d -p 3001:3001 \
  --shm-size=1g \
  -e PUBLIC_BASE_URL=https://api.tudominio.com \
  -e CORS_ORIGIN=https://app.tudominio.com \
  -v poroto-data:/app/server/data \
  --name poroto poroto-mayorista
```

Un solo volumen alcanza: base, `uploads` y `pdfs` viven dentro de `/app/server/data`.

## Usar desde el celular ahora (red local)

1. Dejá la PC con la app corriendo.
2. Conectá el celular a la misma Wi-Fi.
3. Abrí la IP que muestra la consola, por ejemplo `http://192.168.0.4:3001`.
4. Si no abre, permití Node.js en el Firewall de Windows (red privada).

> En red local funciona en el navegador. Para instalarla como PWA y usarla desde cualquier lugar hace falta HTTPS (Netlify + Render o Docker con dominio).

### Túnel rápido (sin deploy)

Mientras la PC está prendida:

```bash
cloudflared tunnel --url http://localhost:3001
```

Es temporal y sin autenticación. Para uso real, mejor Netlify + Render.

## Generar el PDF

Desde **PDF**:

1. Elegí si querés incluir productos sin stock.
2. Tocá **Generar PDF actualizado**.
3. Podés **Descargar**, **Compartir** o **Ver**.

La generación ocurre en el backend (Render/Docker) y puede tardar 15–40 segundos. Solo se incluyen productos con foto. El PDF queda guardado en el disco del backend y se mantienen los últimos 8.

## Datos y respaldo

- Base: `server/data/app.db` (o `DATA_DIR/app.db` en producción).
- Fotos subidas: `server/data/uploads`.
- PDFs: `server/data/pdfs`.
- En **Ajustes → Copia de seguridad** descargás un JSON con los datos. Las fotos subidas quedan en el volumen (no van dentro del JSON).
- Para reiniciar el catálogo de ejemplo: cerrá la app, borrá `server/data/app.db` y volvé a iniciar.

## Seguridad

Actualmente **no hay login**. Cualquiera que tenga la URL puede editar productos, pedidos y generar PDFs. Para producción:

- No compartas la URL del backend.
- Mantené `CORS_ORIGIN` apuntando solo a tu Netlify.
- Si va a quedar pública, agregá autenticación (Netlify Identity, Cloudflare Access, basic auth en el proxy o un login propio) antes de usarla con datos reales.

## Estructura

```
server/          API Express + SQLite + Puppeteer
server/seed/     Catálogo inicial
server/data/     Base + uploads + PDFs (persistente)
src/             App React + Vite
public/products/ Fotos originales del catálogo
public/fonts/    Tipografías de la marca
netlify.toml     Configuración del frontend
render.yaml      Blueprint del backend
Dockerfile       Alternativa VPS/Fly/Railway
```

## Atajos de uso en el mayorista

- **Catálogo**: buscá el producto y tocá el interruptor para marcarlo sin stock.
- **Pedidos**: abrí el pedido y tocá el círculo de cada ítem cuando lo agregues al carrito.
- **Agregar a pedido**: desde la ficha del producto.
- **PDF**: generalo al final del día con los precios y stock actualizados.
