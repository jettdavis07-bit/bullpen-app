/** A discount rate from scratch: peers' betas with the debt taken out, our own debt put in, the cost of equity, and the blend. */
import type { ModelTask } from '~/core/model';
import type { Rng } from '~/core/rng';
import { buildBook, cell, entry, section, sensitivity, sheet, table, type Written } from '~/sheet/engine';
import { lab, reading } from '../kit';

const NAMES = [['alder', 'Aldermoor Boats'], ['brack', 'Bracken Outdoors'], ['cobble', 'Cobblestone Bikes'], ['drift', 'Driftless Camping'], ['ember', 'Emberly Skis']] as const;
export interface Peer { key: string; name: string; beta: number; debt: number; equity: number }
export interface Rates { peers: readonly Peer[]; tax: number; weight: number; riskFree: number; premium: number; size: number; debtCost: number }
export function draw(rng: Rng): Rates {
  const asset = rng.float(0.88, 1.05, 2), off = rng.shuffle([-0.12, -0.05, 0, 0.06, 0.13]);
  const peers = NAMES.map(([key, name], i): Peer => {
    const equity = rng.step(600, 3200, 50), ratio = [0.05, 0.2, 0.35, 0.6, 0.9][i] * rng.float(0.85, 1.15, 2), debt = Math.round((equity * ratio) / 10) * 10;
    return { key, name, equity, debt, beta: Math.round((asset + off[i]) * (1 + (0.75 * debt) / equity) * 100) / 100 };
  });
  return { peers: rng.shuffle(peers), tax: 0.25, weight: rng.step(0.25, 0.4, 0.05), riskFree: rng.step(0.048, 0.053, 0.001), premium: rng.step(0.045, 0.055, 0.005), size: rng.step(0.01, 0.02, 0.005), debtCost: rng.step(0.068, 0.078, 0.002) };
}

export function build(r: Rates): Written {
  return buildBook({
    sheets: [sheet('Model', [
      section('What the peers tell us'),
      table('peers', 'Peer', [
        { key: 'beta', label: 'Beta as traded', num: '0.00_)' }, { key: 'debt', label: 'Debt' }, { key: 'equity', label: 'Equity value' },
        { key: 'ratio', label: 'Debt to equity', formula: '=debt/equity', style: 'percent' },
        { key: 'asset', label: 'Beta without debt', formula: '=beta/(1+(1-tax)*ratio)', num: '0.00_)' },
      ], r.peers.map((p) => entry(p.key, p.name, [p.beta, p.debt, p.equity])), [{ key: 'median', label: 'Median', formula: '=MEDIAN(column)', columns: ['beta', 'asset'], style: 'total' }]),
      section('What we assume for our company'),
      cell('tax', 'Tax rate', r.tax, 'percent'),
      cell('weight', 'Debt, share of all its capital', r.weight, 'percent'),
      cell('risk_free', 'Yield on ten-year Treasuries', r.riskFree, 'percent'),
      cell('premium', 'What stocks pay above Treasuries', r.premium, 'percent'),
      cell('size', 'Extra for a small company', r.size, 'percent'),
      cell('debt_cost', 'Interest rate on its debt', r.debtCost, 'percent'),
      section('Cost of equity'),
      cell('own_beta', 'Beta with our debt', '=at(median,asset)*(1+(1-tax)*weight/(1-weight))', { num: '0.00_)', unit: '' }),
      cell('equity_cost', 'Cost of equity', '=risk_free+own_beta*premium+size', 'percent'),
      section('Weighted average cost of capital'),
      cell('after_tax', 'Cost of debt after tax', '=debt_cost*(1-tax)', 'percent'),
      cell('wacc', 'WACC', '=(1-weight)*equity_cost+weight*after_tax', 'total percent'),
      sensitivity('mix', 'If it had less debt, or more', { of: ['own_beta', 'equity_cost', 'wacc'], down: ['weight', [0, 0.1, 0.2, 0.3, 0.4, 0.5]] }),
    ], { title: 'Stillwater Paddle Company: discount rate' })],
  });
}

export const models: ModelTask[] = [{
  id: 'dcf.wacc', kind: 'lab', title: 'WACC from the peers’ betas', blurb: 'Take the debt out of five betas, put our own in, and build the rate a DCF is discounted at.',
  skills: ['dcf.wacc', 'dcf.capm'], level: 2, minutes: 12, from: 'dana',
  note: 'Stillwater makes canoes and paddles, and it is private, so it has no beta. We borrow one from companies that are traded.\n\nThe catch is debt. Shareholders are paid last, so debt makes a stock jumpier, and a beta from the market has each company’s own debt in it. Take that out, find the beta of the business by itself, and put Stillwater’s debt back in. After that it is arithmetic. The table at the bottom comes alive when you are done.',
  make(rng) {
    const r = draw(rng), w = build(r), { n, pct, book } = reading(w), b = (key: string, col?: string): string => n(key, col).toFixed(2), most = r.peers.reduce((a, p) => (p.debt / p.equity > a.debt / a.equity ? p : a));
    const mix = w.tables.mix, at = (line: number, col: number): number => book.value({ sheet: 'Model', row: mix.top + 1 + line, col: mix.left + col }) as number, points = (line: number, col: number): string => (Math.abs(at(line, col) - at(0, col)) * 100).toFixed(1);
    return lab(w, [
      {
        say: 'For each peer, work out debt to equity at market value. Then take the debt out of its beta.',
        fill: ['ratio', ...r.peers.map((p) => [p.key, 'asset'] as const)],
        hints: ['Debt over equity value. Use the value of the shares and not what the balance sheet says.', 'Divide the traded beta by one plus debt to equity, where debt counts after tax: the ratio times one less the tax rate. Keep the tax rate still with $ signs.'],
        after: `${most.name} has the most debt for its size, and its beta falls from ${most.beta.toFixed(2)} to ${b(most.key, 'asset')}. Much of what looked like a risky business was a risky balance sheet.`,
      },
      {
        say: 'Take the median of both columns, so that no single peer decides.',
        fill: [['median', 'beta'], ['median', 'asset']],
        hints: ['MEDIAN of the five numbers above, and nothing else.'],
        after: `The business of making things for the outdoors has a beta of ${b('median', 'asset')}. That is the number we wanted from the peers. The ${b('median', 'beta')} beside it is a mix of businesses and loans.`,
      },
      {
        say: 'Put Stillwater’s own debt back in. The assumption is a share of all its capital, so turn it into debt to equity first.',
        fill: ['own_beta'],
        hints: [`With ${pct('weight', undefined, 0)} debt there is ${Math.round((1 - r.weight) * 100)}% equity. Debt to equity is the one over the other.`, 'It is the first formula turned around: the beta without debt, times one plus debt to equity after tax.'],
        after: `${b('own_beta')}, up from ${b('median', 'asset')}. The canoes have not changed. The shareholders now stand behind more lenders.`,
      },
      {
        say: 'Now the cost of equity: what a safe bond pays, plus beta times what stocks pay on top of that, plus the extra that investors ask of a small company.',
        fill: ['equity_cost'],
        hints: ['Three pieces added up. Only the middle one is multiplied by beta.'],
        after: `Shareholders need ${pct('equity_cost', undefined, 1)} a year, and they never send the company an invoice for it. That is why people forget it is a cost.`,
      },
      {
        say: 'Finish with the blend. Interest can be deducted before tax is worked out, so debt costs less than its rate. Then weigh both by their share of the capital.',
        fill: ['after_tax', 'wacc'],
        hints: ['The interest rate times one less the tax rate.', 'The share of equity times its cost, plus the share of debt times its cost after tax. The two shares add up to 100%.'],
        after: `${pct('wacc', undefined, 1)}. Go down the table from no debt to half debt: the cost of equity rises by ${points(5, 2)} points and the blend falls by only ${points(5, 3)}. Even that is too kind, because the table pretends that lenders never ask for more. At half debt they would.`,
      },
    ], `With ${pct('weight', undefined, 0)} debt, Stillwater’s equity costs ${pct('equity_cost', undefined, 1)} and its capital as a whole ${pct('wacc', undefined, 1)}.`);
  },
  say: 'WACC is what lenders and shareholders want, weighed by market value. For the cost of equity I use CAPM: the Treasury yield plus beta times the equity risk premium. I add a premium for size and say that it is disputed. For a private company I take peers, unlever their betas, use the median, and relever it at our target debt. The cost of debt is what the company would pay today, after tax. I use the target mix and not today’s, and I check that the answer is sensible for the industry.',
}];
