import { useEffect, useState } from 'react';
import { inputClass, cx } from './ui.jsx';
import { currentAcademicYear } from '../format.js';

// Academic year as one field: type (or step with ↑/↓) the starting year; the
// second year fills itself in. Emits "2030-2031" once 4 digits are entered,
// otherwise the raw partial text so validation can flag it. Any year is allowed;
// the shared schema and the server still check the format.
export default function YearSelect({ id, value, onValueChange, allowCurrent, hasError, describedBy }) {
  const start = /^\d{4}-\d{4}$/.test(value ?? '') ? value.slice(0, 4) : value ?? '';
  const [text, setText] = useState(start);
  useEffect(() => setText(start), [start]);

  const emit = (raw) => {
    const digits = raw.replace(/\D/g, '').slice(0, 4);
    setText(digits);
    if (digits.length === 4) onValueChange(`${digits}-${Number(digits) + 1}`);
    else onValueChange(allowCurrent && digits === '' ? '' : digits);
  };
  const step = (d) => {
    const base = /^\d{4}$/.test(text) ? Number(text) : Number(currentAcademicYear().slice(0, 4));
    emit(String(base + d));
  };

  const end = /^\d{4}$/.test(text) ? Number(text) + 1 : null;
  return (
    <div className={cx(inputClass(hasError), 'flex items-center gap-1 !px-0 focus-within:ring-2 focus-within:ring-[var(--ring)]/40 focus-within:border-[var(--ring)]')}>
      <input
        id={id}
        value={text}
        onChange={(e) => emit(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowUp') { e.preventDefault(); step(1); }
          if (e.key === 'ArrowDown') { e.preventDefault(); step(-1); }
        }}
        inputMode="numeric"
        autoComplete="off"
        maxLength={4}
        placeholder={allowCurrent ? currentAcademicYear().slice(0, 4) : 'YYYY'}
        aria-invalid={hasError || undefined}
        aria-describedby={describedBy}
        className="num h-full w-[4.5ch] min-w-0 flex-none bg-transparent pl-3 outline-none placeholder:text-ink-3"
      />
      <span aria-hidden="true" className={cx('num flex-1 text-ink-2', end === null && 'text-ink-3')}>
        – {end ?? (allowCurrent && !text ? `${Number(currentAcademicYear().slice(0, 4)) + 1} (current)` : 'YYYY')}
      </span>
      <span className="flex flex-col pr-1">
        <button type="button" tabIndex={-1} aria-label="Next year" onClick={() => step(1)} className="px-1.5 text-[10px] leading-3 text-ink-3 hover:text-ink">▲</button>
        <button type="button" tabIndex={-1} aria-label="Previous year" onClick={() => step(-1)} className="px-1.5 text-[10px] leading-3 text-ink-3 hover:text-ink">▼</button>
      </span>
    </div>
  );
}
