import type * as React from 'react';
import type { LucideIcon } from 'lucide-react';
import { MilkCan } from '../operations/Illustrations';

interface Props {
  title: string;
  /** one line under the title (`hint` is the same thing, kept so old calls still work) */
  text?: string;
  hint?: string;
  /** own icon; without it the milk-can illustration is shown */
  icon?: LucideIcon;
  action?: React.ReactNode;
}

/** The one "nothing to show" block of the portal. */
export const EmptyState: React.FC<Props> = ({ title, text, hint, icon: Icon, action }) => {
  const line = text ?? hint;
  return (
    <div className="grid place-items-center px-6 py-14 text-center">
      <div className="flex max-w-xs flex-col items-center">
        <span className="grid h-14 w-14 place-items-center rounded-2xl bg-brand/10 text-brand">
          {Icon ? <Icon size={26} aria-hidden /> : <MilkCan size={40} className="animate-drift" />}
        </span>
        <h2 className="mt-4 font-display text-lg font-semibold">{title}</h2>
        {line && <p className="mt-1.5 text-sm text-mute">{line}</p>}
        {action && <div className="mt-4">{action}</div>}
      </div>
    </div>
  );
};
