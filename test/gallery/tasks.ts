/** One of each kind of question, for looking at and for the screen tests. The numbers are made up but add up. */
import { build, type Block, type Draft } from '~/core/exercise';
import { drills } from '~/drills/acct/events';

const flow = build(drills.find((d) => d.id === 'acct.link/walk-depreciation-up') ?? drills.find((d) => d.id.includes('walk-'))!, 3);
export const samples: Record<Draft['kind'], Draft> = {
  number: {
    kind: 'number',
    prompt: 'A company has 100m shares at $25.00, $600m of debt and $150m of cash. What is its enterprise value?',
    fields: [{ id: 'ev', label: 'Enterprise value', unit: 'usdm', answer: 2950, traps: [{ value: 3250, note: 'You added the cash. A buyer gets it back, so it comes off.' }] }],
    hints: ['Start with what the shares are worth.', 'Then add the debt and take off the cash.'],
    solution: { answer: 'Enterprise value is $2,950m.', steps: [{ say: 'Multiply shares by price.', math: '100m * $25.00 = $2,500m' }, { say: 'Add debt and take off cash.', math: '$2,500m + $600m - $150m = $2,950m' }], rule: 'Enterprise value = equity value + debt - cash.', say: 'Equity value is 2.5 billion. I add 600 of debt and take off 150 of cash, which gives 2.95 billion.' },
  },
  choice: {
    kind: 'choice', many: true,
    prompt: 'Which of these make net income and cash flow differ?',
    options: [{ text: 'Depreciation', correct: true, why: 'It lowers profit and no cash leaves.' }, { text: 'A rise in receivables', correct: true, why: 'Sales counted, cash not in yet.' }, { text: 'Paying this month’s rent', why: 'The cost and the cash are the same.' }, { text: 'Stock-based pay', correct: true, why: 'Paid in shares, not cash.' }],
    solution: { answer: 'Depreciation, receivables and stock-based pay.', steps: [{ say: 'Ask of each one: did profit move, did cash move, and by the same amount?' }] },
  },
  flow,
  grid: {
    kind: 'grid', prompt: 'Fill in the gaps in this income statement.', unit: 'usdm', head: ['$ in millions', 'Year 1', 'Year 2'],
    rows: [
      { label: 'Revenue', cells: [1000, { ask: true, unit: 'usdm', answer: 1100 }] },
      { label: 'EBITDA', cells: [250, { ask: true, unit: 'usdm', answer: 275 }] },
      { label: 'EBITDA margin', cells: [{ given: 0.25, unit: 'pct' }, { given: 0.25, unit: 'pct' }], total: true },
    ],
    solution: { answer: 'Revenue grows 10% and the margin holds.', steps: [{ say: 'Grow revenue by 10%.', math: '1,000 * 1.10 = 1,100' }, { say: 'Hold the margin at 25%.', math: '1,100 * 25% = 275' }] },
  },
  estimate: {
    kind: 'estimate', prompt: 'How many gas stations are there in a city of 2 million people?', label: 'Gas stations', unit: 'int', answer: 900, factor: 2,
    solution: { answer: 'Around 900.', steps: [{ say: 'About one car for every person and a half, and one pump stop a week.' }] },
  },
  word: { kind: 'word', prompt: 'What do we call the extra a buyer pays over the market price?', label: 'One word', accept: ['Premium', 'Control premium'], solution: { answer: 'A premium.', steps: [{ say: 'It is measured against the price before the news got out.' }] } },
  order: { kind: 'order', prompt: 'Put the steps of a sell-side process in order.', first: 'First', last: 'Last', items: ['Sign the engagement letter', 'Send out teasers', 'Take first-round bids', 'Open the data room', 'Take final bids', 'Sign the purchase agreement'], solution: { answer: 'Engage, tease, bid, dig, bid again, sign.', steps: [{ say: 'Buyers see more each time there are fewer of them left.' }] } },
  match: { kind: 'match', prompt: 'Match each multiple to what goes under it.', pairs: [{ left: 'Enterprise value', right: 'EBITDA' }, { left: 'Equity value', right: 'Net income' }, { left: 'Price per share', right: 'Earnings per share' }], extra: ['Dividends paid'], solution: { answer: 'Match who gets the money.', steps: [{ say: 'EBITDA belongs to everyone who funded the company. Net income belongs to shareholders.' }] } },
  sort: { kind: 'sort', prompt: 'Operating, investing or financing?', bins: [{ id: 'o', label: 'Operating' }, { id: 'i', label: 'Investing' }, { id: 'f', label: 'Financing' }], cards: [{ text: 'Paying suppliers', bin: 'o' }, { text: 'Buying a truck', bin: 'i', why: 'It lasts for years, so it is capital spending.' }, { text: 'Paying a dividend', bin: 'f' }, { text: 'Paying interest', bin: 'o', why: 'Under US rules interest paid is operating.' }], solution: { answer: 'Two operating, one investing, one financing.', steps: [{ say: 'Ask what the money was for.' }] } },
  recall: {
    kind: 'recall', prompt: 'Why might two companies with the same EBITDA trade at different multiples?', talk: 60,
    points: [{ id: 'g', text: 'Growth: faster growth is worth paying for.', must: true }, { id: 'r', text: 'Risk: steadier earnings deserve a higher multiple.', must: true }, { id: 'c', text: 'Cash: one may turn more of its EBITDA into cash.' }],
    follow: [{ ask: 'Which matters most?', answer: 'Growth usually explains the most, and then returns on capital.' }],
    solution: { answer: 'Because the market expects different growth, risk and cash from each.', steps: [], say: 'The multiple is a short way of writing growth, risk and how much cash comes out. Two companies can match on EBITDA and differ on all three.' },
  },
  rapid: { kind: 'rapid', prompt: 'Quick percentages.', items: [{ ask: '15% of 80', answer: 12, unit: 'num' }, { ask: '7% of 300', answer: 21, unit: 'num' }, { ask: '2.5% of 400', answer: 10, unit: 'num' }], solution: { answer: '12, 21 and 10.', steps: [{ say: 'Take 10% first, then scale it.' }] } },
};

export const blocks: Block[] = [
  { type: 'chart', chart: { kind: 'line', title: 'Revenue', x: ['2021', '2022', '2023', '2024', '2025'], unit: 'usdm', series: [{ name: 'Harbor', values: [420, 460, 530, 610, 700] }, { name: 'Pine Creek', values: [380, 410, 415, 470, 540] }] } },
  { type: 'chart', chart: { kind: 'bar', title: 'EV / EBITDA', labels: ['Harbor', 'Pine Creek', 'Vantage', 'Median'], values: [9.4, 7.8, 11.2, 9.4], unit: 'x', highlight: 3 } },
  { type: 'chart', chart: { kind: 'stack', title: 'Where the money comes from', labels: ['2023', '2024', '2025'], unit: 'usdm', series: [{ name: 'Services', values: [120, 160, 210] }, { name: 'Products', values: [300, 310, 330] }, { name: 'Rental', values: [60, 50, 45] }] } },
  { type: 'chart', chart: { kind: 'waterfall', title: 'From equity value to enterprise value', unit: 'usdm', steps: [{ label: 'Equity value', value: 2500, total: true }, { label: 'Debt', value: 600 }, { label: 'Cash', value: -150 }, { label: 'Enterprise value', value: 2950, total: true }] } },
  { type: 'chart', chart: { kind: 'football', title: 'What a share is worth', unit: 'ps', line: { value: 25, label: 'Today' }, rows: [{ label: '52-week range', low: 18, high: 29 }, { label: 'Trading comps', low: 22, high: 31, mark: 26 }, { label: 'Precedent deals', low: 27, high: 36, mark: 31 }, { label: 'DCF', low: 24, high: 34, mark: 29 }] } },
  { type: 'chart', chart: { kind: 'heat', title: 'IRR', rows: [8, 9, 10], cols: [9, 10, 11, 12], unit: 'pct', rowUnit: 'x', colUnit: 'x', rowLabel: 'Entry multiple', colLabel: 'Exit multiple', values: [[0.24, 0.27, 0.3, 0.33], [0.2, 0.23, 0.26, 0.29], [0.16, 0.2, 0.23, 0.25]], at: [1, 1] } },
  { type: 'quote', who: 'dana', text: 'Walk me through it, slowly. I am in no hurry and neither are you.' },
  { type: 'table', title: 'Peers', head: ['Company', 'EV / EBITDA', 'P / E'], rows: [['Harbor', '9.4x', '18.0x'], ['Pine Creek', '7.8x', '14.2x'], ['Median', '8.6x', '16.1x']], totals: [2] },
];
