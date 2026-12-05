# Publicar Assemblai en Cloud Run

El paquete incluye un servidor HTTP pequeño en Node.js y un `Dockerfile`; no necesita dependencias npm externas. Sirve los archivos estáticos actuales y adapta las Pages Functions a `/api/auth`, `/api/chat`, `/api/config`, `/api/projects` y `/api/market-search`.

## Preparar la base

1. En Supabase, revisa las tablas actuales y aplica `supabase/schema.sql`. Incluye migraciones idempotentes para fecha estimada de fin, cliente, contratista, director, personal asignado y desglose de costo de cada parte diario.
2. Guarda `SUPABASE_SERVICE_ROLE_KEY`, `SESSION_SECRET`, `GROQ_API_KEY` y `SERPAPI_API_KEY` en Secret Manager. El `.env.example` solo contiene marcadores y no valores reales.
3. Configura `SUPABASE_URL`, `GROQ_MODEL` y, si corresponde, `WHATSAPP_NUMBER` como variables del servicio.

`SESSION_SECRET` debe tener al menos 32 caracteres y mantenerse estable entre revisiones para que las sesiones existentes sigan siendo válidas. La cuenta de servicio de Supabase es de servidor y nunca debe copiarse al navegador.

## Desplegar desde el código fuente

Extrae el ZIP y, desde la carpeta que contiene `Dockerfile`, ejecuta:

```bash
gcloud run deploy assemblai \
  --source . \
  --region REGION \
  --allow-unauthenticated \
  --set-env-vars SUPABASE_URL=https://YOUR_PROJECT.supabase.co,GROQ_MODEL=openai/gpt-oss-20b \
  --set-secrets SUPABASE_SERVICE_ROLE_KEY=SUPABASE_SERVICE_ROLE_KEY:latest,SESSION_SECRET=ASSEMBLAI_SESSION_SECRET:latest,GROQ_API_KEY=GROQ_API_KEY:latest,SERPAPI_API_KEY=SERPAPI_API_KEY:latest
```

Sustituye `REGION`, `YOUR_PROJECT` y los nombres de secretos por los de tu proyecto. `--allow-unauthenticated` deja pública la página para que el usuario pueda crear una cuenta; los endpoints de datos exigen una sesión válida.

Cloud Run entrega `PORT` al contenedor. `server.mjs` escucha en `0.0.0.0` usando ese valor, con 8080 como valor local predeterminado. El ZIP es el código fuente: extraerlo es el primer paso; el despliegue se ejecuta desde la carpeta extraída o desde la raíz del repositorio.

El botón principal del resumen genera el libro de obra semanal o mensual como PDF local en el navegador. Los partes anteriores al nuevo desglose conservan su total y se identifican en el informe como gasto sin detalle. La estimación diaria se calcula con cantidades consumidas, precios unitarios guardados y tarifa laboral diaria por persona proporcional a las horas registradas; la persona responsable revisa y confirma antes de guardar.

El buscador de precios usa Google Shopping mediante SerpApi. Configura `SERPAPI_API_KEY` en Secret Manager; la mediana y las ofertas son orientativas y deben verificarse con cada proveedor.

## Ejecución local opcional

Con Node.js 22 y los valores de entorno configurados, ejecuta `npm ci`, `npm run build` y `npm start`. Abre `http://localhost:8080`. Sin Supabase y Groq configurados, la interfaz se sirve, pero las cuentas, sincronización y chat mostrarán que el servicio requiere configuración.
