# Despliegue de HAI en Cloudflare Pages

Este proyecto es un sitio estático sin paso de compilación y usa Cloudflare Pages Functions para mantener las rutas del backend que consume el frontend:

- `GET /api/config`: genera la URL de WhatsApp usando `WHATSAPP_NUMBER`.
- `POST /api/chat`: envía mensajes al proveedor Groq usando variables de entorno.

## Conectar GitHub

1. En Cloudflare, crea un proyecto de **Workers & Pages → Create application → Pages → Connect to Git**.
2. Conecta `Apolloisq/assemblai-web` y selecciona la rama `frontend-abraham` para la primera publicación.
3. Mantén la raíz del proyecto en `/`. No hace falta comando de build; `wrangler.toml` configura la carpeta de salida como `.`.
4. Guarda la configuración y ejecuta el primer despliegue. Los cambios nuevos en esa rama se publicarán automáticamente.

Para trabajar directamente con archivos de Functions, usa la integración con Git o Wrangler. La carga directa de una carpeta de archivos estáticos no publica el directorio `functions/`.

## Variables de entorno

En **Settings → Variables and Secrets**, agrega las variables para producción y, si vas a probar previews, también para Preview:

- `GROQ_API_KEY`: secreto requerido por el chat. Cárgalo como secret; no lo escribas en el repositorio ni en el código del navegador.
- `GROQ_MODEL`: opcional; modelo Groq que debe usar el chat. Si no se configura, se aplica el valor por defecto de la función.
- `WHATSAPP_NUMBER`: opcional; número de WhatsApp con código de país, solo dígitos. Sin este valor, `/api/config` devuelve `whatsappEnabled: false` y `whatsappUrl: ""`.

Después de modificar variables, vuelve a desplegar para que la versión publicada las use. No hay que cambiar las llamadas del frontend: siguen siendo rutas relativas `/api/chat` y `/api/config`.

## Rama de trabajo

La publicación inicial se configura desde `frontend-abraham`. La rama `backend-omar` y `main` quedan fuera de estos cambios. Cuando se integren las ramas, se podrá cambiar la rama de producción de Pages a `main`.
