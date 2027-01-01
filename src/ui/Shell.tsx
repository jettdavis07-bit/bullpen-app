/** The frame around every screen. The parts of the app are sheets in a workbook, with their tabs along the bottom. */
import { Component, type ComponentChildren, type ComponentType } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { looking, me, syncState } from '~/core/app';
import { go, landing, router } from '~/core/router';
import type { SyncState } from '~/core/store';
import { useKeys, useLoad, useMedia, useSource } from './hooks';
import { Button, Waiting } from './controls';
import { Dialogs, Toasts } from './dialogs';
import { Icon, type IconName } from './Icon';
import { Keypad } from './Keypad';
import { Popover } from './Popover';

export interface Sheet { id: string; name: string; icon: IconName; /** Other screens that belong to this tab. */ also?: string[] }
export interface Screen { load(): Promise<ComponentType>; /** Can be read by somebody who followed a link and has never been here. */ guest?: boolean; /** Fills the window: no tabs. */ full?: boolean; /** Stays on the page while the second half of the address changes, so that a search box keeps what is typed in it. */ stays?: boolean }

/** Loads with the first use: most visits never need it. */
const find = (): void => { void import('~/find/Find').then((m) => m.openFind()); };

const loaded = new Map<string, ComponentType>();
async function load(name: string, s: Screen): Promise<ComponentType> { const c = loaded.get(name) ?? (await s.load()); loaded.set(name, c); return c; }

export function Shell({ sheets, screens, welcome: Welcome }: { sheets: readonly Sheet[]; screens: Record<string, Screen>; welcome: ComponentType }) {
  const place = useSource(router), who = useSource(me), wait = useSource(looking), [fresh, startNew] = useState(false), name = screens[place.screen] ? place.screen : 'today', screen = screens[name];
  const address = `${name}-${(!screen.stays && place.arg) || ''}`, before = useRef(address), guest = !who.since && !!screen.guest;
  useTheme(who.theme);
  useEffect(() => { document.documentElement.classList.toggle('no-dock', !guest && (!!screen.full || !who.since)); document.documentElement.classList.toggle('guest', guest); }, [screen, who.since]);
  // Whoever moves with the keyboard starts at the top of the new page, and not in the tabs they came from. A page that puts the focus somewhere itself has done so by now.
  useEffect(() => {
    if (before.current === address) return;
    before.current = address;
    const at = document.activeElement;
    if (!at || at === document.body || at.closest('.dock')) document.getElementById('main')?.focus({ preventScroll: true });
  }, [address]);
  // Not in the middle of an interview or a test: those fill the window.
  useKeys((k, e) => { if (k === '/' || (k.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey)) { find(); return true; } }, !screen.full && !!who.since);
  if (!who.since && !guest && wait && !fresh) return <Looking onNew={() => startNew(true)} />;
  if (!who.since && !guest) return <><Welcome /><Dialogs /><Toasts /><Keypad /></>;
  return (
    <>
      <a class="skip" href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus(); }}>Skip to the page</a>
      <main id="main" tabIndex={-1}><Boundary key={address}><Show name={name} screen={screen} address={address} /></Boundary></main>
      {guest ? <Guest /> : !screen.full && <Tabs sheets={sheets} at={name} />}
      <Keypad /><Dialogs /><Toasts />
    </>
  );
}

/** Nothing is here yet, and the account has not said whether it holds anything. Usually that takes a second. */
function Looking({ onNew }: { onNew(): void }) {
  const [step, set] = useState(0);
  useEffect(() => { const ids = [setTimeout(() => set(1), 1200), setTimeout(() => set(2), 10_000)]; return () => ids.forEach(clearTimeout); }, []);
  return (
    <main class="welcome on-field">
      <div class="welcome-in" role="status">
        <h1>{step ? 'Looking for your work' : 'Bullpen'}</h1>
        {step > 0 && <p>What you have done is kept in your Claude account, and the account has not answered yet.</p>}
        {step > 1 && <><p>You can start new. If your work turns up after that, it comes back by itself.</p><div class="row"><Button kind="main" size="l" onClick={onNew}>Start new</Button></div></>}
      </div>
    </main>
  );
}

/** Somebody sent them one page. They can read it first, and this says what it is a part of. */
function Guest() {
  return (
    <aside class="guest-bar on-field" aria-label="About this page">
      <p>This is a page from <strong>Bullpen</strong>, which gets you ready for banking interviews, five minutes at a time.</p>
      <Button kind="main" onClick={() => go('today')}>Start</Button>
    </aside>
  );
}

function Show({ name, screen, address }: { name: string; screen: Screen; address: string }) {
  const { value: Page, error, again } = useLoad(() => load(name, screen), [name]), Now = loaded.get(name) ?? Page;
  // What fills the page can still be on its way, so it is tried again for a moment.
  useEffect(() => {
    const y = landing();
    let left = 40, id = 0;
    const land = () => { scrollTo(0, y); if (scrollY < y - 2 && left-- > 0) id = requestAnimationFrame(land); };
    land();
    return () => cancelAnimationFrame(id);
  }, [address]);
  if (error) return <div class="page read stack"><h1>This page did not load</h1><p>Bullpen may have been updated since you opened it, or your connection dropped. Try again. Your work is safe on this device.</p><div class="row"><Button kind="main" onClick={again}>Try again</Button></div></div>;
  return Now ? <Now /> : <div class="page"><Waiting>Opening</Waiting></div>;
}

function Tabs({ sheets, at }: { sheets: readonly Sheet[]; at: string }) {
  const [open, set] = useState(false), strip = useRef<HTMLDivElement>(null), on = (s: Sheet) => s.id === at || !!s.also?.includes(at);
  useEffect(() => { strip.current?.querySelector('[aria-current]')?.scrollIntoView({ inline: 'center', block: 'nearest' }); }, [at]);
  // On a narrow screen the strip fades at an edge while there are tabs past it.
  useEffect(() => {
    const el = strip.current;
    if (!el) return;
    const fade = () => { el.style.setProperty('--before', el.scrollLeft > 2 ? '28px' : '0px'); el.style.setProperty('--after', el.scrollLeft + el.clientWidth < el.scrollWidth - 2 ? '28px' : '0px'); };
    fade();
    el.addEventListener('scroll', fade, { passive: true });
    addEventListener('resize', fade);
    return () => { el.removeEventListener('scroll', fade); removeEventListener('resize', fade); };
  }, [sheets]);
  return (
    <nav class="dock" aria-label="Sheets">
      <span class="dock-all">
        <button type="button" class="icon-btn" aria-label="All sheets" title="All sheets" aria-expanded={open} onClick={() => set(!open)}><Icon name="menu" /></button>
        {open && (
          <Popover role="menu" label="All sheets" onClose={() => set(false)} width={260}>
            <button type="button" role="menuitem" class="menu-item" onClick={() => { set(false); find(); }}><Icon name="search" size={18} /><span>Find anything</span></button>
            <hr />
            {sheets.map((s) => <button key={s.id} type="button" role="menuitem" class={`menu-item${on(s) ? ' on' : ''}`} onClick={() => { set(false); go(s.id); }}><Icon name={s.icon} size={18} /><span>{s.name}</span></button>)}
            <hr />
            <button type="button" role="menuitem" class="menu-item" onClick={() => { set(false); go('preferences'); }}><Icon name="gear" size={18} /><span>Preferences</span></button>
          </Popover>
        )}
      </span>
      <div class="dock-strip" ref={strip}>
        {sheets.map((s) => <button key={s.id} type="button" class="tab" aria-current={on(s) ? 'page' : undefined} onClick={() => go(s.id)}>{s.name}</button>)}
      </div>
      <span class="dock-end">
        <Status />
        <button type="button" class="dock-find" onClick={find}><Icon name="search" size={18} /><span>Find</span><kbd aria-hidden="true">Ctrl K</kbd></button>
      </span>
    </nav>
  );
}

const WORDS: Record<SyncState, string> = { starting: 'Opening', local: 'Saved on this device', nowhere: 'This browser keeps nothing', joining: 'Ready', saving: 'Saving', saved: 'Saved', stuck: 'Not saved to your account yet' };
function Status() {
  const s = useSource(syncState);
  return <span class={`dock-status${s === 'stuck' || s === 'nowhere' ? ' stuck' : ''}`} role="status">{WORDS[s]}</span>;
}

/** The page follows the viewer's own light or dark setting unless they chose one here. */
function useTheme(theme: 'auto' | 'light' | 'dark'): void {
  const first = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    const root = document.documentElement;
    if (first.current === undefined) first.current = root.getAttribute('data-theme');
    if (theme === 'auto') { if (first.current) root.setAttribute('data-theme', first.current); else root.removeAttribute('data-theme'); } else root.setAttribute('data-theme', theme);
  }, [theme]);
}
/** Is the page dark right now, whoever decided it? */
export function useDark(): boolean {
  const system = useMedia('(prefers-color-scheme: dark)'), theme = useSource(me).theme;
  return theme === 'auto' ? (typeof document !== 'undefined' && document.documentElement.dataset.theme ? document.documentElement.dataset.theme === 'dark' : system) : theme === 'dark';
}

/** One broken screen must not take the rest down with it. */
class Boundary extends Component<{ children: ComponentChildren }, { error: Error | null }> {
  override state = { error: null as Error | null };
  static override getDerivedStateFromError(error: Error) { return { error }; }
  override componentDidCatch(e: Error) { console.error(e); }
  override render() {
    if (!this.state.error) return this.props.children;
    return <div class="page read stack"><h1>Something broke on this page</h1><p>Your answers are saved. Going back usually fixes it.</p><p class="dim small">{String(this.state.error.message).slice(0, 200)}</p><div class="row"><Button kind="main" onClick={() => this.setState({ error: null })}>Try again</Button><Button onClick={() => { this.setState({ error: null }); go('today'); }}>Back to Today</Button></div></div>;
  }
}
