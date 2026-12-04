# Publicar Assemblai en Cloud Run

El paquete incluye un servidor HTTP pequeño en Node.js y un `Dockerfile`; no necesita dependencias npm externas. Sirve los archivos estáticos actuales y adapta las Pages Functions a `/api/auth`, `/api/chat`, `/api/config` y `/api/projects`.

## Preparar la base

1. En Supabase, revisa las tablas actuales antes de ejecutar `supabase/schema.sql`. La migración crea el esquema de referencia para usuarios, obras, actividades, materiales y partes diarios.
2. Guarda `SUPABASE_SERVICE_ROLE_KEY`, `SESSION_SECRET` y `GROQ_API_KEY` en Secret Manager. El `.env.example` solo contiene marcadores y no valores reales.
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
  --set-secrets SUPABASE_SERVICE_ROLE_KEY=SUPABASE_SERVICE_ROLE_KEY:latest,SESSION_SECRET=ASSEMBLAI_SESSION_SECRET:latest,GROQ_API_KEY=GROQ_API_KEY:latest
```

Sustituye `REGION`, `YOUR_PROJECT` y los nombres de secretos por los de tu proyecto. `--allow-unauthenticated` deja pública la página para que el usuario pueda crear una cuenta; los endpoints de datos exigen una sesión válida.

Cloud Run entrega `PORT` al contenedor. `server.mjs` escucha en `0.0.0.0` usando ese valor, con 8080 como valor local predeterminado. El ZIP es el código fuente: extraerlo es el primer paso; el despliegue se ejecuta desde la carpeta extraída o desde la raíz del repositorio.

## Ejecución local opcional

Con Node.js 22 y los valores de entorno configurados, inicia el servidor con `npm start`. Abre `http://localhost:8080`. Sin Supabase y Groq configurados, la interfaz se sirve, pero las cuentas, sincronización y chat mostrarán que el servicio requiere configuración.
