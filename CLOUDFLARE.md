# Despliegue de Assemblai en Cloudflare Pages

Este proyecto es un sitio estático sin paso de compilación y usa Cloudflare Pages Functions para mantener las rutas del backend que consume el frontend:

- `GET /api/config`: genera la URL de WhatsApp usando `WHATSAPP_NUMBER`.
- `POST /api/chat`: envía mensajes al proveedor Groq usando variables de entorno.
- `GET/POST/DELETE /api/auth`: registro, inicio/cierre de sesión y cookie firmada.
- `GET/POST /api/projects`: consulta y sincronización de obras de la cuenta activa.

## Conectar GitHub

1. En Cloudflare, crea un proyecto de **Workers & Pages → Create application → Pages → Connect to Git**.
2. Conecta `AbrahamMorenoDev/Assemblai-Hackathon-Project` y selecciona la rama que vayas a publicar.
3. Mantén la raíz del proyecto en `/`, usa `npm run build` como comando de build y `dist` como carpeta de salida. `wrangler.toml` también declara `dist`; Pages Functions se mantienen en `functions/` en la raíz. El build incluye jsPDF y AutoTable localmente para producir los libros de obra sin depender de CDN.
4. Guarda la configuración y ejecuta el primer despliegue. Los cambios nuevos en esa rama se publicarán automáticamente.

Para trabajar directamente con archivos de Functions, usa la integración con Git o Wrangler. La carga directa de una carpeta de archivos estáticos no publica el directorio `functions/`.

## Variables de entorno

En **Settings → Variables and Secrets**, agrega las variables para producción y, si vas a probar previews, también para Preview:

- `GROQ_API_KEY`: secreto requerido por el chat. Cárgalo como secret; no lo escribas en el repositorio ni en el código del navegador.
- `GROQ_MODEL`: opcional; modelo Groq que debe usar el chat. Si no se configura, se aplica el valor por defecto de la función.
- `WHATSAPP_NUMBER`: opcional; número de WhatsApp con código de país, solo dígitos. Sin este valor, `/api/config` devuelve `whatsappEnabled: false` y `whatsappUrl: ""`.
- `SUPABASE_URL`: URL del proyecto Supabase.
- `SUPABASE_SERVICE_ROLE_KEY`: secreto de servidor requerido para cuentas y proyectos; no uses la clave `anon`/`publishable`.
- `SESSION_SECRET`: secreto aleatorio estable de al menos 32 caracteres para firmar sesiones.

Configura secretos solo en el servidor. Después de modificar variables, vuelve a desplegar para que la versión publicada las use. El esquema de Supabase está documentado en `supabase/schema.sql`.

## Libro de obra y gastos diarios

Antes de sincronizar los nuevos campos del libro de obra, aplica/revisa `supabase/schema.sql` en Supabase. Añade fecha estimada de fin, cliente, contratista, director, personal y `daily_reports.cost_breakdown`. Los proyectos existentes conservan valores vacíos por defecto; los partes antiguos se muestran en el PDF como gasto registrado sin desglose. El PDF se genera en el navegador con los datos guardados de la obra y no se sube a un servicio externo.

## Rama de trabajo

La rama `frontend-abraham` conserva la línea de trabajo visual. `Omar-Backend` integra frontend y backend; `main` es la rama de consolidación.
