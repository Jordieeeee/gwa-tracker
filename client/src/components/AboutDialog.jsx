import { useState } from 'react';
import Wordmark from './Wordmark.jsx';
import { Modal } from './ui.jsx';

const TEAM = [
  'Heartdel Maligalig',
  'Ian Gabriel Carandang',
  'John Emmanuel Dalida',
  'Kim Nicole Pilapil',
  'Mark Jordan Javier',
  'Mea Angel Magpantay',
  'Nick Aeron Comia',
  'Renier Glenn Cabello',
];

// Place the official logo file at client/public/bsu-logo.png. Hidden until it exists.
function UniversityLogo() {
  const [ok, setOk] = useState(true);
  if (!ok) return null;
  return (
    <img src="/bsu-logo.png" alt="Batangas State University logo" width="56" height="56"
      onError={() => setOk(false)} className="mx-auto mb-3 size-14 object-contain" />
  );
}

export default function AboutDialog({ open, onOpenChange }) {
  return (
    <Modal open={open} onOpenChange={onOpenChange} title="About Acadé" className="max-w-lg">
      <div className="mt-5 text-center">
        <Wordmark size="lg" />
        <p className="mt-3 font-serif text-lg text-ink-2 italic">Every grade tells a story.</p>
        <p className="mt-5 text-sm font-medium text-ink">A Cloud-Based GWA Tracker and Academic Performance Analytics System</p>
        <p className="mt-2 text-sm text-ink-2">Compute your semestral GWA, keep a record of every semester, and see how your performance changes over time.</p>

        <div className="mt-6 border-t border-line pt-5">
          <UniversityLogo />
          <p className="text-xs leading-relaxed text-ink-2">
            IT 412 – Platform Technologies<br />Batangas State University – The National Engineering University
          </p>
        </div>

        <div className="mt-5">
          <p className="text-[11px] font-medium tracking-[0.14em] text-gold-ink uppercase">Developed by</p>
          <ul className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-[13px] text-ink">
            {TEAM.map((n) => <li key={n}>{n}</li>)}
          </ul>
        </div>

        <p className="mt-5 rounded-xl bg-warning-soft px-4 py-2.5 text-xs leading-relaxed text-ink">
          A student project, not endorsed by the university. Standing shown is indicative only.
        </p>
      </div>
    </Modal>
  );
}
