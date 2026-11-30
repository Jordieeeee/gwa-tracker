import { cx } from './ui.jsx';

// Text wordmark: serif "Acad" with an italic, gold-accented "é". Always keeps the accent.
export default function Wordmark({ className, size = 'md' }) {
  return (
    <span aria-label="Acadé" role="img" className={cx('font-serif leading-none tracking-tight text-ink', size === 'lg' ? 'text-4xl' : 'text-[1.6rem]', className)}>
      <span aria-hidden="true">
        Acad<span className="relative italic text-brand">
          é
          <span className="absolute -bottom-1 left-[0.1em] right-[0.05em] h-px bg-gold" />
        </span>
      </span>
    </span>
  );
}
