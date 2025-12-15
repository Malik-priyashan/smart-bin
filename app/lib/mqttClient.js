// lib/mqttClient.js
export async function startSmartBinClient(onData) {
  const mqtt = await import("mqtt");
  const connect = mqtt.connect ?? mqtt.default?.connect;

  if (!connect) {
    throw new Error("MQTT connect() not found");
  }

  const client = connect("wss://test.mosquitto.org:8081/mqtt", {
    clientId: `smartbin-web-${crypto.randomUUID()}`,
    reconnectPeriod: 3000,
    clean: true,
  });

  client.on("connect", () => {
    console.log("✅ MQTT connected (WebSocket)");
    client.subscribe("smartbin/1/status");
  });

  client.on("message", (_topic, payload) => {
    try {
      const json = JSON.parse(payload.toString());
      console.log("📩 MQTT JSON:", json);
      onData(json);
    } catch (e) {
      console.error("❌ Invalid MQTT JSON", e);
    }
  });

  client.on("error", (err) => {
    console.error("MQTT error", err);
  });

  return () => client.end(true);
}
