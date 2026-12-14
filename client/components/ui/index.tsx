"use client";

import { cva, type VariantProps } from "class-variance-authority";
import Image from "next/image";
import { AlertCircle, Check, Eye, EyeOff, LoaderCircle, X } from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type Ref,
  type ReactNode,
  type TextareaHTMLAttributes,
} from "react";
import { cn } from "@/lib/utils";

const buttonStyles = cva(
  "inline-flex items-center justify-center gap-2 rounded-md font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        primary:
          "bg-navy text-white hover:bg-navy-hover active:bg-navy-pressed",
        secondary: "bg-ice-200 text-navy hover:bg-ice-300 active:bg-ice-200",
        ghost: "bg-transparent text-navy hover:bg-ice-100 active:bg-ice-200",
        danger: "bg-danger text-white hover:opacity-90 active:opacity-80",
      },
      size: {
        sm: "h-9 px-3 text-sm",
        md: "h-11 px-4 text-[15px]",
        lg: "h-[52px] px-5 text-[15px]",
      },
      fullWidth: { true: "w-full", false: "w-auto" },
    },
    defaultVariants: { variant: "primary", size: "md", fullWidth: false },
  },
);

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof buttonStyles> & { loading?: boolean };
export function Button({
  variant,
  size,
  fullWidth,
  loading,
  disabled,
  className,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      className={cn(buttonStyles({ variant, size, fullWidth }), className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? (
        <LoaderCircle aria-hidden="true" size={18} className="spin" />
      ) : null}
      {children}
    </button>
  );
}

export function IconButton({
  label,
  className,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      className={cn(
        "inline-flex size-11 items-center justify-center rounded-full text-navy transition-colors hover:bg-ice-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy disabled:opacity-50",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

type FieldProps = {
  label: string;
  helper?: string;
  error?: string;
  className?: string;
  id?: string;
};
function FieldMessage({
  id,
  helper,
  error,
}: Pick<FieldProps, "id" | "helper" | "error">) {
  if (error)
    return (
      <p
        id={id}
        className="mt-1.5 flex items-center gap-1.5 text-[13px] text-danger"
      >
        <AlertCircle size={15} aria-hidden="true" />
        {error}
      </p>
    );
  return helper ? (
    <p id={id} className="mt-1.5 text-[13px] text-ink-muted">
      {helper}
    </p>
  ) : null;
}

const inputClass =
  "h-12 w-full rounded-md border border-line bg-white px-3 text-base text-navy placeholder:text-ink-muted/80 focus:border-navy focus:outline-none focus:ring-[3px] focus:ring-ice-300/70 disabled:bg-ice-50 disabled:text-ink-muted";
export function Input({
  label,
  helper,
  error,
  className,
  id,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & FieldProps) {
  const fieldId = id ?? props.name ?? label.toLowerCase().replaceAll(" ", "-");
  const messageId = `${fieldId}-message`;
  return (
    <div className={className}>
      <label
        className="mb-1.5 block text-sm font-medium text-navy"
        htmlFor={fieldId}
      >
        {label}
      </label>
      <input
        id={fieldId}
        className={cn(
          inputClass,
          error && "border-danger focus:border-danger focus:ring-danger/20",
        )}
        aria-invalid={Boolean(error)}
        aria-describedby={error || helper ? messageId : undefined}
        {...props}
      />
      <FieldMessage id={messageId} helper={helper} error={error} />
    </div>
  );
}

export function PasswordInput({
  label,
  helper,
  error,
  className,
  id,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & FieldProps) {
  const [shown, setShown] = useState(false);
  const fieldId = id ?? props.name ?? label.toLowerCase().replaceAll(" ", "-");
  const messageId = `${fieldId}-message`;
  return (
    <div className={className}>
      <label
        className="mb-1.5 block text-sm font-medium text-navy"
        htmlFor={fieldId}
      >
        {label}
      </label>
      <div className="relative">
        <input
          id={fieldId}
          type={shown ? "text" : "password"}
          className={cn(
            inputClass,
            "pr-12",
            error && "border-danger focus:border-danger focus:ring-danger/20",
          )}
          aria-invalid={Boolean(error)}
          aria-describedby={error || helper ? messageId : undefined}
          {...props}
        />
        <IconButton
          label={shown ? "Hide password" : "Show password"}
          aria-pressed={shown}
          className="absolute right-1 top-0"
          onClick={() => setShown((value) => !value)}
        >
          {shown ? <EyeOff size={20} /> : <Eye size={20} />}
        </IconButton>
      </div>
      <FieldMessage id={messageId} helper={helper} error={error} />
    </div>
  );
}

export function Textarea({
  label,
  helper,
  error,
  className,
  id,
  inputRef,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> &
  FieldProps & { inputRef?: Ref<HTMLTextAreaElement> }) {
  const fieldId = id ?? props.name ?? label.toLowerCase().replaceAll(" ", "-");
  const messageId = `${fieldId}-message`;
  return (
    <div className={className}>
      <label
        className="mb-1.5 block text-sm font-medium text-navy"
        htmlFor={fieldId}
      >
        {label}
      </label>
      <textarea
        id={fieldId}
        ref={inputRef}
        className={cn(
          "min-h-28 w-full resize-y rounded-md border border-line bg-white p-3 text-base text-navy placeholder:text-ink-muted/80 focus:border-navy focus:outline-none focus:ring-[3px] focus:ring-ice-300/70",
          error && "border-danger focus:border-danger focus:ring-danger/20",
        )}
        aria-invalid={Boolean(error)}
        aria-describedby={error || helper ? messageId : undefined}
        {...props}
      />
      <FieldMessage id={messageId} helper={helper} error={error} />
    </div>
  );
}

export function Segmented({
  options,
  value,
  onChange,
  label,
}: {
  options: readonly string[];
  value: string;
  onChange: (value: string) => void;
  label: string;
}) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  function onKeyDown(event: React.KeyboardEvent<HTMLElement>, index: number) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const next =
      event.key === "Home"
        ? 0
        : event.key === "End"
          ? options.length - 1
          : (index + (event.key === "ArrowRight" ? 1 : -1) + options.length) %
            options.length;
    onChange(options[next]);
    refs.current[next]?.focus();
  }
  return (
    <div
      role="tablist"
      aria-label={label}
      className="flex rounded-md bg-ice-100 p-1"
    >
      {options.map((option, index) => (
        <button
          key={option}
          ref={(node) => {
            refs.current[index] = node;
          }}
          type="button"
          role="tab"
          id={`tab-${index}`}
          aria-selected={value === option}
          tabIndex={value === option ? 0 : -1}
          onKeyDown={(event) => onKeyDown(event, index)}
          onClick={() => onChange(option)}
          className={cn(
            "min-h-10 flex-1 rounded bg-transparent px-3 text-sm font-semibold text-ink-muted transition-colors",
            value === option && "bg-white text-navy shadow-sm",
          )}
        >
          {option}
        </button>
      ))}
    </div>
  );
}

export function Tabs({
  tabs,
  value,
  onChange,
  label,
}: {
  tabs: readonly string[];
  value: string;
  onChange: (value: string) => void;
  label: string;
}) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

  return (
    <div
      role="tablist"
      aria-label={label}
      className="flex border-b border-line"
    >
      {tabs.map((tab, index) => (
        <button
          key={tab}
          ref={(node) => {
            refs.current[index] = node;
          }}
          role="tab"
          aria-selected={value === tab}
          tabIndex={value === tab ? 0 : -1}
          onClick={() => onChange(tab)}
          onKeyDown={(event) => {
            if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key))
              return;
            event.preventDefault();
            const next =
              event.key === "Home"
                ? 0
                : event.key === "End"
                  ? tabs.length - 1
                  : (index +
                      (event.key === "ArrowRight" ? 1 : -1) +
                      tabs.length) %
                    tabs.length;
            onChange(tabs[next]);
            refs.current[next]?.focus();
          }}
          className={cn(
            "min-h-11 border-b-2 px-4 text-sm font-semibold text-ink-muted",
            value === tab
              ? "border-navy text-navy"
              : "border-transparent hover:text-navy",
          )}
        >
          {tab}
        </button>
      ))}
    </div>
  );
}

const avatarSizes = {
  24: "size-6 text-[9px]",
  32: "size-8 text-[11px]",
  40: "size-10 text-xs",
  56: "size-14 text-sm",
  96: "size-24 text-2xl",
} as const;
export function Avatar({
  name,
  src,
  size = 40,
  storyRing = false,
  className,
}: {
  name: string;
  src?: string;
  size?: keyof typeof avatarSizes;
  storyRing?: boolean;
  className?: string;
}) {
  const initials =
    name
      .trim()
      .split(/\s+/)
      .map((part) => part[0])
      .slice(0, 2)
      .join("")
      .toUpperCase() || "?";
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full bg-ice-200 font-semibold text-navy",
        avatarSizes[size],
        storyRing && "ring-2 ring-navy ring-offset-2 ring-offset-white",
        className,
      )}
      role="img"
      aria-label={`${name}’s avatar`}
    >
      {src ? (
        <Image
          src={src}
          alt=""
          width={size}
          height={size}
          sizes={`${size}px`}
          unoptimized
          loading="lazy"
          decoding="async"
          className="size-full rounded-full object-cover"
        />
      ) : (
        initials
      )}
    </span>
  );
}

function useDialog(
  open: boolean,
  onClose: () => void,
  panel: React.RefObject<HTMLElement | null>,
) {
  useEffect(() => {
    if (!open) return;
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const root = panel.current;
    const focusable = root?.querySelector<HTMLElement>(
      "button, [href], input, textarea, select, [tabindex]:not([tabindex='-1'])",
    );
    focusable?.focus();
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
      if (event.key !== "Tab" || !root) return;
      const items = [
        ...root.querySelectorAll<HTMLElement>(
          "button:not(:disabled), [href], input:not(:disabled), textarea:not(:disabled), select:not(:disabled), [tabindex]:not([tabindex='-1'])",
        ),
      ];
      if (!items.length) return;
      const first = items[0];
      const last = items.at(-1)!;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = oldOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose, panel]);
}

function DialogFrame({
  open,
  onClose,
  title,
  children,
  sheet = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  sheet?: boolean;
}) {
  const panel = useRef<HTMLElement>(null);
  useDialog(open, onClose, panel);
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-navy/40 p-0 md:items-center md:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="dialog-title"
        className={cn(
          "max-h-[90dvh] w-full overflow-y-auto rounded-t-xl bg-white p-6 shadow-md md:rounded-lg",
          sheet ? "md:max-w-xl" : "md:max-w-lg",
        )}
      >
        <header className="mb-4 flex items-center justify-between gap-3">
          <h2 id="dialog-title" className="type-h2">
            {title}
          </h2>
          <IconButton label="Close dialog" onClick={onClose}>
            <X size={20} />
          </IconButton>
        </header>
        {children}
      </section>
    </div>
  );
}
export function Sheet(props: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  return <DialogFrame {...props} sheet />;
}
export function Modal(props: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  return <DialogFrame {...props} />;
}

export function Toast({
  message,
  open,
  onDismiss,
}: {
  message: string;
  open: boolean;
  onDismiss: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const timeout = window.setTimeout(onDismiss, 4000);
    return () => window.clearTimeout(timeout);
  }, [open, onDismiss]);
  if (!open) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 right-4 z-50 flex items-center gap-2 rounded-md bg-navy px-4 py-3 text-sm font-medium text-white shadow-md md:bottom-auto md:left-auto md:right-6 md:top-6"
    >
      <Check size={18} aria-hidden="true" />
      {message}
      <IconButton
        label="Dismiss notification"
        className="ml-auto text-white hover:bg-white/10"
        onClick={onDismiss}
      >
        <X size={18} />
      </IconButton>
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn("pulse rounded-md bg-ice-100", className)}
    />
  );
}
export function Spinner({ label = "Loading" }: { label?: string }) {
  return (
    <span
      role="status"
      className="inline-flex items-center gap-2 text-sm text-ink-muted"
    >
      <LoaderCircle aria-hidden="true" className="spin" size={20} />
      {label}
    </span>
  );
}
export function Badge({
  count,
  children,
}: {
  count?: number;
  children?: ReactNode;
}) {
  const label =
    count === undefined ? undefined : count > 99 ? "99+" : String(count);
  return (
    <span
      className="inline-flex min-h-5 min-w-5 items-center justify-center rounded-full bg-navy px-1.5 text-xs font-semibold text-white"
      aria-label={label ? `${label} unread` : undefined}
    >
      {children ?? label}
    </span>
  );
}
export function EmptyState({
  title,
  description,
  action,
  icon: Icon = AlertCircle,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  icon?: typeof AlertCircle;
}) {
  return (
    <div className="flex flex-col items-center gap-2 py-8 text-center">
      <Icon size={32} aria-hidden="true" className="text-ice-300" />
      <h3 className="type-h3">{title}</h3>
      <p className="type-small max-w-sm text-ink-muted">{description}</p>
      {action}
    </div>
  );
}
export function ErrorState({
  title = "Something went wrong",
  description = "Please try again.",
  action,
}: {
  title?: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-2 rounded-lg bg-danger-soft p-6 text-center text-danger"
    >
      <AlertCircle size={32} aria-hidden="true" />
      <h3 className="type-h3">{title}</h3>
      <p className="type-small">{description}</p>
      {action}
    </div>
  );
}
