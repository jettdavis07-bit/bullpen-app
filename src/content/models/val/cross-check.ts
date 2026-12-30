/** Comps and a DCF for the same company on one page, and what each of them says about the other. */
import type { ModelTask } from '~/core/model';
import type { Rng } from '~/core/rng';
import { buildBook, cell, entry, row, section, sheet, table, type Written } from '~/sheet/engine';
import { laidOut, reading, type Where } from '../kit';

export const YEARS = [2027, 2028, 2029, 2030, 2031] as const;
const NAMES = [['aldwick', 'Aldwick Pipe'], ['birch', 'Birchline Fixtures'], ['copper', 'Coppergate Supply'], ['dray', 'Draymoor Valve'], ['elm', 'Elmsworth Tile'], ['forge', 'Forgehill Tools']] as const;
export interface Both { peers: readonly { key: string; name: string; value: number; ebitda: number }[]; ebitda: readonly number[]; fcf: readonly number[]; wacc: number; g: number; netDebt: number; shares: number }
export function draw(rng: Rng): Both {
  const tenth = (x: number): number => Math.round(x * 10) / 10, wacc = rng.step(0.085, 0.095, 0.005), g = rng.step(0.025, 0.03, 0.005);
  let e = rng.step(110, 200, 10);
  const ebitda = [0.08, 0.07, 0.06, 0.05, 0.04].map((x) => tenth((e *= 1 + x + rng.pick([-0.01, 0, 0.01])))), kept = rng.step(0.42, 0.47, 0.01), fcf = ebitda.map((x, i) => tenth(x * (kept + 0.02 * i)));
  const worth = fcf.reduce((sum, x, i) => sum + x / (1 + wacc) ** (i + 1), 0) + (fcf[4] * (1 + g)) / (wacc - g) / (1 + wacc) ** 5;
  // The DCF is the hopeful one: the peers trade 8% to 20% below what it says.
  const middle = worth / ebitda[0] / rng.float(1.08, 1.2, 2), off = rng.shuffle([-1.9, -0.9, -0.2, 0.2, 0.9, 1.9]);
  const peers = NAMES.map(([key, name], i) => { const own = rng.step(60, 420, 10); return { key, name, ebitda: own, value: Math.round((own * (middle + off[i])) / 5) * 5 }; });
  const netDebt = Math.round((worth * rng.float(0.18, 0.3, 2)) / 10) * 10;
  return { peers, ebitda, fcf, wacc, g, netDebt, shares: Math.round((worth - netDebt) / rng.int(25, 60)) };
}

export function build(c: Both): Written {
  return buildBook({
    years: { ahead: [...YEARS] },
    sheets: [sheet('Model', [
      section('What the market pays'),
      table('peers', 'Peer', [{ key: 'value', label: 'Enterprise value' }, { key: 'own', label: 'EBITDA in 2027' }, { key: 'multiple', label: 'Multiple', formula: '=value/own', style: 'multiple' }], c.peers.map((p) => entry(p.key, p.name, [p.value, p.ebitda])), [
        { key: 'q3', label: '75th percentile', formula: '=QUARTILE(column,3)', columns: ['multiple'], style: 'total' },
        { key: 'median', label: 'Median', formula: '=MEDIAN(column)', columns: ['multiple'] },
        { key: 'q1', label: '25th percentile', formula: '=QUARTILE(column,1)', columns: ['multiple'] },
      ]),
      section('Wrenfield'),
      cell('wacc', 'WACC', c.wacc, 'percent'),
      cell('g', 'Growth of the cash after 2031, forever', c.g, 'percent'),
      cell('net_debt', 'Net debt', c.netDebt),
      cell('shares', 'Diluted shares', c.shares, 'shares'),
      cell('today', 'Valued at the end of', 2026, { style: 'switch', unit: '' }),
      row('ebitda', 'EBITDA', c.ebitda),
      row('fcf', 'Unlevered free cash flow', c.fcf),
      row('factor', 'Discount factor', '=1/(1+wacc)^(year-today)', 'factor'),
      row('pv', 'Present value', '=fcf*factor'),
      cell('sum_pv', 'Five years together', '=SUM(ahead(pv))', 'total'),
      cell('tv', 'Terminal value, in 2031', '=last(fcf)*(1+g)/(wacc-g)'),
      cell('tv_pv', 'Terminal value, today', '=tv*last(factor)'),
      section('Side by side'),
      table('views', 'What Wrenfield is worth', [{ key: 'low', label: 'Peers, 25th percentile' }, { key: 'mid', label: 'Peers, median' }, { key: 'high', label: 'Peers, 75th percentile' }, { key: 'dcf', label: 'DCF' }], [
        { key: 'ev', label: 'Enterprise value', cells: { low: '=at(q1,multiple)*first(ebitda)', mid: '=at(median,multiple)*first(ebitda)', high: '=at(q3,multiple)*first(ebitda)', dcf: '=sum_pv+tv_pv' } },
      ], [
        { key: 'equity', label: 'Equity value', formula: '=ev-net_debt' },
        { key: 'per_share', label: 'Per share', formula: '=equity/shares', style: 'total price' },
      ]),
      section('What one says about the other'),
      cell('implied', 'The DCF stands for this multiple of 2027 EBITDA', '=at(ev,dcf)/first(ebitda)', 'multiple'),
      cell('gap', 'DCF price above or below the median', '=at(per_share,dcf)/at(per_share,mid)-1', 'percent'),
      cell('need', 'Terminal value in 2031 that would give the median', '=(at(ev,mid)-sum_pv)/last(factor)'),
      cell('slow', 'Growth forever that would give the median', '=(need*wacc-last(fcf))/(need+last(fcf))', 'percent'),
    ], { title: 'Wrenfield Plumbing Supply: peers against the DCF' })],
  });
}

const views = (key: string): Where[] => (['low', 'mid', 'high', 'dcf'] as const).map((c) => [key, c]);
export const models: ModelTask[] = [{
  id: 'val.cross-check', kind: 'test', title: 'Comps against a DCF', blurb: 'Two methods, two prices, twenty minutes. Build both and find out what they disagree about.',
  skills: ['val.methods', 'dcf.tv', 'val.comps'], level: 2, minutes: 20, from: 'dana',
  note: 'Renata sees the client at four. The peers say one price for Wrenfield and the DCF says a higher one, and she will be asked why. The numbers are in, the labels are in, and the formulas are yours.\n\nCash counts at the end of each year, and we stand at the end of 2026. The peers are priced on EBITDA of 2027, so use Wrenfield’s 2027 as well. For the percentiles, use QUARTILE.\n\nThe last two lines matter most. Take the value the peers’ median gives, take off what the five years are worth, and see which terminal value would be left in 2031. Then ask how fast the cash would have to grow to be worth that. It is the growth formula turned around.',
  make(rng) {
    const w = build(draw(rng)), { n, x, pct } = reading(w), d = (c: string): string => `$${n('per_share', c).toFixed(2)}`;
    return laidOut(w, ['multiple', 'factor', 'pv', 'sum_pv', 'tv', 'tv_pv', ...views('ev'), ...views('equity'), ...views('per_share'), 'implied', 'gap', 'need', 'slow'],
      `The peers’ median says ${d('mid')} a share and the DCF ${d('dcf')}, at ${x('implied')} EBITDA. For the DCF to agree, the cash after 2031 would have to grow ${pct('slow', undefined, 1)} a year and not ${pct('g', undefined, 1)}. That is what they disagree about.`, { per_share: 2, sum_pv: 2, tv: 2, implied: 2, slow: 3 });
  },
  say: 'When a DCF and the comps disagree, I turn one into the other’s terms. I divide the DCF’s enterprise value by EBITDA to see which multiple it stands for, and I hold that against the peers. Then I go the other way and ask which growth rate would make the DCF land on the market’s number. If it takes half a point less growth, they agree well enough. If it takes no growth at all, somebody’s forecast is wrong, and I want to know whose.',
}];
