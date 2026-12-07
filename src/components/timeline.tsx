import { ACTION_LABEL } from "@/lib/attendance";
import type { TimeEvent } from "@/db/schema";
import { formatTime } from "@/lib/time";
import { MapLink } from "./ui";

const dot: Record<TimeEvent["type"], string> = {
  check_in: "bg-emerald-500",
  break_start: "bg-amber-500",
  break_end: "bg-sky-500",
  check_out: "bg-slate-500",
};

export function Timeline({ events }: { events: TimeEvent[] }) {
  return (
    <ol className="space-y-2.5">
      {events.map((e) => (
        <li key={e.id} className="flex items-center gap-3 text-sm">
          <span className={`size-2.5 shrink-0 rounded-full ${dot[e.type]}`} aria-hidden />
          <span className="w-12 font-medium tabular-nums">{formatTime(e.at)}</span>
          <span className="flex-1">{ACTION_LABEL[e.type]}</span>
          <MapLink lat={e.lat} lng={e.lng} accuracy={e.accuracy} />
        </li>
      ))}
    </ol>
  );
}
