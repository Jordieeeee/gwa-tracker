import { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation, Link } from 'react-router-dom';
import { LayoutGrid, Calculator, ChartLine, BookOpen, SlidersHorizontal, Info, Menu, X } from 'lucide-react';
import Wordmark from './Wordmark.jsx';
import ProfilePicker from './ProfilePicker.jsx';
import PreferencesDialog from './PreferencesDialog.jsx';
import AboutDialog from './AboutDialog.jsx';
import { cx } from './ui.jsx';

const NAV = [
  { to: '/', label: 'Overview', icon: LayoutGrid, end: true },
  { to: '/calculator', label: 'GWA Calculator', icon: Calculator },
  { to: '/analytics', label: 'Performance Analytics', icon: ChartLine },
  { to: '/records', label: 'Academic Records', icon: BookOpen },
];

function pageTitle(pathname) {
  if (/^\/records\/.+/.test(pathname)) return 'Record details';
  return NAV.find((n) => (n.end ? pathname === n.to : pathname.startsWith(n.to)))?.label ?? 'Not found';
}

function SidebarContent({ onNavigate, onPrefs, onAbout }) {
  return (
    <div className="flex h-full flex-col">
      <div className="px-6 pt-7 pb-8">
        <Link to="/" onClick={onNavigate} className="inline-block rounded"><Wordmark /></Link>
      </div>
      <nav aria-label="Main" className="flex-1 space-y-1 px-3">
        {NAV.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink key={item.to} to={item.to} end={item.end} onClick={onNavigate}
              className={({ isActive }) => cx(
                'group relative flex h-10 items-center gap-3 rounded-xl px-3 text-sm transition-colors duration-150',
                isActive ? 'glass-strong font-medium text-ink' : 'text-ink-2 hover:bg-surface/60 hover:text-ink',
              )}>
              {({ isActive }) => (
                <>
                  {isActive && <span aria-hidden="true" className="absolute inset-y-2.5 left-0 w-0.5 rounded-full bg-gold" />}
                  <Icon aria-hidden="true" className={cx('size-4', isActive ? 'text-brand' : 'text-ink-3 group-hover:text-ink-2')} strokeWidth={1.75} />
                  {item.label}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>
      <div className="space-y-0.5 border-t border-line px-3 py-3">
        {[['Preferences', SlidersHorizontal, onPrefs], ['About Acadé', Info, onAbout]].map(([label, Icon, fn]) => (
          <button key={label} type="button" onClick={fn}
            className="flex h-9 w-full items-center gap-3 rounded-xl px-3 text-[13px] text-ink-2 transition-colors duration-150 hover:bg-subtle hover:text-ink">
            <Icon aria-hidden="true" className="size-4 text-ink-3" strokeWidth={1.75} />
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function Shell({ children }) {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const drawerRef = useRef(null);
  const menuBtn = useRef(null);
  const title = pageTitle(pathname);

  useEffect(() => {
    document.title = title === 'Overview' ? 'Acadé — Every grade tells a story' : `${title} · Acadé`;
  }, [title]);
  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return undefined;
    drawerRef.current?.querySelector('a')?.focus();
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    const btn = menuBtn.current;
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      btn?.focus();
    };
  }, [open]);

  const sidebarProps = {
    onPrefs: () => { setOpen(false); setPrefsOpen(true); },
    onAbout: () => { setOpen(false); setAboutOpen(true); },
  };

  return (
    <div className="min-h-dvh">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[70] focus:rounded-lg focus:bg-surface focus:px-3 focus:py-2 focus:shadow-pop">
        Skip to content
      </a>

      <aside className="fixed inset-y-0 left-0 hidden w-60 border-r border-[var(--glass-line)] bg-sidebar/70 backdrop-blur-xl lg:block">
        <SidebarContent {...sidebarProps} />
      </aside>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-[rgb(10_18_14/0.45)]" onClick={() => setOpen(false)} aria-hidden="true" />
          <div ref={drawerRef} role="dialog" aria-modal="true" aria-label="Navigation" className="absolute inset-y-0 left-0 w-72 max-w-[85vw] border-r border-line bg-sidebar shadow-pop">
            <button type="button" onClick={() => setOpen(false)} aria-label="Close navigation" className="absolute top-5 right-3 grid size-10 place-items-center rounded-xl text-ink-2 hover:bg-subtle">
              <X aria-hidden="true" className="size-5" />
            </button>
            <SidebarContent onNavigate={() => setOpen(false)} {...sidebarProps} />
          </div>
        </div>
      )}

      <div className="lg:pl-60">
        <header className="glass sticky top-0 z-40 !border-x-0 !border-t-0">
          <div className="mx-auto flex h-14 max-w-6xl items-center gap-2 px-4 sm:px-6 lg:px-8">
            <button ref={menuBtn} type="button" onClick={() => setOpen(true)} aria-label="Open navigation" aria-expanded={open}
              className="-ml-2 grid size-10 shrink-0 place-items-center rounded-xl text-ink-2 hover:bg-subtle lg:hidden">
              <Menu aria-hidden="true" className="size-5" />
            </button>
            <Link to="/" className="shrink-0 lg:hidden"><Wordmark className="!text-xl" /></Link>
            <nav aria-label="Breadcrumb" className="hidden items-center gap-2 text-[13px] lg:flex">
              <Link to="/" className="text-ink-3 hover:text-ink-2">Acadé</Link>
              <span aria-hidden="true" className="text-ink-3">/</span>
              <span aria-current="page" className="font-medium text-ink-2">{title}</span>
            </nav>
            <div className="ml-auto flex min-w-0 items-center gap-2">
              <span className="hidden text-[13px] text-ink-3 sm:inline">Profile</span>
              <ProfilePicker showGetStarted={!['/', '/calculator'].includes(pathname)} />
            </div>
          </div>
        </header>
        <main id="main" tabIndex={-1} className="mx-auto max-w-6xl px-4 py-6 focus:outline-none sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>

      <PreferencesDialog open={prefsOpen} onOpenChange={setPrefsOpen} />
      <AboutDialog open={aboutOpen} onOpenChange={setAboutOpen} />
    </div>
  );
}
