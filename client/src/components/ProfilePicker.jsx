import { useNavigate } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { ButtonLink, Select } from './ui.jsx';
import { usePrefs } from '../lib/prefs.jsx';

const NEW = '__new__';

// The ONE academic profile selector (in the header). A nickname groups public demo
// records; it is not an account. "New profile" opens the calculator: the profile is
// created when its first semester is saved.
export default function ProfilePicker({ showGetStarted = true }) {
  const { prefs, update, profiles } = usePrefs();
  const navigate = useNavigate();
  const known = profiles.list.map((p) => p.alias);
  const current = prefs.profile && known.find((a) => a.toLowerCase() === prefs.profile.toLowerCase());
  const list = prefs.profile && !current ? [prefs.profile, ...known] : known;

  if (profiles.status === 'ready' && list.length === 0) {
    if (!showGetStarted) return null;
    return (
      <ButtonLink to="/calculator" size="sm" variant="secondary">
        <Sparkles aria-hidden="true" className="size-3.5 text-gold-ink" /> Get started
      </ButtonLink>
    );
  }

  return (
    <Select
      ariaLabel="Academic profile"
      size="sm"
      className="w-40 sm:w-48"
      value={current || prefs.profile}
      disabled={profiles.status === 'loading' && list.length === 0}
      placeholder={profiles.status === 'loading' ? 'Loading…' : profiles.status === 'error' ? 'Profiles unavailable' : 'Choose profile'}
      onValueChange={(v) => {
        if (v === NEW) navigate('/calculator?new=1');
        else update({ profile: v });
      }}
      options={[...list.map((a) => ({ value: a, label: a })), { value: NEW, label: '+ New profile' }]}
    />
  );
}
