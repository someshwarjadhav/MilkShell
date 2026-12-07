import type * as React from "react";
import { Search } from "lucide-react";

interface Props {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  label?: string;
}

export const TableSearch: React.FC<Props> = ({
  value,
  onChange,
  placeholder = "Search any column",
  label = "Search table",
}) => (
  <div className="relative w-full sm:w-56">
    <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-mute">
      <Search size={16} aria-hidden />
    </span>
    <input
      type="text"
      value={value}
      placeholder={placeholder}
      aria-label={label}
      autoComplete="off"
      onChange={(e) => onChange(e.target.value)}
      className="h-10 w-full rounded-xl border border-line bg-panel pl-10 pr-3.5 text-base text-ink outline-none transition placeholder:text-mute/70 hover:border-brand/50 focus:border-brand focus:ring-4 focus:ring-brand/15 sm:text-sm"
    />
  </div>
);
