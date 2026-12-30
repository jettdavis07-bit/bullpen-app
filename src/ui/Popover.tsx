/** A small card beside the thing that opened it. On a phone it comes up from the bottom instead. */
import { createPortal } from 'preact/compat';
import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { usePhone } from './hooks';

interface Props { id?: string; label: string; onClose(): void; children: ComponentChildren; /** Lines up with this edge of what opened it. */ align?: 'start' | 'end'; width?: number; /** Menus take the arrow keys. */ role?: 'dialog' | 'menu' }

export function Popover({ id, label, onClose, children, align = 'start', width = 320, role = 'dialog' }: Props) {
  const spot = useRef<HTMLSpanElement>(null), box = useRef<HTMLDivElement>(null), phone = usePhone(), [at, place] = useState<{ x: number; y: number; above: boolean } | null>(null);
  useLayoutEffect(() => {
    if (phone) return;
    const from = spot.current?.parentElement?.getBoundingClientRect(), b = box.current;
    if (!from || !b) return;
    const w = Math.min(width, innerWidth - 24), h = b.offsetHeight, room = innerHeight - from.bottom, above = room < h + 16 && from.top > room;
    const x = Math.max(12, Math.min(innerWidth - w - 12, align === 'end' ? from.right - w : from.left - 8));
    place({ x, y: above ? Math.max(12, from.top - h - 8) : from.bottom + 8, above });
  }, [phone, children]);
  useEffect(() => {
    const opener = spot.current?.parentElement?.querySelector<HTMLElement>('button, [tabindex]') ?? null, first = box.current?.querySelector<HTMLElement>('[data-first], button, a, input') ?? box.current;
    first?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onClose(); opener?.focus({ preventScroll: true }); }
      if (role === 'menu' && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
        const xs = [...(box.current?.querySelectorAll<HTMLElement>('[role^=menuitem]') ?? [])], i = xs.indexOf(document.activeElement as HTMLElement);
        e.preventDefault();
        xs[(i + (e.key === 'ArrowDown' ? 1 : -1) + xs.length) % xs.length]?.focus();
      }
      if (e.key === 'Tab' && box.current) {
        const xs = [...box.current.querySelectorAll<HTMLElement>('button, a[href], input, textarea, select, [tabindex="0"]')];
        if (!xs.length || (!e.shiftKey && document.activeElement === xs[xs.length - 1]) || (e.shiftKey && document.activeElement === xs[0])) { onClose(); opener?.focus({ preventScroll: true }); }
      }
    };
    const away = (e: PointerEvent) => { const t = e.target as Node; if (!box.current?.contains(t) && !spot.current?.parentElement?.contains(t)) onClose(); };
    const scrolled = (e: Event) => { if (!phone && !(e.target instanceof Node && box.current?.contains(e.target))) onClose(); };
    addEventListener('keydown', key, true);
    addEventListener('pointerdown', away, true);
    addEventListener('scroll', scrolled, { capture: true, passive: true });
    return () => { removeEventListener('keydown', key, true); removeEventListener('pointerdown', away, true); removeEventListener('scroll', scrolled, true); };
  }, []);
  return (
    <>
      <span ref={spot} hidden />
      {createPortal(
        <>
          {phone && <div class="veil" />}
          <div ref={box} id={id} role={role} aria-label={label} tabIndex={-1} class={`pop${phone ? ' pop-sheet' : ''}${role === 'menu' ? ' pop-menu' : ''}`} style={phone ? undefined : { inlineSize: `${width}px`, left: `${at?.x ?? 0}px`, top: `${at?.y ?? 0}px`, visibility: at ? 'visible' : 'hidden' }}>
            {children}
          </div>
        </>,
        document.body,
      )}
    </>
  );
}
