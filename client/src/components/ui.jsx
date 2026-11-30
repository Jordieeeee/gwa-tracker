import { useId } from 'react';
import { Link } from 'react-router-dom';
import * as RSelect from '@radix-ui/react-select';
import * as RDialog from '@radix-ui/react-dialog';
import { AlertCircle, ArrowDownRight, ArrowUpRight, Check, ChevronDown, Minus, Info, RotateCw, X } from 'lucide-react';
import { useSlow } from '../lib/useApi.js';

export const cx = (...c) => c.filter(Boolean).join(' ');

// ---------- Buttons ----------
const VARIANTS = {
  primary: 'bg-brand text-on-brand hover:bg-brand-strong border border-transparent shadow-card',
  secondary: 'bg-surface text-ink border border-line-strong hover:bg-subtle',
  ghost: 'text-ink-2 hover:text-ink hover:bg-subtle border border-transparent',
  danger: 'bg-error text-white hover:opacity-90 border border-transparent dark:text-canvas',
};
const SIZES = { sm: 'h-8 px-3 text-[13px] gap-1.5', md: 'h-10 px-4 text-sm gap-2', icon: 'size-9 justify-center' };

export const buttonClass = (variant = 'primary', size = 'md', extra) =>
  cx(
    'inline-flex shrink-0 items-center justify-center rounded-lg font-medium whitespace-nowrap transition-[background-color,box-shadow,transform] duration-150 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50',
    VARIANTS[variant],
    SIZES[size],
    extra,
  );

export function Button({ variant, size, className, type = 'button', ...props }) {
  return <button type={type} className={buttonClass(variant, size, className)} {...props} />;
}

export function ButtonLink({ variant, size, className, ...props }) {
  return <Link className={buttonClass(variant, size, className)} {...props} />;
}

// ---------- Layout ----------
export function PageHeader({ title, subtitle, actions }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-ink-2">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

export function Card({ title, subtitle, action, children, className, bodyClassName, glass = false }) {
  const id = useId();
  return (
    <section
      aria-labelledby={title ? id : undefined}
      className={cx('min-w-0 rounded-2xl', glass ? 'glass-strong' : 'glass', className)}
    >
      {(title || action) && (
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 px-5 pt-5">
          <div className="min-w-0">
            {title && <h2 id={id} className="text-[15px] font-semibold text-ink">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-[13px] text-ink-2">{subtitle}</p>}
          </div>
          {action}
        </div>
      )}
      <div className={cx('p-5', bodyClassName)}>{children}</div>
    </section>
  );
}

// ---------- Forms ----------
const fieldBase =
  'rounded-lg border bg-surface h-10 px-3 text-sm text-ink transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]/40 focus-visible:border-[var(--ring)]';

export const inputClass = (hasError, extra) =>
  cx(fieldBase, 'w-full', 'placeholder:text-ink-3', hasError ? 'border-error' : 'border-line-strong hover:border-ink-3', extra);

export function Field({ label, htmlFor, hint, error, errorId, hintId, children, className }) {
  return (
    <div className={cx('min-w-0', className)}>
      <label htmlFor={htmlFor} className="mb-1.5 block text-[13px] font-medium text-ink">
        {label}
      </label>
      {children}
      {hint && !error && <p id={hintId} className="mt-1.5 text-xs text-ink-3">{hint}</p>}
      <FieldError id={errorId} message={error} />
    </div>
  );
}

export function FieldError({ id, message }) {
  return message ? (
    <p id={id} className="mt-1.5 flex items-start gap-1 text-xs text-error">
      <AlertCircle aria-hidden="true" className="mt-px size-3.5 shrink-0" />
      {message}
    </p>
  ) : null;
}

/**
 * Accessible custom select (Radix). Options: [{ value, label }]. Values must be non-empty
 * strings; use a sentinel such as 'all' for "no filter". Menus render in a portal, so
 * they never clip inside cards or dialogs.
 */
export function Select({ id, value, onValueChange, options, placeholder = 'Select', hasError, className, ariaLabel, describedBy, disabled, size = 'md' }) {
  return (
    <RSelect.Root value={value || undefined} onValueChange={onValueChange} disabled={disabled}>
      <RSelect.Trigger
        id={id}
        aria-label={ariaLabel}
        aria-invalid={hasError || undefined}
        aria-describedby={describedBy}
        className={cx(
          fieldBase,
          /(^|\s)w-/.test(className ?? '') ? '' : 'w-full',
          'flex items-center justify-between gap-2 text-left data-[placeholder]:text-ink-3 disabled:opacity-50',
          size === 'sm' && 'h-9 text-[13px]',
          hasError ? 'border-error' : 'border-line-strong hover:border-ink-3',
          className,
        )}
      >
        <span className="min-w-0 truncate"><RSelect.Value placeholder={placeholder} /></span>
        <RSelect.Icon><ChevronDown aria-hidden="true" className="size-4 shrink-0 text-ink-3" /></RSelect.Icon>
      </RSelect.Trigger>
      <RSelect.Portal>
        <RSelect.Content
          position="popper"
          sideOffset={6}
          collisionPadding={12}
          className="glass-strong anim-menu z-[60] max-h-[min(20rem,var(--radix-select-content-available-height))] min-w-[var(--radix-select-trigger-width)] overflow-hidden rounded-xl text-ink shadow-pop"
        >
          <RSelect.Viewport className="p-1">
            {options.map((o) => (
              <RSelect.Item
                key={o.value}
                value={o.value}
                className="relative flex h-9 cursor-default items-center rounded-lg pr-3 pl-8 text-sm whitespace-nowrap outline-none select-none data-[disabled]:opacity-40 data-[highlighted]:bg-brand-soft data-[highlighted]:text-ink"
              >
                <RSelect.ItemIndicator className="absolute left-2.5 inline-flex">
                  <Check aria-hidden="true" className="size-3.5 text-brand" />
                </RSelect.ItemIndicator>
                <RSelect.ItemText>{o.label}</RSelect.ItemText>
              </RSelect.Item>
            ))}
          </RSelect.Viewport>
        </RSelect.Content>
      </RSelect.Portal>
    </RSelect.Root>
  );
}

// ---------- Dialogs ----------
export function Modal({ open, onOpenChange, title, description, children, className }) {
  return (
    <RDialog.Root open={open} onOpenChange={onOpenChange}>
      <RDialog.Portal>
        <RDialog.Overlay className="anim-fade fixed inset-0 z-50 bg-[rgb(20_44_37/0.28)] backdrop-blur-[3px] dark:bg-[rgb(5_10_8/0.55)]" />
        <RDialog.Content
          className={cx(
            'glass-strong anim-pop fixed top-1/2 left-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl p-6 text-ink shadow-pop focus:outline-none',
            className,
          )}
        >
          {title && <RDialog.Title className="pr-8 text-base font-semibold">{title}</RDialog.Title>}
          {description ? (
            <RDialog.Description className="mt-1 text-sm text-ink-2">{description}</RDialog.Description>
          ) : (
            <RDialog.Description className="sr-only">{title}</RDialog.Description>
          )}
          {children}
          <RDialog.Close aria-label="Close" className="absolute top-4 right-4 grid size-8 place-items-center rounded-lg text-ink-3 hover:bg-subtle hover:text-ink">
            <X aria-hidden="true" className="size-4" />
          </RDialog.Close>
        </RDialog.Content>
      </RDialog.Portal>
    </RDialog.Root>
  );
}

export function ConfirmDialog({ open, title, children, confirmLabel = 'Confirm', onConfirm, onCancel }) {
  return (
    <Modal open={open} onOpenChange={(o) => !o && onCancel()} title={title} description={children}>
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="secondary" onClick={onCancel}>Cancel</Button>
        <Button variant="danger" onClick={onConfirm}>{confirmLabel}</Button>
      </div>
    </Modal>
  );
}

// ---------- States ----------
export function Skeleton({ className }) {
  return <div aria-hidden="true" className={cx('animate-pulse rounded-lg bg-subtle', className)} />;
}

export function LoadingBlock({ label = 'Loading…', className }) {
  const slow = useSlow(true);
  return (
    <div role="status" className={cx('space-y-3', className)}>
      <span className="sr-only">{label}</span>
      <Skeleton className="h-4 w-1/3" />
      <Skeleton className="h-24 w-full" />
      {slow && <ColdStartNote />}
    </div>
  );
}

export function ColdStartNote() {
  return <p className="text-xs text-ink-3">Waking the server. This can take up to a minute.</p>;
}

export function EmptyState({ icon: Icon, art, title, children, action, compact }) {
  return (
    <div className={cx('flex flex-col items-center text-center', compact ? 'py-8' : 'py-12')}>
      {art}
      {!art && Icon && (
        <span className="mb-3 grid size-10 place-items-center rounded-full bg-subtle text-ink-2">
          <Icon aria-hidden="true" className="size-5" strokeWidth={1.75} />
        </span>
      )}
      <p className="text-[15px] font-medium text-ink">{title}</p>
      {children && <div className="mt-1 max-w-sm text-sm text-ink-2">{children}</div>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

// Compact inline alert for failed requests. Never shown as an empty dataset.
export function ErrorState({ error, onRetry }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-error/30 bg-error-soft px-4 py-3 text-sm">
      <AlertCircle aria-hidden="true" className="size-4 shrink-0 text-error" />
      <p className="min-w-0 flex-1 text-ink">{error?.message ?? 'Something went wrong.'}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          <RotateCw aria-hidden="true" className="size-3.5" /> Retry
        </Button>
      )}
    </div>
  );
}

// ---------- Data display ----------
export function InfoTip({ text, label = 'More information' }) {
  const id = useId();
  return (
    <span className="group relative inline-flex align-middle">
      <button type="button" aria-label={label} aria-describedby={id} className="rounded-full text-ink-3 hover:text-ink-2">
        <Info aria-hidden="true" className="size-3.5" />
      </button>
      <span
        role="tooltip"
        id={id}
        className="pointer-events-none invisible absolute bottom-full left-1/2 z-40 mb-2 w-56 -translate-x-1/2 rounded-lg bg-ink px-3 py-2 text-xs leading-relaxed font-normal text-canvas opacity-0 shadow-pop transition-opacity duration-150 group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100"
      >
        {text}
      </span>
    </span>
  );
}

export function Metric({ label, value, unit, icon: Icon, info, children, loading, featured }) {
  return (
    <div className={cx('relative min-w-0 overflow-hidden rounded-2xl p-5', featured ? 'glass-strong' : 'glass transition-transform duration-200 hover:-translate-y-0.5')}>
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-[13px] font-medium text-ink-2">
          {label}
          {info && <InfoTip text={info} label={`About ${label}`} />}
        </p>
        {Icon && (
          <span className="grid size-8 place-items-center rounded-lg bg-brand-soft text-brand">
            <Icon aria-hidden="true" className="size-4" strokeWidth={1.75} />
          </span>
        )}
      </div>
      {loading ? (
        <Skeleton className="mt-3 h-8 w-24" />
      ) : (
        <p className="num mt-2 font-serif text-[2rem] leading-tight text-ink">
          {value}
          {unit && <span className="ml-1 font-sans text-sm text-ink-2">{unit}</span>}
        </p>
      )}
      {!loading && children && <div className="mt-1 text-[13px] text-ink-2">{children}</div>}
    </div>
  );
}

// Lower GWA = better. change < 0 is an improvement.
export function Change({ value }) {
  if (value === null || value === undefined) return <span className="text-ink-3">—</span>;
  const same = Math.abs(value) < 0.0001;
  const better = value < 0;
  const Icon = same ? Minus : better ? ArrowDownRight : ArrowUpRight;
  const tone = same ? 'text-ink-2' : better ? 'text-success' : 'text-warning';
  return (
    <span className={cx('num inline-flex items-center gap-1 font-medium', tone)}>
      <Icon aria-hidden="true" className="size-3.5" />
      <span className="sr-only">{same ? 'No change' : better ? 'Improved by' : 'Declined by'} </span>
      {same ? '0.0000' : `${better ? '−' : '+'}${Math.abs(value).toFixed(4)}`}
    </span>
  );
}
