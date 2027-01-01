/** What a person is likely to be asked at a firm of this kind, and what they can already answer. Questions come from the shared bank. */
import type { CatalogItem } from '~/core/catalog';
import { chance, type Attempt, type Mind } from '~/core/mastery';
import { hash } from '~/core/rng';
import { topicOf, type SkillId } from '~/core/skills';
import type { Meeting } from './ask';
import type { Kind } from './data';

type Mix = Partial<Record<SkillId, number>>;
/** The core technical skills most likely to come up in a first round, and their relative weights. */
export const CLASSIC_WEIGHTS: Mix = { 'acct.link': 8, 'acct.da': 6, 'ev.bridge': 7, 'val.methods': 7, 'dcf.fcf': 6, 'acct.wc': 4, 'dcf.wacc': 4, 'ev.moves': 4, 'val.multiples': 3 };
/** A call is about the person. An interview adds the technical questions that come up in nearly every first round. */
const MIX: Record<Meeting, Mix> = {
  call: { 'fit.story': 10, 'fit.why': 9, 'fit.deals': 5, 'desk.role': 4, 'fit.markets': 2, 'mkts.macro': 2 },
  interview: { 'fit.story': 10, 'fit.why': 9, 'fit.behav': 6, 'fit.deals': 4, ...CLASSIC_WEIGHTS },
};
const EXTRA: Partial<Record<Kind, Mix>> = {
  energy: { 'energy.nav': 7, 'energy.basics': 6, 'energy.metrics': 5, 'energy.reserves': 4 }, credit: { 'mkts.rx': 7, 'mkts.credit': 6, 'acct.debt': 4 }, fund: { 'lbo.basics': 8, 'lbo.returns': 6, 'lbo.value': 4 },
  boutique: { 'ma.process': 6, 'desk.role': 4 }, middle: { 'ma.process': 6, 'acct.qoe': 5 }, large: { 'ma.accretion': 6, 'mkts.equity': 3 }, sector: { 'val.sectors': 6, 'val.multiples': 5 },
};

/** The questions most worth being ready for, the likeliest first. One to a skill, so the list covers ground. */
export function likely(catalog: readonly CatalogItem[], kind: Kind | '', meeting: Meeting, count = meeting === 'call' ? 5 : 9): CatalogItem[] {
  const mix: Mix = { ...MIX[meeting] };
  for (const [id, w] of Object.entries((kind && EXTRA[kind]) || {}) as [SkillId, number][]) mix[id] = Math.max(mix[id] ?? 0, meeting === 'call' ? w - 3 : w);
  const best = new Map<SkillId, CatalogItem>();
  for (const c of catalog) if (c.type === 'question' && mix[c.skills[0]] && better(c, best.get(c.skills[0]))) best.set(c.skills[0], c);
  return [...best].map(([id, c]) => ({ c, w: mix[id]! + c.asks / 10 })).sort((a, b) => b.w - a.w || a.c.item.localeCompare(b.c.item)).slice(0, count).map((x) => x.c);
}
const better = (a: CatalogItem, b: CatalogItem | undefined): boolean => !b || a.asks > b.asks || (a.asks === b.asks && (a.level < b.level || (a.level === b.level && a.item < b.item)));
export const aboutYou = (c: CatalogItem): boolean => { const t = topicOf(c.skills[0]); return t === 'fit' || t === 'desk'; };

/** Up to ten short things they got right last time and would very likely get right again, for the morning of an interview. */
export function easyOnes(catalog: readonly CatalogItem[], mind: Mind, count = 10, seed: string = ''): { item: CatalogItem; quick: boolean }[] {
  const last = new Map<string, Attempt>(), perSkill = new Map<SkillId, number>(), out: { item: CatalogItem; quick: boolean }[] = [];
  for (const a of mind.attempts) last.set(a.item, a);
  const rows = catalog.flatMap((c) => {
    const a = last.get(c.item), s = mind.skills.get(c.skills[0]), quick = c.type === 'question' && !!c.quick, seconds = quick ? 35 : c.seconds;
    if (!a || !a.right || a.sure === 0 || !s || seconds > 90 || (c.kind === 'recall' && !quick)) return [];
    const p = chance(s, c.level);
    return p >= 0.72 ? [{ c, quick, p: p + (a.sure === 2 ? 0.05 : 0) - seconds / 2000 + (hash(seed + c.item) % 100) / 2500 }] : [];
  }).sort((a, b) => b.p - a.p);
  for (const most of [2, 99]) for (const r of rows) {
    const id = r.c.skills[0], used = perSkill.get(id) ?? 0;
    if (out.length >= count || used >= most || out.some((x) => x.item === r.c)) continue;
    perSkill.set(id, used + 1);
    out.push({ item: r.c, quick: r.quick });
  }
  return out;
}
