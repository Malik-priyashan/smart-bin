"use client";

import { useEffect, useState } from "react";
import { Line } from "react-chartjs-2";
import { startSmartBinClient } from "../lib/mqttClient";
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

const LOCATION = {
  name: "University of Moratuwa, Sri Lanka",
  lat: 6.7951,
  lng: 79.9001,
  embedSrc:
    "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3960.364965707712!2d79.89751157619084!3d6.795127893211353!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x3ae25bcd41200c8f%3A0x5c70ac49d64be79c!2sUniversity%20of%20Moratuwa!5e0!3m2!1sen!2slk!4v1700038400000!5m2!1sen!2slk",
};

const toNumberOrNull = (value) => {
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
};

const chartOptions = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: { display: false },
    tooltip: {
      backgroundColor: "rgba(15, 23, 42, 0.9)",
      borderColor: "rgba(255, 255, 255, 0.1)",
      borderWidth: 1,
      padding: 10,
      titleColor: "#e2e8f0",
      bodyColor: "#cbd5e1",
      cornerRadius: 12,
    },
  },
  scales: {
    x: {
      ticks: { color: "#cbd5e1", maxRotation: 0 },
      grid: { color: "rgba(255, 255, 255, 0.06)" },
    },
    y: {
      ticks: { color: "#cbd5e1" },
      grid: { color: "rgba(255, 255, 255, 0.06)" },
    },
  },
};

export default function SmartBinDashboard() {
  const STORAGE_KEY = "smartbin-dashboard";

  const [level, setLevel] = useState(0);
  const [temperature, setTemperature] = useState(0);
  const [humidity, setHumidity] = useState(0);
  const [alert, setAlert] = useState(false);
  const [lastPayload, setLastPayload] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);

  const [history, setHistory] = useState({
    time: [],
    level: [],
    temperature: [],
    humidity: [],
  });

  useEffect(() => {
    try {
      const cached = localStorage.getItem(STORAGE_KEY);
      if (!cached) return;

      const parsed = JSON.parse(cached);
      if (parsed.snapshot) {
        setLevel(parsed.snapshot.level ?? 0);
        setTemperature(parsed.snapshot.temperature ?? 0);
        setHumidity(parsed.snapshot.humidity ?? 0);
        setAlert(parsed.snapshot.alert ?? false);
        setLastPayload(parsed.snapshot.lastPayload ?? null);
        setLastUpdated(parsed.snapshot.lastUpdated ?? null);
      }
      if (parsed.history) {
        setHistory(parsed.history);
      }
    } catch (err) {
      console.error("Failed to restore cached dashboard state", err);
    }
  }, []);

  useEffect(() => {
    let stop;

    startSmartBinClient((data) => {
      const levelValue = Number(data.fill_percent ?? data.level ?? 0);
      const tempValue = Number(data.temperature ?? 0);
      const humidityValue = Number(data.humidity ?? 0);
      const alertValue = levelValue >= 80;

      const timeLabel = new Date().toLocaleTimeString();

      setLastPayload(data);
      setLastUpdated(timeLabel);

      setLevel(levelValue);
      setTemperature(tempValue);
      setHumidity(humidityValue);
      setAlert(alertValue);

      setHistory((prev) => {
        const nextHistory = {
          time: [...prev.time, timeLabel].slice(-20),
          level: [...prev.level, levelValue].slice(-20),
          temperature: [...prev.temperature, tempValue].slice(-20),
          humidity: [...prev.humidity, humidityValue].slice(-20),
        };

        try {
          localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify({
              history: nextHistory,
              snapshot: {
                level: levelValue,
                temperature: tempValue,
                humidity: humidityValue,
                alert: alertValue,
                lastPayload: data,
                lastUpdated: timeLabel,
              },
            })
          );
        } catch (err) {
          console.error("Failed to persist dashboard state", err);
        }

        return nextHistory;
      });
    })
      .then((cleanup) => {
        stop = cleanup;
      })
      .catch((err) => {
        console.error("MQTT client failed to start", err);
      });

    return () => {
      if (stop) stop();
    };
  }, []);

  const handleReset = () => {
    setLevel(0);
    setTemperature(0);
    setHumidity(0);
    setAlert(false);
    setLastPayload(null);
    setLastUpdated(null);
    setHistory({ time: [], level: [], temperature: [], humidity: [] });
    localStorage.removeItem(STORAGE_KEY);
  };

  const chartData = (label, data, color) => ({
    labels: history.time,
    datasets: [
      {
        label,
        data,
        borderColor: color,
        backgroundColor: `${color}33`,
        fill: true,
        tension: 0.4,
        pointRadius: 0,
      },
    ],
  });

  const latitude = toNumberOrNull(lastPayload?.latitude ?? lastPayload?.lat);
  const longitude = toNumberOrNull(lastPayload?.longitude ?? lastPayload?.lng);
  const hasCoords = latitude !== null && longitude !== null;
  const hasLiveData = Boolean(lastPayload);

  const cards = [
    {
      title: "Fill Level",
      value: `${level.toFixed(1)}%`,
      hint: "Live capacity",
    },
    {
      title: "Distance",
      value: `${lastPayload?.distance_cm ?? "--"} cm`,
      hint: "Ultrasonic reading",
    },
    {
      title: "Temperature",
      value: `${temperature.toFixed(1)} °C`,
      hint: "Ambient",
    },
    {
      title: "Humidity",
      value: `${humidity.toFixed(1)} %`,
      hint: "Air moisture",
    },
    {
      title: "Latitude",
      value: hasCoords ? latitude.toFixed(6) : "--",
      hint: "From MQTT payload",
    },
    {
      title: "Longitude",
      value: hasCoords ? longitude.toFixed(6) : "--",
      hint: "From MQTT payload",
    },
  ];

  return (
    <main className="min-h-screen bg-slate-950 text-slate-50">
      <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-10 lg:px-6 lg:py-12">
        <header className="flex flex-col gap-4 rounded-2xl border border-white/5 bg-slate-900/70 p-6 backdrop-blur lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.25em] text-cyan-100/70">
              Smart Bin
            </p>
            <h1 className="mt-2 text-3xl font-semibold sm:text-4xl">Smart Bin</h1>
            <p className="mt-2 text-slate-300">Live metrics from your bin.</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <StatusPill active={!alert} />
            <div className="rounded-full border border-white/5 bg-slate-900 px-4 py-3 text-sm shadow-lg shadow-black/30">
              <p className="text-slate-400">Last update</p>
              <p className="font-semibold text-slate-100">
                {lastUpdated ?? "Waiting..."}
              </p>
            </div>
            <button
              onClick={handleReset}
              className="rounded-full border border-red-500/40 bg-red-500/20 px-4 py-2 text-sm font-semibold text-red-100 shadow-md shadow-black/30 transition hover:border-red-400/60 hover:bg-red-500/30"
            >
              Reset data
            </button>
          </div>
        </header>

        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {cards.map((card) => (
            <Card key={card.title} {...card} />
          ))}
          <div
            className={`relative overflow-hidden rounded-2xl border p-5 shadow-lg shadow-black/30 backdrop-blur-lg ${
              hasLiveData
                ? alert
                  ? "border-red-500/30 bg-red-500/10"
                  : "border-emerald-400/30 bg-emerald-500/10"
                : "border-white/10 bg-slate-900/70"
            }`}
          >
            <div className="relative flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-200/80">Status</p>
                <p className="text-2xl font-semibold">
                  {hasLiveData ? (alert ? "Bin Full" : "Normal") : "No status"}
                </p>
                <p className="text-xs text-slate-200/70">
                  {hasLiveData
                    ? alert
                      ? "Dispatch team to empty the bin."
                      : "All metrics are within normal range."
                    : "Status unavailable. Waiting for live data."}
                </p>
              </div>
              {hasLiveData ? (
                <span
                  className={`rounded-full px-3 py-1 text-sm font-semibold ${
                    alert
                      ? "bg-red-500/20 text-red-100"
                      : "bg-emerald-500/20 text-emerald-100"
                  }`}
                >
                  {alert ? "Alert" : "Good"}
                </span>
              ) : (
                <span className="rounded-full bg-slate-800 px-3 py-1 text-sm font-semibold text-slate-200/80">
                  —
                </span>
              )}
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <ChartCard
            title="Fill Level"
            subtitle="Trend over time"
          >
            <div className="h-64">
              <Line
                options={chartOptions}
                data={chartData("Fill Level (%)", history.level, "#22d3ee")}
              />
            </div>
          </ChartCard>

          <ChartCard
            title="Temperature"
            subtitle="Ambient reading"
          >
            <div className="h-64">
              <Line
                options={chartOptions}
                data={chartData(
                  "Temperature (°C)",
                  history.temperature,
                  "#fb923c"
                )}
              />
            </div>
          </ChartCard>

          <ChartCard
            title="Humidity"
            subtitle="Moisture levels"
          >
            <div className="h-64">
              <Line
                options={chartOptions}
                data={chartData("Humidity (%)", history.humidity, "#60a5fa")}
              />
            </div>
          </ChartCard>
        </section>

        <section className="grid grid-cols-1 gap-4 xl:grid-cols-3">
          <LocationMap mapReady={hasLiveData} />
          <div className="rounded-2xl border border-white/5 bg-slate-900/70 p-5 shadow-lg shadow-black/30 backdrop-blur-lg">
            <p className="text-xs uppercase tracking-[0.2em] text-slate-300/80">
              Live location
            </p>
            <h3 className="mt-2 text-xl font-semibold text-white">
              {hasLiveData ? LOCATION.name : "Awaiting live location"}
            </h3>
            <p className="mt-2 text-sm text-slate-300">
              The map display the real-time location of the dustbin, updated continuously using live GPS data received from the GPS sensor mounted on the bin.
            </p>
            {/* <div className="mt-4 grid grid-cols-2 gap-3 text-sm text-slate-200">
              <div>
                <p className="text-slate-400">Latitude</p>
                <p className="font-semibold">{LOCATION.lat}</p>
              </div>
              <div>
                <p className="text-slate-400">Longitude</p>
                <p className="font-semibold">{LOCATION.lng}</p>
              </div>
            </div> */}
            <div className="mt-4 rounded-xl border border-white/5 bg-slate-900/70 p-4 text-sm shadow-inner shadow-black/30">
              <p className="text-slate-300">Live coordinates (MQTT payload)</p>
              <p className="mt-1 font-semibold text-white">
                {hasCoords
                  ? `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`
                  : "Not provided in the latest payload"}
              </p>
            </div>
          </div>
        </section>

        {/* <section className="overflow-hidden rounded-2xl border border-white/10 bg-slate-900/80 p-5 shadow-xl shadow-black/30 backdrop-blur">
          <div className="flex items-center justify-between gap-4 pb-3">
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-slate-300/80">
                MQTT Stream
              </p>
              <h3 className="text-lg font-semibold">Latest payload</h3>
            </div>
            <span className="rounded-full bg-slate-900/70 px-3 py-1 text-xs text-slate-200">
              Raw JSON
            </span>
          </div>
          <pre className="max-h-72 overflow-auto rounded-xl border border-white/5 bg-slate-900 p-4 text-sm text-emerald-100 shadow-inner shadow-black/40">
            {lastPayload ? JSON.stringify(lastPayload, null, 2) : "Waiting for data..."}
          </pre>
        </section> */}
      </div>
    </main>
  );
}

function Card({ title, value, hint }) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-white/5 bg-slate-900/70 p-5 shadow-lg shadow-black/30 backdrop-blur-lg">
      <p className="text-sm text-slate-300">{title}</p>
      <p className="text-3xl font-semibold text-white">{value}</p>
      <p className="text-xs text-slate-300">{hint}</p>
    </div>
  );
}

function LocationMap({ mapReady }) {
  return (
    <div className="relative col-span-1 overflow-hidden rounded-2xl border border-white/5 bg-slate-900/70 p-5 shadow-lg shadow-black/30 backdrop-blur-lg xl:col-span-2">
      <div className="flex items-center justify-between pb-3">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-slate-300/80">Site map</p>
          <h3 className="text-lg font-semibold text-white">Deployment location</h3>
         
        </div>
        <span className="rounded-full bg-slate-900/70 px-3 py-1 text-xs text-slate-200">
          Google Maps
        </span>
      </div>
      <div className="relative overflow-hidden rounded-xl border border-white/5 bg-slate-950/60 shadow-inner shadow-black/40">
        {mapReady ? (
          <iframe
            title="Google Map - University of Moratuwa"
            src={LOCATION.embedSrc}
            width="100%"
            height="100%"
            className="h-[360px] w-full"
            loading="lazy"
            allowFullScreen
            referrerPolicy="no-referrer-when-downgrade"
          />
        ) : (
          <div className="flex h-[360px] w-full items-center justify-center text-center text-sm text-slate-200">
            Waiting for incoming map data...
          </div>
        )}
      </div>
    </div>
  );
}

function ChartCard({ title, subtitle, children }) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-white/5 bg-slate-900/70 p-5 shadow-lg shadow-black/30 backdrop-blur-lg">
      <div className="relative flex items-center justify-between pb-3">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-slate-300/80">
            {subtitle}
          </p>
          <h3 className="text-lg font-semibold">{title}</h3>
        </div>
      </div>
      <div className="relative">{children}</div>
    </div>
  );
}

function StatusPill({ active }) {
  return (
    <div className="flex items-center gap-2 rounded-full border border-white/10 bg-slate-900/80 px-4 py-2 text-sm shadow-lg shadow-black/30">
      <span
        className={`h-2.5 w-2.5 rounded-full ${
          active ? "bg-emerald-400 animate-pulse" : "bg-amber-400"
        }`}
      />
      <p className="font-semibold text-slate-100">{active ? "Live" : "Muted"}</p>
    </div>
  );
}
