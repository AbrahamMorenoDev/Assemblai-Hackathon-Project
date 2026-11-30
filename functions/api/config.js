export async function onRequestGet({ env }) {
  const raw = (env.WHATSAPP_NUMBER || "").replace(/\D/g, "");
  const defaultMsg = encodeURIComponent(
    "Hola, quiero consultar sobre la obra de ejemplo Casa Patio"
  );

  return Response.json(
    {
      whatsappEnabled: Boolean(raw),
      whatsappUrl: raw ? `https://wa.me/${raw}?text=${defaultMsg}` : "",
    },
    { status: 200 }
  );
}
