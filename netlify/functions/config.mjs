export default async (req) => {
  if (req.method !== "GET") {
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  }

  const raw = (process.env.WHATSAPP_NUMBER || "").replace(/\D/g, "");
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
};
