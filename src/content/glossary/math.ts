/** Math: growth, shortcuts and odds, as people use them out loud. */
import type { Entry } from './types';

export const math: Entry[] = [
  {
    name: 'CAGR', aka: ['compound annual growth rate'], skill: 'math.cagr', see: ['growth-rate', 'rule-of-72', 'compounding'],
    def: 'Compound annual growth rate: the steady growth a year that takes you from the first number to the last.',
    formula: 'CAGR = (end / start)^(1//n) - 1',
    example: 'Sales go from $100m to $146m in four years. That is 10% a year.',
    watch: 'Count the gaps between the years: 2022 to 2026 is four years of growth, although it is five yearly numbers.',
  },
  {
    name: 'Rule of 72', skill: 'math.cagr', see: ['cagr', 'compounding', 'irr'],
    def: 'A shortcut: divide 72 by the growth rate, and you get about how many years it takes to double.',
    formula: 'Years to double = 72 / growth rate',
    example: 'At 8% a year money doubles in about nine years. At 12% it takes about six.',
    watch: 'It works backward too: money that doubled in six years grew by about 12% a year.',
  },
  {
    name: 'Percentage point', aka: ['percentage points'], skill: 'math.pct', see: ['basis-point', 'growth-rate'],
    def: 'The plain difference between two percentages. Going from 10% to 12% is a change of two percentage points.',
    example: 'A margin that goes from 10% to 12% is up two points, and it is also 20% bigger than it was.',
    watch: 'Saying “up 2%” for this is a common slip, and interviewers notice it.',
  },
  {
    name: 'Expected value', aka: ['EV of a bet', 'probability-weighted average'], skill: 'math.teasers', see: ['power-law', 'order-of-magnitude'],
    def: 'What you would get on average if you could repeat a bet many times: each result times its chance, added up.',
    example: 'A coin pays you $10 on heads and costs you $4 on tails. Half of $10 less half of $4 is $3.',
    watch: 'It leaves out risk, so say whether you could afford to lose before you say whether you would play.',
  },
  {
    name: 'Order of magnitude', aka: ['ballpark'], skill: 'math.est', see: ['expected-value', 'growth-rate'],
    def: 'Roughly how big a number is, counted in tens: about 10, about 100, about 1,000. Each step is ten times the one before.',
    example: 'A town of 100,000 people spends about $100 each on coffee a year. That is $10m, and neither $1m nor $100m.',
    watch: 'In an estimate this is what counts, so check your zeros before you work on the digits.',
  },
  {
    name: 'Compounding', aka: ['compound interest', 'compound growth'], skill: 'math.cagr', see: ['cagr', 'rule-of-72', 'time-value-of-money'],
    def: 'Growth on top of growth: this year’s gain is added, and next year’s gain is worked out on the bigger number.',
    example: '$100 at 10% a year is $110, then $121, then $133.10. After three years it is up 33.1%.',
    watch: 'Adding up the yearly rates gives 30% here, and the gap gets bigger with time and with the rate.',
  },
];
