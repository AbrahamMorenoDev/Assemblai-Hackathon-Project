# Despliegue de Assemblai en Cloudflare Pages

Este proyecto compila sus recursos estáticos con `npm run build` y usa Cloudflare Pages Functions para las rutas del backend que consume el frontend:

- `GET /api/config`: genera la URL de WhatsApp usando `WHATSAPP_NUMBER`.
- `POST /api/chat`: envía mensajes al proveedor Groq usando variables de entorno.
- `GET/POST/DELETE /api/auth`: registro, inicio/cierre de sesión y cookie firmada.
- `GET/POST /api/projects`: consulta y sincronización de obras de la cuenta activa.
- `GET /api/market-search`: consulta resultados de Google Shopping a través de SerpApi para el país y ciudad seleccionados; la disponibilidad depende de la cobertura de la región.
- `GET /api/market-search-usage`: muestra el uso de búsquedas gratuito de la cuenta conectada.
- `GET /api/exchange-rate`: obtiene una tasa de referencia entre monedas desde Frankfurter para adaptar los resultados y guardar el precio en la moneda del proyecto.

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
- `SERPAPI_API_KEY`: secreto del servidor para el buscador de precios. Crea una clave en SerpApi y agrégala en producción y Preview si vas a probar ambos ambientes. No la añadas al ZIP ni al código del navegador.

Configura secretos solo en el servidor. Después de modificar variables, vuelve a desplegar para que la versión publicada las use. El esquema de Supabase está documentado en `supabase/schema.sql`.

## Búsquedas de materiales y países compatibles

El buscador requiere iniciar sesión y permite hasta 20 consultas exitosas por cuenta. La cuota se reserva y valida en el servidor; una consulta rechazada por SerpApi se devuelve al contador. Para activarla, aplica una vez `supabase/material-search-quota.sql` desde Supabase → SQL Editor. La Function devuelve un aviso explícito mientras falte esta migración. La cuota es acumulada por cuenta y no se reinicia automáticamente.

El selector usa únicamente códigos de país admitidos por SerpApi para Google Shopping. Ecuador no está disponible en esa lista; para una referencia cercana el selector inicial usa Colombia. Los resultados se ordenan por similitud con el material, y la mediana/rango se calculan con hasta ocho títulos coincidentes. La confianza depende del número y similitud de las ofertas; compara siempre la tienda, presentación y condiciones antes de usar el valor.

La conversión de divisas ofrece monedas publicadas por Frankfurter. Si una moneda local no está disponible en su catálogo de tasas, selecciona otra moneda compatible, por ejemplo USD o EUR.

El buscador permite elegir un país de referencia y una moneda de visualización en Materiales y durante el registro. El usuario pulsa **Adaptar precios** para convertir las ofertas; las tasas de referencia vienen de Frankfurter y muestran su fecha. Las cotizaciones no son tasas de caja ni precios finales. Al agregar una oferta al material, el valor se convierte a la moneda elegida para la obra. La búsqueda presenta hasta 30 ofertas con precio numérico y calcula su mediana. La cobertura depende de Google Shopping y de los comercios indexados para la ubicación seleccionada; presentación, IVA, transporte y stock pueden variar. Revisa cada tienda antes de comprar. `SERPAPI_API_KEY` es necesario para la búsqueda; la conversión no requiere otra clave.

**Despliegue con Functions:** el ZIP de solo `dist/` sirve la interfaz estática, pero no contiene los endpoints. El arrastrar y soltar en el dashboard no compila Pages Functions. Para desplegar el proyecto completo, extrae el ZIP de Pages y usa la integración Git o Wrangler desde la carpeta raíz, conservando `functions/` junto a `dist/` (por ejemplo, `npx wrangler pages deploy dist --project-name NOMBRE_DEL_PROYECTO`).

## Libro de obra y gastos diarios

Antes de sincronizar los nuevos campos del libro de obra, aplica/revisa `supabase/schema.sql` en Supabase. Añade fecha estimada de fin, cliente, contratista, director, personal y `daily_reports.cost_breakdown`. Los proyectos existentes conservan valores vacíos por defecto; los partes antiguos se muestran en el PDF como gasto registrado sin desglose. El PDF se genera en el navegador con los datos guardados de la obra y no se sube a un servicio externo.

## Rama de trabajo

La rama `frontend-abraham` conserva la línea de trabajo visual. `Omar-Backend` integra frontend y backend; `main` es la rama de consolidación.
