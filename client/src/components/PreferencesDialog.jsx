import { Sun, Moon, Monitor } from 'lucide-react';
import { usePrefs } from '../lib/prefs.jsx';
import { useToast } from '../lib/toast.jsx';
import { SEMESTERS, SEMESTER_LABELS } from '../../../shared/constants.js';
import { Button, Field, Modal, Select, cx } from './ui.jsx';
import YearSelect from './YearSelect.jsx';

export default function PreferencesDialog({ open, onOpenChange }) {
  const { prefs, update, reset } = usePrefs();
  const toast = useToast();

  return (
    <Modal open={open} onOpenChange={onOpenChange} title="Preferences" description="Saved in this browser only.">
      <div className="mt-5 space-y-5">
        <div>
          <p id="pref-theme" className="mb-1.5 text-[13px] font-medium text-ink">Appearance</p>
          <div role="radiogroup" aria-labelledby="pref-theme" className="grid grid-cols-3 gap-1 rounded-xl border border-line bg-canvas p-1">
            {[['light', 'Light', Sun], ['dark', 'Dark', Moon], ['system', 'System', Monitor]].map(([v, label, Icon]) => (
              <button key={v} type="button" role="radio" aria-checked={prefs.theme === v} onClick={() => update({ theme: v })}
                className={cx('flex h-9 items-center justify-center gap-1.5 rounded-lg text-[13px] transition-colors duration-150',
                  prefs.theme === v ? 'bg-surface font-medium text-ink shadow-card' : 'text-ink-2 hover:text-ink')}>
                <Icon aria-hidden="true" className="size-3.5" /> {label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Default academic year" htmlFor="pref-ay">
            <YearSelect id="pref-ay" allowCurrent value={prefs.defaultYear} onValueChange={(v) => update({ defaultYear: v })} />
          </Field>
          <Field label="Default semester" htmlFor="pref-sem">
            <Select id="pref-sem" value={prefs.defaultSemester || '1ST'} onValueChange={(v) => update({ defaultSemester: v })}
              options={SEMESTERS.map((s) => ({ value: s, label: SEMESTER_LABELS[s] }))} />
          </Field>
        </div>

        <p className="text-xs leading-relaxed text-ink-3">Records are public demo data. Use a nickname and sample grades.</p>

        <div className="flex justify-between gap-2 border-t border-line pt-4">
          <Button variant="ghost" onClick={() => { reset(); toast('Preferences reset.'); }}>Reset preferences</Button>
          <Button onClick={() => onOpenChange(false)}>Done</Button>
        </div>
      </div>
    </Modal>
  );
}
