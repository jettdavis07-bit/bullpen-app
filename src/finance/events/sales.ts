/** Selling assets: the price, what the books said it was worth, and the gap between them. */
import { $, a, by, cr, dr, event, money, pct, TAX, type EventKind } from './kit';
import { BELOW_EBIT } from './words';

const group = 'Selling assets';

export const SALES: EventKind[] = [
  event({
    id: 'sale-at-gain', group, name: 'Sells a warehouse at a gain', level: 2, skill: 'acct.cf',
    inputs: [money('book', 'On the books at', 60, 20, 100, 20), money('gain', 'Sold for this much more', 40, 10, 100, 10), TAX],
    stages: [{
      ask: (v) => `A company sells a warehouse for ${$(v.book + v.gain)} in cash. It is on the books at ${$(v.book)}. The gain is taxed now at ${pct(v.tax)}. Walk me through the three statements.`,
      entry: (v) => ({ postings: [dr('cash', v.book + v.gain), cr('ppe', v.book, 'saleProceeds'), cr('otherIncome', v.gain, { off: 'gains', on: 'saleProceeds' })], tax: v.tax }),
      why: (v) => ({
        'is.otherIncome': `It sold for ${$(v.book + v.gain)} and was on the books at ${$(v.book)}, so the gain is ${$(v.gain)}. ${BELOW_EBIT}`,
        'cf.gains': `The ${$(v.gain)} gain is part of the sale price, so it moves out of operations and into investing.`,
        'cf.saleProceeds': `The buyer paid ${$(v.book + v.gain)}, and all of it belongs under investing.`,
        'bs.ppe': `The warehouse is gone, so the ${$(v.book)} it was carried at comes off.`,
      }),
      say: (v, c) => `The gain is the price less book value, or ${$(v.gain)}, so net income is ${by(c.ni)}. On the cash flow statement I take the ${$(v.gain)} gain out of operations, because the full ${$(v.book + v.gain)} goes under investing and I would count it twice otherwise. Cash is ${by(c.cash)}${c.tax ? `, the price less ${$(c.tax)} of tax` : ''}. On the balance sheet, cash is ${by(c.cash)}, PP&E is down ${$(v.book)} and retained earnings are ${by(c.ni)}, so both sides are ${by(c.assets)}.`,
      slips: (v) => [
        { line: 'cf.gains', value: 0, note: `You left the gain in operations. The full ${$(v.book + v.gain)} is already under investing, so the gain would count twice.` },
        { line: 'cf.saleProceeds', value: v.gain, note: `The buyer paid the whole ${$(v.book + v.gain)}. The gain is only the part above book value.` },
        { line: 'is.revenue', value: v.book + v.gain, note: `The company does not sell warehouses for a living, so only the ${$(v.gain)} gain shows up, on its own line.` },
        { line: 'bs.ppe', value: -(v.book + v.gain), note: `PP&E only ever held ${$(v.book)} for this warehouse, so that is all that can come off.` },
      ],
      still: () => ({ 'is.revenue': 'Selling warehouses is not the business, so only the gain shows up, on its own line.', 'cf.capex': 'Capital spending is for buying. The price goes on the line for sales.', 'is.depreciation': 'The sale itself is not depreciation. Depreciation on this warehouse stops from here.' }),
    }],
  }),

  event({
    id: 'sale-at-loss', group, name: 'Sells equipment at a loss', level: 2, skill: 'acct.cf',
    inputs: [money('book', 'On the books at', 60, 40, 100, 20), money('loss', 'Sold for this much less', 20, 5, 35, 5), TAX],
    stages: [{
      ask: (v) => `A company sells equipment for ${$(v.book - v.loss)} in cash. It is on the books at ${$(v.book)}. The loss is deductible now at ${pct(v.tax)}. Walk me through the three statements.`,
      entry: (v) => ({ postings: [dr('cash', v.book - v.loss), dr('otherIncome', v.loss, { off: 'gains', on: 'saleProceeds' }), cr('ppe', v.book, 'saleProceeds')], tax: v.tax }),
      why: (v) => ({
        'is.otherIncome': `It sold for ${$(v.book - v.loss)} and was on the books at ${$(v.book)}, so the loss is ${$(v.loss)}. ${BELOW_EBIT}`,
        'cf.gains': `The ${$(v.loss)} loss came off net income and no cash left with it, so it goes back.`,
        'cf.saleProceeds': `The buyer paid ${$(v.book - v.loss)}, and all of it belongs under investing.`,
        'bs.ppe': `The equipment is gone, so the full ${$(v.book)} it was carried at comes off.`,
      }),
      say: (v, c) => `The company gets ${$(v.loss)} less than book value, so there is ${a($(v.loss))} loss and net income is ${by(c.ni)}. On the cash flow statement I add the loss back, because no cash left with it, and show the ${$(v.book - v.loss)} price under investing. Cash is ${by(c.cash)}${c.tax ? `: the price plus ${$(-c.tax)} of tax saved` : ''}. On the balance sheet, cash is ${by(c.cash)}, PP&E is down ${$(v.book)} and retained earnings are ${by(c.ni)}. Selling at a loss still brings in cash.`,
      slips: (v) => [
        { line: 'bs.cash', value: -v.loss, note: `A loss does not mean cash went out. The buyer still paid ${$(v.book - v.loss)}.` },
        { line: 'cf.saleProceeds', value: v.book, note: `That is what it was on the books for. The buyer paid ${$(v.book - v.loss)}.` },
        { line: 'bs.ppe', value: -(v.book - v.loss), note: `All of the equipment is gone, so the full ${$(v.book)} comes off.` },
      ],
      still: () => ({ 'is.revenue': 'Selling old equipment is not the business, so only the loss shows up, on its own line.', 'is.writeDowns': 'The equipment was sold. Write-downs are for assets the company keeps.', 'is.ebitda': 'Our statements keep gains and losses on selling assets below EBIT, so EBITDA does not move. Companies that count the loss in operating income usually adjust EBITDA for it.' }),
    }],
  }),

  event({
    id: 'sell-division', group, name: 'Sells a whole division', level: 3, skill: 'acct.gw',
    inputs: [money('ppe', 'Division’s PP&E', 100, 60, 140, 20), money('inventory', 'Division’s inventory', 30, 10, 50, 10), money('goodwill', 'Division’s goodwill', 50, 20, 60, 10), money('gain', 'Sold for this much more', 120, 20, 300, 20), TAX],
    stages: [{
      ask: (v) => `A company sells a division for ${$(v.ppe + v.inventory + v.goodwill + v.gain)} in cash. On the books it has ${$(v.ppe)} of PP&E, ${$(v.inventory)} of inventory and ${$(v.goodwill)} of goodwill. The gain is taxed now at ${pct(v.tax)}. What happens on the three statements?`,
      entry: (v) => ({
        postings: [
          dr('cash', v.ppe + v.inventory + v.goodwill + v.gain),
          cr('ppe', v.ppe, 'saleProceeds'), cr('inventory', v.inventory, 'saleProceeds'), cr('goodwill', v.goodwill, 'saleProceeds'),
          cr('otherIncome', v.gain, { off: 'gains', on: 'saleProceeds' }),
        ],
        tax: v.tax,
      }),
      why: (v) => ({
        'is.otherIncome': `The division was on the books at ${$(v.ppe + v.inventory + v.goodwill)} in all and sold for ${$(v.ppe + v.inventory + v.goodwill + v.gain)}, so the gain is ${$(v.gain)}. ${BELOW_EBIT}`,
        'cf.gains': `The ${$(v.gain)} gain is part of the sale price, so it moves out of operations and into investing.`,
        'cf.saleProceeds': `The buyer paid ${$(v.ppe + v.inventory + v.goodwill + v.gain)} for everything together, and all of it is investing.`,
        'bs.ppe': `The division’s buildings and equipment, ${$(v.ppe)}, belong to the buyer now.`,
        'bs.inventory': `The division’s ${$(v.inventory)} of goods went with it.`,
        'bs.goodwill': `The goodwill from buying the division leaves with it, all ${$(v.goodwill)}.`,
      }),
      say: (v, c) => `The division is on the books for, goodwill included, ${$(v.ppe + v.inventory + v.goodwill)}. It sells for ${$(v.ppe + v.inventory + v.goodwill + v.gain)}, so the gain is ${$(v.gain)} and net income is ${by(c.ni)}. On the cash flow statement the gain comes out of operations and the full price goes under investing, so cash is ${by(c.cash)}. On the balance sheet, PP&E, inventory and goodwill all come off, and retained earnings are ${by(c.ni)}. If selling the division is a strategic shift that has a major effect on the company’s operations and results, the gain goes under discontinued operations.`,
      slips: (v) => [
        { line: 'is.otherIncome', value: v.gain + v.goodwill, note: `You left out the goodwill. It belongs to the division, so the ${$(v.goodwill)} comes off with everything else.` },
        { line: 'cf.inventory', value: v.inventory, note: 'These goods left as part of the sale of the division, so they are inside the price, under investing.' },
      ],
      still: () => ({ 'cf.inventory': 'These goods left as part of the sale of the division, so they are inside the price, under investing.', 'is.writeDowns': 'The goodwill left with the division. It was not written down.', 'is.revenue': 'A division is not something the company sells every day, so the price is not revenue.' }),
    }],
  }),
];
