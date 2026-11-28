import type * as React from 'react';
import { Logo } from '../Illustrations';

export const PageLoader: React.FC<{ full?: boolean }> = ({ full }) => (
  <div className={`grid place-items-center ${full ? 'min-h-dvh' : 'min-h-[40vh]'}`} role="status" aria-live="polite">
    <div className="flex flex-col items-center gap-4">
      <div className="relative">
        <span className="absolute inset-0 animate-pulseDot rounded-2xl bg-brand/40" aria-hidden />
        <span className="relative block"><Logo size={52} /></span>
      </div>
      <p className="text-sm font-semibold text-mute">Loading Dhara Dairy…</p>
    </div>
  </div>
);
