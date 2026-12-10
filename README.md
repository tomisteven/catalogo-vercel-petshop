# Poroto Mayorista

Sistema interno para el catálogo mayorista de **Poroto Petshop**: productos, precios, stock, pedidos y catálogo imprimible.

**100% Vercel:** frontend + API serverless + Vercel Blob privado. No usa Render, Netlify, SQLite local ni Chrome en el servidor. El PDF se genera desde el navegador con **Imprimir → Guardar como PDF**.

## Qué incluye

- **Catálogo mobile-first** con los 797 productos del catálogo original (se excluyeron los que no tenían foto).
- Búsqueda, filtros por categoría y por stock.
- **Marcar stock** con un interruptor. Los productos sin stock quedan tachados.
- **Editar producto**: nombre, código, categoría, precio, stock y foto.
- **Alta de productos** con foto comprimida en el navegador.
- **Pedidos**: crear, agregar productos/cantidades, notas y checklist para tachar lo que ya pusiste en el carrito.
- **Catálogo PDF local**: portada, índice, categorías, fotos, precios, stock y contactos en A4. Se abre en el navegador y se guarda como PDF.
- **Ajustes** de marca, Instagram, WhatsApp, edición y texto de portada.
- **PIN de acceso** opcional para que la app no quede abierta.
- **Copia de seguridad** JSON.

## Arquitectura

```
Vercel
├── Frontend estático (Vite/React)
├── API serverless (api/[...path].js)
└── Vercel Blob privado
    ├── poroto/state.json   → productos, pedidos, stock y ajustes
    └── uploads/...         → fotos subidas desde la app
```

- Las fotos del catálogo original son estáticas (`public/products`).
- Las fotos nuevas se guardan en Blob privado y se sirven con `/api/image` (con sesión).
- El PDF se genera localmente en el navegador, sin Chrome en Vercel.

## Deploy en Vercel

### 1. GitHub

El proyecto ya está inicializado como repo Git. Creá un repositorio vacío y subilo:

```bash
git remote add origin https://github.com/TU-USUARIO/poroto-mayorista.git
git push -u origin main
```

### 2. Importar en Vercel

1. [Vercel](https://vercel.com) → **Add New** → **Project** → importá el repo.
2. `vercel.json` ya define build (`npm run build`) y salida (`dist`).
3. Vercel detecta las funciones de `api/`.

### 3. Crear el Blob store privado

1. En el proyecto de Vercel: **Storage** → **Create** → **Blob**.
2. Nombre: `poroto-data`.
3. Acceso: **Private**.
4. Conectalo al proyecto para **Production** y **Preview** (y Development si vas a usar `vercel dev`).
5. Vercel agrega `BLOB_STORE_ID` y usa OIDC automáticamente. **No necesitás pegar tokens.**

### 4. Variables de entorno

En **Settings → Environment Variables**:

| Variable | Valor |
|---|---|
| `APP_PIN` | Un PIN de 4–8 dígitos para entrar (ej. `2468`). |
| `AUTH_SECRET` | Un string largo y aleatorio para firmar la sesión. |

`APP_PIN` es opcional, pero **sin PIN cualquiera con la URL puede editar**. `AUTH_SECRET` también conviene definirlo.

### 5. Deploy

Deploy. La primera visita crea `poroto/state.json` y carga los 797 productos. Entrá con el PIN.

> Si venías de la versión Netlify/Render, **borrá `VITE_API_BASE`** de las variables de entorno: ahora la API es la misma URL de Vercel.
>
> La base de Vercel arranca desde el catálogo semilla; los datos de una versión local anterior no se migran automáticamente.

## Generar el PDF (local)

1. En la app → **PDF** → **Abrir catálogo para guardar PDF**.
2. Esperá que carguen las fotos.
3. Tocá **Imprimir / Guardar PDF**.
4. En Chrome/Edge elegí **Guardar como PDF**. En el celular: **Compartir → Imprimir**.

El catálogo tiene 100 páginas A4. Podés incluir o excluir productos sin stock desde el visor antes de imprimir.

## Desarrollo local

```bash
npm install
npm run dev
```

- App: `http://localhost:5173`
- API local: `http://localhost:3100`

Sin Blob configurado, la API usa un archivo local en `server/data/vercel/` (no se sube al repo). Es solo para desarrollo.

Producción local:

```bash
npm run build
npm start
```

Abre `http://localhost:3100`.

En Windows también podés usar **`Iniciar Poroto.bat`**.

## Datos y respaldo

- Nube: Vercel Blob privado, `poroto/state.json`.
- Local: `server/data/vercel/state.json`.
- Fotos subidas: `uploads/...` en el Blob privado.
- **Ajustes → Copia de seguridad** descarga el JSON de productos/pedidos.
- Para reiniciar el catálogo en Vercel: borrá el blob `poroto/state.json` desde el dashboard; la próxima visita lo vuelve a sembrar.

## Seguridad

- La app usa un PIN y cookie HttpOnly firmada.
- No hay rate limiting en el login; usá un PIN no trivial y `AUTH_SECRET` largo.
- La API y las fotos privadas requieren sesión.
- No compartas el `AUTH_SECRET` ni el `APP_PIN`.

## Estructura

```
api/[...path].js     API serverless (productos, pedidos, ajustes, imágenes)
lib/vercelStore.js   Estado en Blob privado + fallback local + auth
src/                 App React/Vite
src/pages/PrintCatalogPage.tsx  Catálogo A4 para imprimir
public/products/     Fotos originales del catálogo
public/fonts/        Tipografías de la marca
vercel.json          Build, SPA y configuración de Vercel
dev/vercel-server.js Runner local que emula Vercel Functions
```

## Notas

- Vercel Hobby es para uso personal; para un negocio, revisá el plan Pro.
- Vercel Blob tiene costos según almacenamiento/operaciones; el catálogo base son ~17 MB de fotos estáticas y el estado ronda los cientos de KB.
- El PDF no se guarda en el servidor: se genera en tu dispositivo.
