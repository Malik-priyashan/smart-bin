"use client";

import { useEffect, useState, useRef } from "react";
import { Line } from "react-chartjs-2";
import { startSmartBinClient } from "@/lib/mqttClient";
import {
  Chart as ChartJS,
  LineElement,
  CategoryScale,
  LinearScale,
  PointElement,
  Tooltip,
  Legend,
} from "chart.js";

ChartJS.register(
  LineElement,
  CategoryScale,
  LinearScale,
  PointElement,
  Tooltip,
  Legend
);

export default function Dashboard() {
  const started = useRef(false);
  const STORAGE_KEY = "smartbin-dashboard";

  const [data, setData] = useState(null);
  const [history, setHistory] = useState({
    t: [],
    level: [],
    temp: [],
    hum: [],
  });

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) return;

      const parsed = JSON.parse(saved);
      if (parsed.data) setData(parsed.data);
      if (parsed.history) setHistory(parsed.history);
    } catch (err) {
      console.error("Failed to load cached dashboard state", err);
    }
  }, []);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    let stop;

    startSmartBinClient((msg) => {
      setData(msg);

      setHistory((h) => {
        const next = {
          t: [...h.t, new Date().toLocaleTimeString()].slice(-20),
          level: [...h.level, msg.fill_percent].slice(-20),
          temp: [...h.temp, msg.temperature].slice(-20),
          hum: [...h.hum, msg.humidity].slice(-20),
        };

        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify({ data: msg, history: next }));
        } catch (err) {
          console.error("Failed to persist dashboard state", err);
        }

        return next;
      });
    }).then((cleanup) => (stop = cleanup));

    return () => stop && stop();
  }, []);

  const handleReset = () => {
    setData(null);
    setHistory({ t: [], level: [], temp: [], hum: [] });
    localStorage.removeItem(STORAGE_KEY);
  };

  if (!data) {
    return <p className="p-6">Waiting for MQTT data...</p>;
  }

  return (
    <main className="p-6 bg-gray-100 min-h-screen">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-6">
        <h1 className="text-3xl font-bold">🗑 Smart Bin Dashboard</h1>
        <button
          onClick={handleReset}
          className="self-start rounded-lg bg-red-500 px-4 py-2 text-white shadow hover:bg-red-600 transition"
        >
          Reset data
        </button>
      </div>

      {/* STATUS CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4 mb-6">
        <Card title="Fill Level" value={`${data.fill_percent.toFixed(1)} %`} />
        <Card title="Distance" value={`${data.distance_cm} cm`} />
        <Card title="Temperature" value={`${data.temperature} °C`} />
        <Card title="Humidity" value={`${data.humidity} %`} />

        <div
          className={`rounded-xl p-4 text-center font-bold ${
            data.alert ? "bg-red-200 text-red-700" : "bg-green-200 text-green-700"
          }`}
        >
          Status
          <p className="text-xl mt-2">
            {data.alert ? "BIN FULL 🚨" : "NORMAL ✅"}
          </p>
        </div>
      </div>

      {/* CHARTS */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Chart title="Fill Level (%)" labels={history.t} data={history.level} />
        <Chart title="Temperature (°C)" labels={history.t} data={history.temp} />
        <Chart title="Humidity (%)" labels={history.t} data={history.hum} />
      </div>

      {/* RAW JSON */}
      <pre className="mt-6 bg-black text-green-400 p-4 rounded">
        {JSON.stringify(data, null, 2)}
      </pre>
    </main>
  );
}

function Card({ title, value }) {
  return (
    <div className="bg-white rounded-xl shadow p-4 text-center">
      <p className="text-gray-500">{title}</p>
      <p className="text-2xl font-bold">{value}</p>
    </div>
  );
}

function Chart({ title, labels, data }) {
  return (
    <div className="bg-white rounded-xl shadow p-4">
      <h3 className="text-center font-semibold mb-2">{title}</h3>
      <Line
        data={{
          labels,
          datasets: [{ label: title, data, borderColor: "#2563eb" }],
        }}
      />
    </div>
  );
}
