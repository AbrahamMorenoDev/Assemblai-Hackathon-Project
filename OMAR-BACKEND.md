# Integración del trabajo de Omar

## Aporte recibido

El archivo original está conservado sin modificar en `omar-backend/Assemblai-Hai-Cloudflare-Full Omar Cambios.zip`. Incluye una interfaz anterior de HAI, funciones Cloudflare para autenticación y proyectos, chat/configuración de Groq y WhatsApp, archivos de despliegue de Cloudflare/Netlify y su documentación.

Se incorporaron a la interfaz actual de Assemblai el registro e inicio de sesión, el código de vinculación y la sincronización de proyectos, materiales, actividades y partes diarios. Se conservaron la portada, la animación, el carrusel de frases, el tablero y el diseño responsive actuales. El HTML antiguo de Omar se guarda en el ZIP original, no sustituye el frontend actual.

Las rutas disponibles son `GET/POST/DELETE /api/auth`, `GET/POST /api/projects`, `POST /api/chat` y `GET /api/config`. El código de sesión se muestra para la vinculación posterior con el bot. El ZIP recibido no contiene el servicio Node/Baileys del bot de WhatsApp; contiene la configuración del enlace y el chat web.

## Cambios de seguridad al integrar

- La sesión se firma en el servidor y se entrega como cookie `HttpOnly`, `SameSite=Lax` y `Secure` en producción; no se guarda el token de sesión en `localStorage`.
- La API de proyectos identifica al propietario desde la cookie verificada, no desde `username`, `user_id` o `session_code` enviados por el navegador.
- El servidor exige `SUPABASE_SERVICE_ROLE_KEY`; la clave de servicio solo vive en el entorno de Cloud Run. Se eliminó del frontend el acceso directo a Supabase que aparecía en la página vieja.
- Las contraseñas nuevas usan PBKDF2-HMAC-SHA-256 con sal aleatoria. Las contraseñas SHA-256 creadas por el ZIP original se migran después de un inicio válido.
- El usuario de registro debe usar una contraseña de al menos 8 caracteres; las obras de muestra no se guardan en la cuenta.

## Base de datos

`supabase/schema.sql` documenta las tablas necesarias. Antes de aplicarlo a un proyecto Supabase existente, comprueba sus columnas, restricciones y políticas actuales para evitar cambios incompatibles. El backend depende de `app_users`, `projects`, `project_activities`, `project_materials` y `daily_reports`.

## Variables necesarias para Cloud Run

- `SUPABASE_URL`: URL del proyecto.
- `SUPABASE_SERVICE_ROLE_KEY`: secreto de servidor; no usar la clave `anon`/`publishable`.
- `SESSION_SECRET`: secreto aleatorio estable de al menos 32 caracteres.
- `GROQ_API_KEY`: secreto para el chat web.
- `GROQ_MODEL`: opcional; por defecto `openai/gpt-oss-20b`.
- `WHATSAPP_NUMBER`: opcional, solo dígitos con código internacional.

Hay una plantilla sin credenciales en `.env.example`. No pongas valores reales en Git ni en el ZIP.

## Ejecución en Cloud Run

El proyecto incluye `Dockerfile`, `package.json` y `server.mjs`. El contenedor sirve los archivos estáticos y adapta las Pages Functions a las mismas rutas HTTP. Escucha en `0.0.0.0:$PORT` (8080 por defecto). Para desplegar el código fuente, extrae el ZIP y despliega desde la carpeta extraída; el ZIP es el paquete fuente, no una imagen de contenedor.

Cloud Run no se publicó desde esta sesión. La rama de backend integra `frontend-abraham` con este aporte y conserva el ZIP original para revisión.
