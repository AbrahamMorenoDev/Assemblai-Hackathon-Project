# Assemblai — Gestión de Obras AEC

Solución web + asistente conversacional para el hackathon **ConstruThon (AECODE)** enfocada en el sector **AEC** (Arquitectura, Ingeniería y Construcción).

> **Aviso de datos:** Las obras precargadas (`Casa Patio`, `Casa en la playa`, `Casa de 2 pisos`, `Edificio pequeño`) usan datos sintéticos de demostración. El ejemplo `Edificio pequeño` contiene 17 personas ficticias y 15 jornadas de muestra en tres semanas. Si una persona crea una cuenta y activa Supabase, las credenciales protegidas y los proyectos que registre se almacenan allí; no se guardan claves privadas en el HTML público ni en este repositorio.

---

## Despliegue

Para Cloud Run, extrae el ZIP y despliega desde la carpeta que contiene `Dockerfile` usando `gcloud run deploy --source .`. El contenedor Node sirve la interfaz y las rutas API en el mismo origen. La guía está en [CLOUD-RUN.md](CLOUD-RUN.md). No subas secretos al ZIP.

La versión también conserva Cloudflare Pages Functions para `/api/auth`, `/api/chat`, `/api/config`, `/api/projects` y `/api/market-search`; su guía está en [CLOUDFLARE.md](CLOUDFLARE.md).

## Guía de prueba rápida

1. Abre la URL asignada a la publicación.
2. Si aparece la intro animada, pulsa desplázate hacia abajo para entrar.
3. En la portada, haz clic en **Ver una obra de ejemplo** o en una tarjeta de muestra, como **Casa Patio** o **Edificio pequeño**, para explorar KPIs, avance de actividades, inventario de materiales y partes diarios. En **Materiales → Precios de materiales**, consulta ofertas de Google Shopping en Ecuador; en **Procesos de obra**, busca guías locales y agrega actividades al plan.
4. La búsqueda de precios requiere el secreto `SERPAPI_API_KEY` configurado en el servidor. Consulta `CLOUDFLARE.md` para Pages y `CLOUD-RUN.md` para Cloud Run; la mediana es referencial y cada oferta debe confirmarse con el proveedor.

## Ramas

- `main`: rama principal de integración.
- `Omar-Backend`: integración backend y ZIP original de Omar (Git no admite espacios en los nombres de ramas).
- `frontend-abraham`: trabajo del frontend y despliegue inicial en Cloudflare.
