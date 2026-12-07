"use client";

import { useEffect, useState, useTransition } from "react";
import { recordTimeEvent } from "@/app/actions/attendance";
import { ACTION_LABEL, ALLOWED, STATUS_LABEL, summarize, type EventType, type Status } from "@/lib/attendance";
import { formatClock, formatDuration } from "@/lib/time";

type SerializedEvent = { type: EventType; at: string };

const statusStyle: Record<Status, string> = {
  off: "bg-slate-100 text-slate-600",
  working: "bg-emerald-100 text-emerald-800",
  on_break: "bg-amber-100 text-amber-800",
};

const buttonStyle: Record<EventType, string> = {
  check_in: "bg-emerald-600 active:bg-emerald-700 text-white",
  break_start: "bg-amber-500 active:bg-amber-600 text-white",
  break_end: "bg-sky-600 active:bg-sky-700 text-white",
  check_out: "bg-white text-slate-800 ring-1 ring-slate-300 active:bg-slate-50",
};

function getPosition(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (!("geolocation" in navigator)) {
      reject(new Error("อุปกรณ์นี้ไม่รองรับการระบุตำแหน่ง"));
      return;
    }
    navigator.geolocation.getCurrentPosition(resolve, (err) => {
      const messages: Record<number, string> = {
        1: "ต้องอนุญาตให้เข้าถึงตำแหน่ง (Location) ก่อนลงเวลา — เปิดได้ที่การตั้งค่าของเบราว์เซอร์",
        2: "หาตำแหน่งไม่ได้ ลองเปิด GPS หรือออกไปในที่โล่งแล้วลองใหม่",
        3: "หาตำแหน่งนานเกินไป กรุณาลองใหม่",
      };
      reject(new Error(messages[err.code] ?? "หาตำแหน่งไม่ได้"));
    }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
  });
}

export function ClockPanel({
  status,
  expectedSeq,
  sessions,
}: {
  status: Status;
  expectedSeq: number;
  sessions: SerializedEvent[][];
}) {
  const [now, setNow] = useState(() => new Date());
  const [pending, startTransition] = useTransition();
  const [stage, setStage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmCheckout, setConfirmCheckout] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!confirmCheckout) return;
    const id = setTimeout(() => setConfirmCheckout(false), 4000);
    return () => clearTimeout(id);
  }, [confirmCheckout]);

  const summaries = sessions.map((s) => summarize(s, now)).filter((s) => s !== null);
  const workMs = summaries.reduce((a, s) => a + s.workMs, 0);
  const breakMs = summaries.reduce((a, s) => a + s.breakMs, 0);
  const current = status !== "off" ? summaries.at(-1) : undefined;

  function run(type: EventType) {
    if (type === "check_out" && !confirmCheckout) {
      setConfirmCheckout(true);
      return;
    }
    setConfirmCheckout(false);
    setError(null);
    startTransition(async () => {
      try {
        setStage("กำลังหาตำแหน่ง…");
        const pos = await getPosition();
        setStage("กำลังบันทึก…");
        const res = await recordTimeEvent({
          type,
          expectedSeq,
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: Number.isFinite(pos.coords.accuracy) ? pos.coords.accuracy : null,
        });
        if (!res.ok) setError(res.error);
      } catch (e) {
        setError(e instanceof Error ? e.message : "เกิดข้อผิดพลาด กรุณาลองใหม่");
      } finally {
        setStage(null);
      }
    });
  }

  const actions = ALLOWED[status];

  return (
    <section className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
      <div className="flex items-center justify-between">
        <span className={`rounded-full px-3 py-1 text-sm font-medium ${statusStyle[status]}`}>{STATUS_LABEL[status]}</span>
        {current && <span className="text-xs text-slate-500">เข้างาน {current.start.toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Bangkok" })}</span>}
      </div>

      <div className="my-6 text-center">
        <p className="text-sm text-slate-500">{status === "on_break" ? "เวลาพักครั้งนี้" : "เวลาทำงานวันนี้"}</p>
        <p className="mt-1 text-5xl font-semibold tabular-nums tracking-tight" suppressHydrationWarning>
          {status === "on_break" ? formatClock(currentBreakMs(sessions.at(-1), now)) : formatClock(workMs)}
        </p>
        <p className="mt-2 text-sm text-slate-500" suppressHydrationWarning>
          {status === "on_break" ? `ทำงานแล้ว ${formatDuration(workMs)}` : `พักรวม ${formatDuration(breakMs)}`}
        </p>
      </div>

      <div className={`grid gap-3 ${actions.length > 1 ? "grid-cols-2" : "grid-cols-1"}`}>
        {actions.map((type) => (
          <button
            key={type}
            type="button"
            disabled={pending}
            onClick={() => run(type)}
            className={`min-h-16 rounded-2xl px-4 text-lg font-semibold transition disabled:opacity-60 ${
              type === "check_out" && confirmCheckout ? "bg-red-600 text-white" : buttonStyle[type]
            }`}
          >
            {type === "check_out" && confirmCheckout ? "แตะอีกครั้งเพื่อยืนยัน" : ACTION_LABEL[type]}
          </button>
        ))}
      </div>

      <div aria-live="polite" className="mt-3 min-h-5 text-center text-sm">
        {stage && <span className="text-slate-500">{stage}</span>}
        {error && !stage && <span className="text-red-600">{error}</span>}
      </div>
      <p className="text-center text-xs text-slate-400">ระบบจะบันทึกตำแหน่ง GPS ทุกครั้งที่กด</p>
    </section>
  );
}

function currentBreakMs(events: SerializedEvent[] | undefined, now: Date): number {
  const last = events?.at(-1);
  if (!last || last.type !== "break_start") return 0;
  return now.getTime() - new Date(last.at).getTime();
}
