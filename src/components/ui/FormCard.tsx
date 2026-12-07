import type * as React from "react";
import { Save, SlidersHorizontal } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Button } from "./Button";
import { Field } from "./Fields";
import { Segmented } from "./Segmented";
import { cn } from "../../lib/cn";

/** Makes the Segmented buttons fill the field, same height as the inputs. */
export const SEGMENT = "w-full [&>button]:h-9 [&>button]:flex-1";

/** 12-column grid of the User Info forms (2 columns on tablet, 1 on phone). */
export const FORM_GRID =
  "grid gap-x-4 gap-y-4 p-4 sm:grid-cols-2 sm:p-5 xl:grid-cols-12";

interface FormCardProps {
  title: string;
  subtitle?: string;
  /** Icon of the blue tile. Default: sliders, like Farmer Collection. */
  icon?: LucideIcon;
  onSubmit: () => void;
  className?: string;
  children: React.ReactNode;
}

/**
 * The "User Info" card of the report pages: gradient header with an icon tile,
 * then a form on the 12-column grid. Children use `xl:col-span-N`.
 */
export const FormCard: React.FC<FormCardProps> = ({
  title,
  subtitle,
  icon: Icon = SlidersHorizontal,
  onSubmit,
  className,
  children,
}) => (
  <section
    aria-label={title}
    className={cn(
      "rounded-2xl border border-line bg-panel shadow-card",
      className,
    )}
  >
    <header className="flex items-center gap-3 rounded-t-2xl border-b border-line bg-gradient-to-r from-brand/10 via-brand/[0.03] to-transparent px-4 py-3.5 sm:px-5">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand text-brand-ink shadow-card">
        <Icon size={17} aria-hidden />
      </span>
      <div className="min-w-0">
        <h2 className="font-display text-base font-semibold leading-tight">
          {title}
        </h2>
        {subtitle && <p className="text-xs text-mute">{subtitle}</p>}
      </div>
    </header>

    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
      className={FORM_GRID}
    >
      {children}
    </form>
  </section>
);

interface SegmentedFieldProps<T extends string | number> {
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: Array<{ value: T; label: string }>;
  className?: string;
}

/** Label + pill toggle, as used for Milk Type and Shift. */
export function SegmentedField<T extends string | number>({
  label,
  value,
  onChange,
  options,
  className,
}: SegmentedFieldProps<T>): React.ReactElement {
  return (
    <Field label={label} className={className}>
      <Segmented<T>
        label={label}
        value={value}
        onChange={onChange}
        options={options}
        className={SEGMENT}
      />
    </Field>
  );
}

interface FormSubmitProps {
  loading?: boolean;
  disabled?: boolean;
  icon?: React.ReactNode;
  className?: string;
  children?: React.ReactNode;
}

/** The blue gradient Submit button of the User Info forms. */
export const FormSubmit: React.FC<FormSubmitProps> = ({
  loading,
  disabled,
  icon,
  className,
  children = "Submit",
}) => (
  <Button
    type="submit"
    size="lg"
    loading={loading}
    disabled={disabled}
    icon={icon ?? <Save size={16} aria-hidden />}
    className={cn("group h-11 w-full bg-gradient-to-r from-brand to-glow", className)}
  >
    {children}
  </Button>
);
