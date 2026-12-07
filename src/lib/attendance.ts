// Pure attendance logic, shared by server and client (live timer).
export type EventType = "check_in" | "break_start" | "break_end" | "check_out";
export type Status = "off" | "working" | "on_break";

export type EventLike = { type: EventType; at: Date | string };

export function statusAfter(last: EventType | null | undefined): Status {
  switch (last) {
    case "check_in":
    case "break_end":
      return "working";
    case "break_start":
      return "on_break";
    default:
      return "off";
  }
}

/** Which actions each state allows. Check-out during a break also ends the break. */
export const ALLOWED: Record<Status, EventType[]> = {
  off: ["check_in"],
  working: ["break_start", "check_out"],
  on_break: ["break_end", "check_out"],
};

export const ACTION_LABEL: Record<EventType, string> = {
  check_in: "เข้างาน",
  break_start: "พัก",
  break_end: "เริ่มงานต่อ",
  check_out: "เลิกงาน",
};

export const STATUS_LABEL: Record<Status, string> = {
  off: "ยังไม่เข้างาน",
  working: "กำลังทำงาน",
  on_break: "พักอยู่",
};

export type SessionSummary = {
  start: Date;
  end: Date | null;
  workMs: number;
  breakMs: number;
  breakCount: number;
  open: boolean;
};

/** Sums work and break time for one session's events (sorted by time). Open intervals run to `now`. */
export function summarize(events: EventLike[], now: Date = new Date()): SessionSummary | null {
  if (events.length === 0) return null;
  let workMs = 0;
  let breakMs = 0;
  let breakCount = 0;
  let state: Status = "off";
  let since = 0;
  let end: Date | null = null;

  for (const e of events) {
    const t = new Date(e.at).getTime();
    if (state === "working") workMs += t - since;
    if (state === "on_break") breakMs += t - since;
    if (e.type === "break_start") breakCount++;
    if (e.type === "check_out") end = new Date(t);
    state = statusAfter(e.type);
    since = t;
  }
  const n = now.getTime();
  if (state === "working") workMs += Math.max(0, n - since);
  if (state === "on_break") breakMs += Math.max(0, n - since);

  return {
    start: new Date(events[0].at),
    end,
    workMs,
    breakMs,
    breakCount,
    open: state !== "off",
  };
}
