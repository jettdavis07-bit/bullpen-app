/** The number pad for phones and tablets. Sits at the bottom of the screen while a cell is active. */
import { useEffect } from 'preact/hooks';
import { useSource } from './hooks';
import { Icon } from './Icon';
import { keypad } from './pad';

const KEYS = ['7', '8', '9', '4', '5', '6', '1', '2', '3', '-', '0', '.'];

export function Keypad() {
  const t = useSource(keypad), up = !!t;
  useEffect(() => {
    document.documentElement.classList.toggle('pad-up', up);
    if (up) setTimeout(() => keypad.get()?.input.closest('.cell')?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 80);
  }, [up, t?.input]);
  if (!t) return null;
  // The pad must never take the focus away from the cell.
  const hold = (e: Event) => e.preventDefault();
  return (
    <div class="pad" onPointerDown={hold} onMouseDown={hold} role="group" aria-label={`Number pad for ${t.label}`}>
      <div class="pad-keys">
        {KEYS.map((k) => <button key={k} type="button" tabIndex={-1} class="pad-key" onClick={() => keypad.press(k)} aria-label={k === '-' ? 'Change the sign' : k === '.' ? 'Point' : k}>{k === '-' ? '+/−' : k}</button>)}
      </div>
      <div class="pad-side">
        <button type="button" tabIndex={-1} class="pad-key" onClick={() => keypad.press('back')} aria-label="Delete the last digit"><Icon name="back" /></button>
        <button type="button" tabIndex={-1} class="pad-key pad-small" onClick={() => t.input.blur()}>Hide</button>
        <button type="button" tabIndex={-1} class="pad-key pad-go" onClick={() => (t.enter ? t.enter() : t.input.blur())}>{t.enter ? 'Next' : 'Done'}</button>
      </div>
    </div>
  );
}
