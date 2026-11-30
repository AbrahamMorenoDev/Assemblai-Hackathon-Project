# HAI — Planificación y Seguimiento de Obras AEC

Solución web + asistente conversacional para el hackathon **ConstruThon (AECODE)** enfocada en el sector **AEC** (Arquitectura, Ingeniería y Construcción).

> **Aviso de privacidad y datos sintéticos (Art. 2.7 y 7.5):** Todo el contenido precargado (`Casa Patio`, `Casa en la playa`, `Casa de 2 pisos`, `Edificio pequeño`) utiliza **exclusivamente datos ficticios/sintéticos** de demostración. No se almacenan datos personales, credenciales, ni información real de empresas o clientes en este repositorio.

---

## Despliegue

La guía para publicar en Cloudflare Pages está en [CLOUDFLARE.md](CLOUDFLARE.md). El frontend se publica desde `frontend-abraham`; las funciones de Pages mantienen los endpoints `/api/chat` y `/api/config`. Configura los secretos de Cloudflare antes de probar el asistente.

## Guía de prueba rápida

1. Abre la URL que Cloudflare Pages asigne al proyecto después del primer despliegue.
2. Si aparece la intro animada, pulsa **Saltar animación** o **Entrar a HAI**.
3. En la portada, haz clic en **Ver una obra de ejemplo** o en una tarjeta de muestra, como **Casa Patio** o **Edificio pequeño**, para explorar KPIs, avance de actividades, inventario de materiales y partes diarios.

## Ramas

- `main`: rama principal de integración.
- `backend-omar`: trabajo de backend de Omar.
- `frontend-abraham`: trabajo del frontend y despliegue inicial en Cloudflare.
