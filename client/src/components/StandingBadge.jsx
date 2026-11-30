import { STANDING_LABELS } from '../../../shared/constants.js';
import { cx } from './ui.jsx';

const STYLES = {
  DEANS_LISTER: 'bg-[color-mix(in_srgb,var(--gold)_18%,transparent)] text-gold-ink border-gold/40',
  GOOD_STANDING: 'bg-success-soft text-success border-success/25',
  HAS_DEFICIENCY: 'bg-warning-soft text-warning border-warning/30',
  NOT_COMPUTABLE: 'bg-subtle text-ink-2 border-line-strong',
};

// Text label, so meaning never depends on color. Standing is indicative: the rules are placeholders.
export default function StandingBadge({ standing, className }) {
  return (
    <span className={cx('inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap', STYLES[standing] ?? STYLES.NOT_COMPUTABLE, className)}>
      {STANDING_LABELS[standing] ?? standing}
    </span>
  );
}
