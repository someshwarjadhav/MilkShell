import type * as React from 'react';
import { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeftRight,
  Banknote,
  ChevronDown,
  ChevronsLeft,
  ChevronsRight,
  Database,
  FileBarChart,
  LayoutDashboard,
  LayoutGrid,
  Milk,
  Receipt,
  Settings,
  ShieldCheck,
  Wallet,
  X,
  type LucideIcon,
} from 'lucide-react';
import { findNavIn, useNavGroups, type NavGroup } from '../../config/nav';
import { useData } from '../../context/DataContext';
import { LogoMark } from '../brand/Logo';
import { cn } from '../../lib/cn';

/** Icon in front of every menu heading (the menu API only gives the names) */
const GROUP_ICON: Record<string, LucideIcon> = {
  dashboard: LayoutDashboard,
  collection: Milk,
  report: FileBarChart,
  reports: FileBarChart,
  master: Database,
  masters: Database,
  transactions: ArrowLeftRight,
  transaction: ArrowLeftRight,
  billing: Receipt,
  account: Wallet,
  accounts: Wallet,
  administrator: ShieldCheck,
  admin: ShieldCheck,
  settings: Settings,
  setting: Settings,
  payment: Banknote,
};
const groupIcon = (title: string, fallback: LucideIcon): LucideIcon => GROUP_ICON[title.trim().toLowerCase()] ?? fallback ?? LayoutGrid;

interface Props {
  collapsed: boolean;
  onToggle: () => void;
  mobile?: boolean;
  onNavigate?: () => void;
}

const rowBase = 'group relative flex w-full items-center gap-3 rounded-2xl px-2 py-1.5 text-sm font-semibold transition-colors';

const IconTile: React.FC<{ icon: LucideIcon; active: boolean }> = ({ icon: Icon, active }) => (
  <span
    className={cn(
      'relative grid h-9 w-9 shrink-0 place-items-center rounded-xl transition-all',
      active ? 'bg-gradient-to-br from-brand to-glow text-brand-ink shadow-sm' : 'bg-brand/[0.07] text-mute group-hover:bg-brand/15 group-hover:text-brand',
    )}
  >
    <Icon size={17} aria-hidden />
  </span>
);

export const Sidebar: React.FC<Props> = ({ collapsed, onToggle, mobile, onNavigate }) => {
  const { pathname } = useLocation();
  const { dairyName } = useData();
  const NAV = useNavGroups();
  const slim = collapsed && !mobile;
  const activeId = findNavIn(NAV, pathname)?.group.id ?? null;
  const [openId, setOpenId] = useState<string | null>(activeId);
  useEffect(() => {
    if (activeId) setOpenId(activeId);
  }, [activeId]);

  const pillId = mobile ? 'nav-pill-m' : 'nav-pill';
  const listRef = useRef<HTMLUListElement>(null);
  const itemRefs = useRef(new Map<string, HTMLLIElement>());

  /* keep the opened group inside the visible part of the menu */
  useEffect(() => {
    if (!openId || slim) return;
    const timer = window.setTimeout(() => {
      const box = listRef.current;
      const li = itemRefs.current.get(openId);
      if (!box || !li) return;
      const b = box.getBoundingClientRect();
      const l = li.getBoundingClientRect();
      const pad = 8;
      let delta = 0;
      if (l.height + pad * 2 >= b.height || l.top < b.top) delta = l.top - b.top - pad;
      else if (l.bottom > b.bottom) delta = l.bottom - b.bottom + pad;
      if (Math.abs(delta) < 1) return;
      const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      box.scrollBy({ top: delta, behavior: still ? 'auto' : 'smooth' });
    }, 230);
    return () => window.clearTimeout(timer);
  }, [openId, slim, NAV.length]);

  const renderGroup = (group: NavGroup) => {
    const Icon = groupIcon(group.title, group.icon);
    const isActive = group.id === activeId;
    const single = group.items.length === 1 && group.items[0].label.trim().toLowerCase() === group.title.trim().toLowerCase();

    if (single) {
      const item = group.items[0];
      return (
        <NavLink
          to={item.to}
          end
          onClick={onNavigate}
          title={slim ? group.title : undefined}
          className={({ isActive: a }) => cn(rowBase, slim && 'justify-center px-0 py-1.5', a ? 'text-brand' : 'text-mute hover:bg-brand/[0.05] hover:text-ink')}
        >
          {({ isActive: a }) => (
            <>
              {a && <motion.span layoutId={pillId} className="absolute inset-0 rounded-2xl bg-brand/[0.08] ring-1 ring-inset ring-brand/15" transition={{ type: 'spring', damping: 28, stiffness: 340 }} />}
              <IconTile icon={Icon} active={a} />
              {!slim && <span className="relative truncate">{group.title}</span>}
            </>
          )}
        </NavLink>
      );
    }

    const open = !slim && openId === group.id;
    return (
      <>
        <button
          type="button"
          aria-expanded={open}
          title={slim ? group.title : undefined}
          onClick={() => {
            if (slim) {
              setOpenId(group.id);
              onToggle();
              return;
            }
            setOpenId(open ? null : group.id);
          }}
          className={cn(rowBase, slim && 'justify-center px-0 py-1.5', isActive ? 'text-brand' : 'text-mute hover:bg-brand/[0.05] hover:text-ink')}
        >
          <IconTile icon={Icon} active={isActive} />
          {!slim && (
            <>
              <span className="relative flex-1 truncate text-left">{group.title}</span>
              <ChevronDown size={16} className={cn('relative shrink-0 transition-transform duration-200', open && 'rotate-180')} />
            </>
          )}
        </button>
        <AnimatePresence initial={false}>
          {open && (
            <motion.ul
              key="items"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className="ml-[1.4rem] mt-1 space-y-0.5 overflow-hidden border-l-2 border-brand/15 pl-2.5"
            >
              {group.items.map((it) => (
                <li key={it.id}>
                  <NavLink
                    to={it.to}
                    end
                    onClick={onNavigate}
                    title={it.hint}
                    className={({ isActive: a }) => cn('relative flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-semibold transition-colors', a ? 'text-brand' : 'text-mute hover:bg-brand/[0.05] hover:text-ink')}
                  >
                    {({ isActive: a }) => (
                      <>
                        {a && <motion.span layoutId={pillId} className="absolute inset-0 rounded-xl bg-brand/[0.08] ring-1 ring-inset ring-brand/15" transition={{ type: 'spring', damping: 28, stiffness: 340 }} />}
                        <span className={cn('relative h-1.5 w-1.5 shrink-0 rounded-full', a ? 'bg-brand ring-4 ring-brand/15' : 'bg-mute/40')} />
                        <span className="relative min-w-0 break-words leading-tight">{it.label}</span>
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
            </motion.ul>
          )}
        </AnimatePresence>
      </>
    );
  };

  return (
    <nav
      aria-label="Main"
      className="relative flex h-full flex-col overflow-hidden rounded-[2rem] border border-brand/15 p-3 shadow-lift"
      style={{ background: 'linear-gradient(180deg, rgb(var(--brand) / .10) 0%, rgb(var(--panel)) 34%, rgb(var(--panel)) 72%, rgb(var(--glow) / .08) 100%)' }}
    >
      <span className="pointer-events-none absolute -left-16 -top-16 h-44 w-44 rounded-full bg-glow/20 blur-3xl" aria-hidden />
      <div className={cn('relative mb-1 flex items-center gap-3 rounded-2xl border border-brand/15 bg-panel/70 px-2.5 py-2.5 backdrop-blur', slim && 'justify-center px-0')}>
        <LogoMark size={slim ? 38 : 44} />
        {!slim && (
          <div className="min-w-0">
            <p className="font-display text-xl font-extrabold leading-none">
              Milk<span className="text-brand">Shell</span>
            </p>
            <p className="mt-1 truncate text-xs text-mute">{dairyName}</p>
          </div>
        )}
        {mobile && (
          <button onClick={onNavigate} aria-label="Close menu" className="ml-auto grid h-9 w-9 place-items-center rounded-xl text-mute hover:bg-soft hover:text-ink">
            <X size={18} />
          </button>
        )}
      </div>

      <ul ref={listRef} className="relative mt-2 min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain pr-1">
        {NAV.map((group) => (
          <li
            key={group.id}
            ref={(el) => {
              if (el) itemRefs.current.set(group.id, el);
              else itemRefs.current.delete(group.id);
            }}
          >
            {renderGroup(group)}
          </li>
        ))}
      </ul>

      {!mobile && (
        <button
          onClick={onToggle}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="relative mt-3 flex items-center justify-center gap-2 rounded-2xl border border-brand/15 bg-panel/70 py-2 text-xs font-semibold text-mute transition-colors hover:bg-brand/[0.07] hover:text-brand"
        >
          {collapsed ? (
            <ChevronsRight size={16} />
          ) : (
            <>
              <ChevronsLeft size={16} /> Collapse
            </>
          )}
        </button>
      )}
    </nav>
  );
};
