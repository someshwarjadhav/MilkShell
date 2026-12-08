import type * as React from "react";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  CalendarDays,
  Check,
  ChevronRight,
  CircleUserRound,
  Cloud,
  LifeBuoy,
  LogOut,
  Menu,
  Palette as PaletteIcon,
  Search,
} from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { useAuth } from "../../context/AuthContext";
import { PALETTES } from "../../config/themes";
import { useTheme } from "../../context/ThemeContext";
import { findNavIn, useNavGroups } from "../../config/nav";
import { initials } from "../../lib/format";
import { useOutside } from "../../hooks/useOutside";
import { cn } from "../../lib/cn";
import { ModeToggle } from "./ModeToggle";
import { ShiftBadge } from "./ShiftBadge";

interface Props {
  onMenu: () => void;
  onSearch: () => void;
}

const popover =
  "fixed inset-x-3 top-[4.25rem] z-50 overflow-hidden rounded-3xl border border-line bg-panel shadow-pop sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-80";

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

const DateTimeChip: React.FC = () => {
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

  /* tiers (the sidebar takes 256px from lg up): <480 no chip, 480-1023 time, lg short date + time,
     xl time only (room for the breadcrumb), 2xl full date + seconds */
  return (
    <time
      dateTime={now.toISOString()}
      title={`${weekday}, ${fullDate}, ${timeSec}`}
      className="tnum hidden h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-line bg-panel px-2 text-[11px] font-semibold min-[480px]:inline-flex sm:h-9 sm:px-2.5 sm:text-xs"
    >
      <CalendarDays
        size={14}
        aria-hidden
        className="hidden shrink-0 text-mute lg:block xl:hidden 2xl:block"
      />
      <span className="hidden 2xl:inline">
        {weekday}, {fullDate}
      </span>
      <span className="hidden lg:inline xl:hidden">{shortDate}</span>
      <span
        aria-hidden
        className="hidden text-mute/60 lg:inline xl:hidden 2xl:inline"
      >
        ·
      </span>
      <span className="2xl:hidden">
        <FixedTime value={time} />
      </span>
      <span className="hidden 2xl:inline">
        <FixedTime value={timeSec} />
      </span>
    </time>
  );
};

export const Navbar: React.FC<Props> = ({ onMenu, onSearch }) => {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const groups = useNavGroups();
  const current = findNavIn(groups, pathname);
  const onStoragePlan = pathname === "/storage-plan";
  const [menu, setMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  useOutside(menuRef, () => setMenu(false), menu);
  const { palette, setPalette } = useTheme();
  const [pal, setPal] = useState(false);
  const palRef = useRef<HTMLDivElement>(null);
  useOutside(palRef, () => setPal(false), pal);

  return (
    <header className="safe-top sticky top-0 z-30 border-b border-line bg-bg/80 backdrop-blur-xl">
      <div className="flex h-16 items-center gap-2 px-3 sm:gap-3 sm:px-6">
        <button
          onClick={onMenu}
          aria-label="Open menu"
          className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-line bg-panel text-mute hover:text-ink sm:h-10 sm:w-10 lg:hidden"
        >
          <Menu size={18} />
        </button>

        <nav
          aria-label="Breadcrumb"
          className="hidden min-w-0 items-center gap-1.5 text-sm xl:flex"
        >
          <span
            className="min-w-0 max-w-[45%] shrink-0 truncate text-mute"
            title={onStoragePlan ? "MilkShell" : (current?.group.title ?? "MilkShell")}
          >
            {onStoragePlan ? "MilkShell" : (current?.group.title ?? "MilkShell")}
          </span>
          <ChevronRight
            size={14}
            className="shrink-0 text-mute/60"
            aria-hidden
          />
          <span
            className="min-w-0 truncate font-semibold"
            title={onStoragePlan ? "Storage Plan" : (current?.item.label ?? "Not found")}
          >
            {onStoragePlan ? "Storage Plan" : (current?.item.label ?? "Not found")}
          </span>
        </nav>

        <button
          onClick={onSearch}
          className="flex h-9 min-w-0 flex-1 items-center gap-2 rounded-xl border border-line bg-panel px-3 text-left text-sm text-mute transition hover:border-brand/60 sm:h-10 md:max-w-sm xl:ml-auto xl:max-w-xs xl:flex-none xl:basis-56 2xl:basis-64"
        >
          <Search size={16} className="shrink-0" />
          <span className="truncate">Search pages</span>
          <kbd className="ml-auto hidden rounded-md bg-soft px-1.5 py-0.5 text-[11px] font-semibold xl:block">
            Ctrl K
          </kbd>
        </button>

        <div className="ml-auto flex shrink-0 items-center gap-2 xl:ml-0">
          <Link
            to="/storage-plan"
            aria-label="Storage Plan"
            title="Storage Plan: cloud storage renewal"
            className="group relative inline-flex h-9 w-9 shrink-0 items-center justify-center gap-1.5 overflow-hidden rounded-xl bg-gradient-to-r from-brand to-glow text-xs font-bold text-brand-ink shadow-card transition hover:brightness-105 sm:h-10 sm:w-10 md:w-auto md:px-3.5 md:text-sm"
          >
            <Cloud size={16} aria-hidden className="transition group-hover:-translate-y-0.5 group-hover:scale-110" />
            <span className="hidden md:inline">Storage Plan</span>
          </Link>
          <DateTimeChip />
          <ShiftBadge />
          <div className="relative" ref={palRef}>
            <button
              onClick={() => setPal((o) => !o)}
              aria-label="Colour theme"
              aria-expanded={pal}
              title="Colour theme"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-line bg-panel text-mute transition hover:border-brand/60 hover:text-ink sm:h-10 sm:w-10"
            >
              <PaletteIcon size={18} />
            </button>
            <AnimatePresence>
              {pal && (
                <motion.div
                  initial={{ opacity: 0, y: -8, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6 }}
                  className="absolute right-[-5rem] top-12 z-40 w-56 rounded-3xl border border-line bg-panel p-2 shadow-pop sm:right-0"
                >
                  <p className="px-3 pb-1 pt-2 text-xs font-bold text-mute">Colour theme</p>
                  {PALETTES.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => {
                        setPalette(p.id);
                        setPal(false);
                      }}
                      className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-semibold text-ink hover:bg-soft"
                    >
                      <span className="h-6 w-6 shrink-0 rounded-full ring-2 ring-panel" style={{ background: `linear-gradient(135deg, ${p.swatch[0]}, ${p.swatch[1]})` }} aria-hidden />
                      {p.label}
                      {palette === p.id && <Check size={16} className="ml-auto text-brand" aria-hidden />}
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          <ModeToggle />

          <div className="relative" ref={menuRef}>
            <button
              onClick={() => setMenu((m) => !m)}
              aria-label="Account menu"
              aria-expanded={menu}
              className="flex h-9 items-center gap-2 rounded-xl border border-line bg-panel pl-1 pr-1 transition hover:border-brand/60 sm:h-10 2xl:pr-3"
            >
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-gradient-to-br from-brand to-glow text-xs font-bold text-brand-ink sm:h-8 sm:w-8">
                {initials(user?.name ?? "U")}
              </span>
              <span className="hidden text-sm font-semibold 2xl:block">
                {user?.name.split(" ")[0]}
              </span>
            </button>
            <AnimatePresence>
              {menu && (
                <motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.15 }}
                  className={cn(popover, "p-2 sm:w-64")}
                >
                  <div className="px-3 py-2">
                    <p className="font-bold">{user?.name}</p>
                    <p className="truncate text-xs text-mute">{user?.email}</p>
                    <p className="mt-1 text-xs font-semibold text-brand">
                      {user?.role}
                    </p>
                  </div>
                  <Link
                    to="/portal/profile"
                    onClick={() => setMenu(false)}
                    className="flex items-center gap-2 rounded-2xl px-3 py-2.5 text-sm font-semibold hover:bg-soft"
                  >
                    <CircleUserRound size={16} />
                    Profile settings
                  </Link>
                  <Link
                    to="/contact"
                    onClick={() => setMenu(false)}
                    className="flex items-center gap-2 rounded-2xl px-3 py-2.5 text-sm font-semibold hover:bg-soft"
                  >
                    <LifeBuoy size={16} />
                    Contact us
                  </Link>
                  <button
                    onClick={logout}
                    className="flex w-full items-center gap-2 rounded-2xl px-3 py-2.5 text-sm font-semibold text-danger hover:bg-danger/10"
                  >
                    <LogOut size={16} />
                    Sign out
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </header>
  );
};
