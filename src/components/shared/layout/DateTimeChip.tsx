import type * as React from "react";
import { useEffect, useState } from "react";
import { CalendarDays } from "lucide-react";
import { cn } from "../../../lib/cn";

const FixedTime: React.FC<{ value: string }> = ({ value }) => {
  const [clock = "", ap = ""] = value.split(" ");
  return (
    <span className="inline-flex items-baseline whitespace-nowrap">
      <span className="sr-only">{value}</span>
      <span aria-hidden className="inline-flex items-baseline">
        {[...clock].map((ch, i) => (
          <span
            key={i}
            className={cn(
              "inline-block text-center",
              /\d/.test(ch) ? "w-[0.64em]" : "w-[0.3em]",
            )}
          >
            {ch}
          </span>
        ))}
        {ap && (
          <span className="ml-1 inline-block w-[1.75em] text-left">{ap}</span>
        )}
      </span>
    </span>
  );
};

export const DateTimeChip: React.FC = () => {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);
  const weekday = now.toLocaleDateString("en-GB", { weekday: "short" });
  const fullDate = now.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  const shortDate = now.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
  });
  const time = now.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
  const timeSec = now.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  const dateOn = "hidden sm:inline md:hidden lg:inline xl:hidden";
  return (
    <time
      dateTime={now.toISOString()}
      title={`${weekday}, ${fullDate}, ${timeSec}`}
      className="tnum hidden h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-line bg-panel px-2 text-[11px] font-semibold min-[360px]:inline-flex sm:h-9 sm:px-2.5 sm:text-xs"
    >
      <CalendarDays
        size={14}
        aria-hidden
        className="hidden shrink-0 text-mute sm:block md:hidden lg:block"
      />
      <span className="hidden xl:inline">
        {weekday}, {fullDate}
      </span>
      <span className={dateOn}>{shortDate}</span>
      <span
        aria-hidden
        className="hidden text-mute/60 sm:inline md:hidden lg:inline"
      >
        ·
      </span>
      <span className="xl:hidden">
        <FixedTime value={time} />
      </span>
      <span className="hidden xl:inline">
        <FixedTime value={timeSec} />
      </span>
    </time>
  );
};

