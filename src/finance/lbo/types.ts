/**
 * What goes into a buyout and what comes out of it. Money is in millions of dollars, rates and shares are fractions, multiples are of the
 * last twelve months (LTM) of EBITDA, and year 0 is the day of the deal. Costs and debt are positive numbers.
 */

/** One number for every year, or one for each. The last one carries on when a list runs short. */
export type ByYear = number | readonly number[];
/** What a year uses. Year 1 is the first in the list. */
export const inYear = (x: ByYear | undefined, year: number, otherwise = 0): number => (x === undefined ? otherwise : typeof x === 'number' ? x : x.length ? x[Math.min(year, x.length) - 1] : otherwise);

export type DebtKind = 'revolver' | 'termA' | 'termB' | 'unitranche' | 'secondLien' | 'seniorNotes' | 'subNotes' | 'mezzanine' | 'sellerNote';

/** One layer of debt. `loan('termB', { turns: 4 })` in `debt.ts` fills in the usual terms. */
export interface Tranche {
  id: string;
  name: string;
  kind: DebtKind;
  /** Borrowed on day one, as turns of LTM EBITDA or in dollars. `amount` wins when both are there. */
  turns?: number;
  amount?: number;
  /** Interest paid in cash every year: a fixed rate, or a spread over the base rate, which counts as at least `floor`. */
  rate: number | { spread: number; floor?: number };
  /** Interest added to the loan at the end of every year, on what was owed when it began. It saves tax in that year. A rule that can delay this for long loans with a high yield (AHYDO) is left out. A sweep can only repay it from the next year on. */
  pik?: number;
  /** What has to be repaid every year, as a share of the amount borrowed. */
  repay?: ByYear;
  /** Takes spare cash, once the loans above it in the list that also do are paid off. */
  sweep?: boolean;
  /** What repaying early costs on top, by year: [0.02, 0.01] is 102 in year 1, 101 in year 2 and nothing after that. */
  call?: readonly number[];
  /** Sold below face value (OID). At 0.02 lenders hand over 98 for every 100 they are owed. */
  discount?: number;
  /** Paid to the banks that arrange it, as a share of the amount, or of the limit for a revolver. */
  fee?: number;
  /** Years until it falls due. Seven unless you say. The fee and the discount are spread evenly over them, also when the loan is gone sooner. Under US GAAP what is left of them counts as a cost on the day a loan is repaid (ASC 470-50-40-2), and a model for an interview leaves that out. */
  term?: number;
  /** For a revolver: the most it can lend, and the yearly fee on what is not drawn. */
  limit?: number;
  unusedFee?: number;
  /** The share of the equity at exit that comes with it. */
  warrants?: number;
  /** Counts in senior leverage. Decided by the kind unless you say. */
  senior?: boolean;
}

/** A listed target: so much a share, and what comes with the company. */
export interface Listed {
  /** The share price before the offer, and the premium on top. */
  share: number;
  premium: number;
  /** Diluted, at the offer price. */
  shares: number;
  /** Owed by the target and repaid at closing. */
  debt: number;
  /** Held by the target. It helps pay for the deal. */
  cash: number;
}

/** The cap on deducting interest, Section 163(j). `LIMITS` in `run.ts` says what each one is. */
export type InterestLimit = 'none' | 'ebitda' | 'ebit';

export interface Plan {
  /** How many years to work out. Seven unless you say, and never fewer than the exit needs. */
  years?: number;
  growth?: ByYear;
  /** EBITDA margin. The margin on the day of the deal unless you say. */
  margin?: ByYear;
  /** Shares of revenue. */
  capex?: ByYear;
  depreciation?: ByYear;
  /** Working capital tied up by each extra dollar of revenue. */
  workingCapital?: ByYear;
  /** Customer lists, brands and the like put on the books by the deal, and how long they last. The tax return ignores them in a stock deal. */
  intangibles?: { amount: number; years: number; deductible?: boolean };
  /** Paid to the sponsor every year for advice, in dollars. Kept out of EBITDA, because the next owner will not pay it. */
  managementFee?: ByYear;
  /** 25% unless you say. */
  taxRate?: number;
  /** What floating debt is priced over, such as SOFR. 4% unless you say. */
  baseRate?: ByYear;
  /** Earned on cash. */
  cashRate?: ByYear;
  /** Interest on what is owed as the year opens, or on the average over the year. The average is circular: see `YearRow.guesses`. */
  interestOn?: 'opening' | 'average';
  interestLimit?: InterestLimit;
  /** The share of spare cash that repays debt. All of it unless you say, and then cash kept from earlier years goes too. A smaller part counts only what the year itself brings in. The revolver is always repaid in full first. */
  sweep?: number;
}

export interface Management {
  /** Options on this share of the equity. The strike is a multiple of the price the sponsor paid, 1 unless you say, and comes down by any dividend. */
  options?: { share: number; strike?: number };
  /** A cut of everything the sponsor makes above a multiple of its money. Several steps are allowed. */
  ratchet?: readonly { above: number; share: number }[];
}

export type CovenantKind = 'leverage' | 'senior' | 'coverage' | 'fixedCharge';
/** A promise to lenders, checked every year. A most for the two leverage tests, a least for the two coverage tests. */
export interface Covenant { kind: CovenantKind; limit: ByYear }

/** The company borrows again at the end of a year, brings its cash back to the minimum if it has to, and pays the rest out to its owners. An exit in that same year goes ahead without it. */
export interface Recap {
  year: number;
  /** Total debt afterwards, in turns of that year’s EBITDA. */
  leverage: number;
  loan: Omit<Tranche, 'turns' | 'amount' | 'warrants'>;
}

/** A smaller company bought at the start of a year, so that a full year of it counts. It then grows as fast as the rest. */
export interface AddOn {
  year: number;
  ebitda: number;
  multiple: number;
  /** Left out: what it takes for the margin the business had on the day of the deal. */
  revenue?: number;
  /** Extra EBITDA from putting the two together. The price does not include it. */
  synergies?: number;
  /** Bankers and lawyers, as a share of its price. */
  fees?: number;
  /** Turns of its EBITDA borrowed by adding to one of the loans, with no new fees. The rest comes out of the year’s cash. */
  borrow?: { loan: string; turns: number };
}

export interface LboInput {
  /** The last twelve months before the deal. */
  revenue: number;
  ebitda: number;
  /** A multiple of LTM EBITDA for a business sold free of cash and debt, or a listed company bought by the share. */
  price: number | Listed;
  /** Cash the business keeps on day one and tries never to go below. */
  minCash?: number;
  /** Bankers, lawyers and accountants, as a share of enterprise value. Financing fees are on each loan. */
  dealFees?: number;
  /** Most senior first. Spare cash repays them in this order. */
  debt?: readonly Tranche[];
  /** What managers or the old owners leave in, in dollars, at the price the sponsor pays. */
  rollover?: number;
  management?: Management;
  plan?: Plan;
  /** Year 5 at the entry multiple unless you say. Fees are a share of enterprise value. */
  exit?: { year?: number; multiple?: number; fees?: number };
  covenants?: readonly Covenant[];
  recap?: Recap;
  addOns?: readonly AddOn[];
}

// ------------------------------------------------------------------------------------------------ results

export interface MoneyLine { id: string; label: string; amount: number; /** Times LTM EBITDA. */ turns: number; /** Share of the total. */ share: number }

export interface Opening {
  /** Enterprise value, and what multiple of LTM EBITDA it is. */
  ev: number;
  multiple: number;
  /** For a listed target: the price of all the shares, and of one. */
  equityPrice: number | null;
  perShare: number | null;
  sources: MoneyLine[];
  uses: MoneyLine[];
  /** Sources and uses each add up to this. */
  total: number;
  /** Everything borrowed, at face value. */
  debt: number;
  senior: number;
  cash: number;
  /** Deal fees, financing fees and discounts. */
  fees: number;
  /** What is left to find once everything else is counted. Zero or less when the debt pays for the whole deal. */
  sponsor: number;
  rollover: number;
  /** Sponsor and rollover together, and the sponsor’s share of it. */
  equity: number;
  sponsorShare: number;
}

/** A loan as the model carries it. */
export interface LoanInfo { id: string; name: string; kind: DebtKind; senior: boolean; /** Owed on day one. Zero for a loan taken out later. */ face: number }
/** One loan over one year: opening + added + pik - required - swept = closing. */
export interface LoanYear {
  opening: number;
  /** Drawn on the revolver, topped up for an add-on, or taken out in a recap. */
  added: number;
  pik: number;
  required: number;
  swept: number;
  closing: number;
  /** Paid in cash on what is owed. */
  interest: number;
  /** Paid in cash for the part of a revolver that is not drawn. Zero for every other loan. */
  unused: number;
  /** The extra for repaying early. */
  premium: number;
  /** Interest and repayments from this year and the years before that the company had no cash for. They count as paid above, and the lender is still owed them. Zero in a healthy deal. */
  late: number;
}

export interface Stats {
  /** Total debt, senior debt, and total debt less cash, each over EBITDA. Null when EBITDA is not above zero. */
  leverage: number | null;
  senior: number | null;
  net: number | null;
  /** EBITDA over interest paid in cash. Null when there is no interest. */
  coverage: number | null;
  /** EBITDA less capital spending, over the same interest. */
  afterCapex: number | null;
  /** EBITDA less capital spending and tax paid, over interest and required repayments. */
  fixedCharge: number | null;
  /** The part of the first day’s debt that is gone. Negative when debt has grown. */
  repaid: number;
}
export interface CovenantTest {
  kind: CovenantKind;
  limit: number;
  actual: number | null;
  ok: boolean;
  /** How far EBITDA can fall before the promise is broken, with debt, interest and tax as they are: 0.2 is 20%. Negative once it is broken, null when EBITDA is not above zero. `roomIn` runs the year again instead. */
  headroom: number | null;
}

export interface YearRow {
  year: number;
  revenue: number;
  /** Against the year before, add-ons included. */
  growth: number;
  ebitda: number;
  margin: number;
  /** The part of both that came with add-ons. */
  bought: { revenue: number; ebitda: number };
  managementFee: number;
  depreciation: number;
  amortization: number;
  ebit: number;
  /** Paid in cash, the fee on the unused revolver included. */
  interest: number;
  /** Added to loans. */
  pik: number;
  /** This year’s part of the financing fees and discounts. No cash moves. */
  feeCost: number;
  /** Paid for repaying early. */
  premium: number;
  interestIncome: number;
  preTax: number;
  /** Paid in cash. */
  tax: number;
  deferredTax: number;
  netIncome: number;
  capex: number;
  /** The increase. */
  workingCapital: number;
  /** After interest, tax, capital spending and working capital: what there is to repay debt with. */
  freeCash: number;
  /** Spent on add-ons, fees included, and the part borrowed for them. */
  acquisitions: number;
  borrowed: number;
  required: number;
  /** Repaid early out of spare cash, the revolver included. */
  swept: number;
  drawn: number;
  /** What the new loan brings in, and where it goes: to the banks, into the company to bring cash back to its minimum, and the rest to the owners. */
  recap: { borrowed: number; fees: number; filled: number; dividend: number } | null;
  /** At the end of the year. */
  cash: number;
  /** How far cash is below the minimum with the revolver fully drawn. Zero in a healthy year. */
  short: number;
  debt: number;
  loans: LoanYear[];
  stats: Stats;
  tests: CovenantTest[];
  /** Interest the tax return takes this year, what it puts off to later years in total, and losses it can still use. */
  deducted: number;
  putOff: number;
  losses: number;
  /** Cash interest on each pass, first guess first. One pass unless something is circular. */
  guesses: number[];
}

export type HolderId = 'sponsor' | 'management' | 'warrants';
export interface Holder {
  id: HolderId;
  name: string;
  invested: number;
  /** Paid out on the way, and at exit. */
  dividends: number;
  proceeds: number;
  /** Null for someone who put nothing in. */
  moic: number | null;
  irr: number | null;
}
export interface Exit {
  year: number;
  multiple: number;
  ebitda: number;
  ev: number;
  fees: number;
  debt: number;
  /** Interest and repayments from years when the company ran out of cash. Lenders are owed these on top of the loans. */
  overdue: number;
  /** The part of that which is repayments. They are off the loans above, although nobody ever made them. The rest is interest. */
  skipped: number;
  /** Paid to repay loans early. Less than the full amount, or nothing, when there is not enough to go round. */
  premium: number;
  /** The rest of that amount, which lenders do not get. */
  missed: number;
  /** Below zero when the company spent more than it had in the years before. */
  cash: number;
  /** What the holders share. Never below zero. */
  equity: number;
  /** The part of the loans and of what is overdue that lenders do not get back. A premium they miss is not in it. */
  lost: number;
  /** Other bills from years when the company ran out of cash, as far as the sale does not cover them either. They come behind the lenders and before the owners. */
  unpaid: number;
  /** Everybody with a claim on the equity. Their proceeds add up to it. */
  holders: Holder[];
  /** What management’s proceeds are made of. */
  management: { rollover: number; options: number; ratchet: number };
  /** The sponsor’s. Null when the sponsor puts nothing in. */
  moic: number | null;
  irr: number | null;
}

export interface LboResult {
  input: LboInput;
  opening: Opening;
  loans: LoanInfo[];
  years: YearRow[];
  /** One for every year, so a chart can show what waiting does. */
  exits: Exit[];
  /** The one asked for. */
  exit: Exit;
  /** The sponsor’s, at that exit. */
  moic: number | null;
  irr: number | null;
}
