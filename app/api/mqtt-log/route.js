export async function POST(request) {
  try {
    const { data } = await request.json();
    console.log("[MQTT->server]", JSON.stringify(data));
    return new Response("ok", { status: 200 });
  } catch (err) {
    console.error("[MQTT->server] bad payload", err);
    return new Response("bad request", { status: 400 });
  }
}
