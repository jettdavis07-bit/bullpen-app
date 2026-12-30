/**
 * What there is to learn. Topics hold skills; every question, drill, lesson and lab says which skills it works on.
 * `asks` is how often a first-round or superday interviewer for a summer analyst seat goes there, from 1 (rarely) to 5 (almost always).
 */

export type TopicId = 'acct' | 'ev' | 'val' | 'dcf' | 'ma' | 'lbo' | 'energy' | 'mkts' | 'founder' | 'math' | 'fit' | 'desk';

export interface Topic {
  id: TopicId;
  name: string;
  /** One plain sentence. */
  blurb: string;
  /** Left out of readiness unless the person turns it on. */
  optional?: boolean;
}

export interface Skill<Id extends string = string> {
  id: Id;
  topic: TopicId;
  /** Has to make sense in a list of skills from every topic. */
  name: string;
  /** What a person can do once they have it, starting with a verb. */
  can: string;
  asks: 1 | 2 | 3 | 4 | 5;
  /** Skills to have first. */
  after: readonly string[];
}

export const TOPICS: readonly Topic[] = [
  { id: 'acct', name: 'Accounting', blurb: 'How the three statements work and how one change moves through all of them.' },
  { id: 'ev', name: 'Enterprise value', blurb: 'What the whole business is worth, what the shares are worth, and the walk between them.' },
  { id: 'val', name: 'Valuation', blurb: 'Comparable companies, past deals, and choosing which numbers to trust.' },
  { id: 'dcf', name: 'Discounted cash flow', blurb: 'What a business is worth from the cash it will produce.' },
  { id: 'ma', name: 'Mergers', blurb: 'Whether a deal adds to earnings, what gets paid for, and how a sale runs.' },
  { id: 'lbo', name: 'Buyouts', blurb: 'Buying a company using a lot of borrowed money, and what the buyer gets back.' },
  { id: 'energy', name: 'Oil and gas', blurb: 'Reserves, decline, price and debt: what Houston interviews turn to.', optional: true },
  { id: 'mkts', name: 'Markets and credit', blurb: 'Bonds, loans, share sales, rates, and what happens when a company cannot pay.' },
  { id: 'founder', name: 'Founder finance', blurb: 'Ownership, term sheets, and whether each customer makes money.', optional: true },
  { id: 'math', name: 'Mental math', blurb: 'Fast, close and out loud. Percentages, multiples, returns and estimates.' },
  { id: 'fit', name: 'Fit and stories', blurb: 'Who you are, why this job, and stories that prove it.' },
  { id: 'desk', name: 'Life on the desk', blurb: 'What analysts really do, the documents, the shortcuts and the manners.' },
];

const def = <const T extends readonly Skill[]>(xs: T): T => xs;

export const SKILLS = def([
  // ---------------------------------------------------------------- accounting
  { id: 'acct.is', topic: 'acct', name: 'Income statement', can: 'Walk from revenue to net income and say what sits on each line.', asks: 4, after: [] },
  { id: 'acct.bs', topic: 'acct', name: 'Balance sheet', can: 'Say what a company owns and owes, and why the two sides match.', asks: 4, after: [] },
  { id: 'acct.cf', topic: 'acct', name: 'Cash flow statement', can: 'Get from net income to the change in cash in three sections.', asks: 5, after: ['acct.is', 'acct.bs'] },
  { id: 'acct.link', topic: 'acct', name: 'Linking the statements', can: 'Take one change through all three statements and land on a balanced sheet.', asks: 5, after: ['acct.cf'] },
  { id: 'acct.da', topic: 'acct', name: 'Depreciation and capex', can: 'Explain why depreciation is an expense that costs no cash.', asks: 4, after: ['acct.is'] },
  { id: 'acct.wc', topic: 'acct', name: 'Working capital', can: 'Say why growing sales can eat cash.', asks: 5, after: ['acct.cf'] },
  { id: 'acct.accrual', topic: 'acct', name: 'Accruals and revenue timing', can: 'Tell when revenue and costs count, whatever the cash is doing.', asks: 3, after: ['acct.is', 'acct.bs'] },
  { id: 'acct.inv', topic: 'acct', name: 'Inventory and cost of goods', can: 'Follow inventory from purchase to sale, and through a write-down.', asks: 3, after: ['acct.wc'] },
  { id: 'acct.tax', topic: 'acct', name: 'Deferred taxes and losses', can: 'Explain why book taxes and cash taxes differ and where the gap is stored.', asks: 3, after: ['acct.link'] },
  { id: 'acct.sbc', topic: 'acct', name: 'Stock-based pay', can: 'Say what stock pay does to earnings, cash and the share count.', asks: 2, after: ['acct.link'] },
  { id: 'acct.debt', topic: 'acct', name: 'Debt, interest and leases', can: 'Carry a loan, its interest and a lease through the statements.', asks: 3, after: ['acct.link'] },
  { id: 'acct.gw', topic: 'acct', name: 'Goodwill and write-downs', can: 'Say where goodwill comes from and what happens when it is written down.', asks: 3, after: ['acct.link'] },
  { id: 'acct.qoe', topic: 'acct', name: 'Adjusted EBITDA', can: 'Decide which add-backs are fair and which are wishful.', asks: 3, after: ['acct.is'] },
  // ---------------------------------------------------------------- enterprise value
  { id: 'ev.bridge', topic: 'ev', name: 'Equity and enterprise value', can: 'Walk from share price to enterprise value and back.', asks: 5, after: ['acct.bs'] },
  { id: 'ev.diluted', topic: 'ev', name: 'Diluted shares', can: 'Count options and convertibles with the treasury stock method.', asks: 3, after: ['ev.bridge'] },
  { id: 'ev.moves', topic: 'ev', name: 'What moves enterprise value', can: 'Say what happens to both values when a company borrows, buys or pays out.', asks: 5, after: ['ev.bridge'] },
  { id: 'ev.pairs', topic: 'ev', name: 'Matching multiples', can: 'Pair each value with the right line of the income statement.', asks: 4, after: ['ev.bridge'] },
  { id: 'ev.other', topic: 'ev', name: 'Odd items in enterprise value', can: 'Place minority interests, stakes in others, pensions and leases in the bridge.', asks: 2, after: ['ev.bridge'] },
  // ---------------------------------------------------------------- valuation
  { id: 'val.comps', topic: 'val', name: 'Comparable companies', can: 'Pick a fair peer group and value a company from it.', asks: 5, after: ['ev.pairs'] },
  { id: 'val.precedents', topic: 'val', name: 'Past deals', can: 'Value a company from what buyers paid, and say why it runs higher.', asks: 4, after: ['val.comps'] },
  { id: 'val.multiples', topic: 'val', name: 'What drives a multiple', can: 'Explain why one company trades at 15x and its rival at 8x.', asks: 4, after: ['ev.pairs'] },
  { id: 'val.ltm', topic: 'val', name: 'Last twelve months', can: 'Build LTM figures and line up different year ends.', asks: 2, after: ['val.comps'] },
  { id: 'val.methods', topic: 'val', name: 'Choosing a valuation method', can: 'Rank the methods for a given company and defend the range.', asks: 5, after: ['val.comps', 'val.precedents'] },
  { id: 'val.sectors', topic: 'val', name: 'Valuing different sectors', can: 'Say how banks, property, software and mines are valued differently.', asks: 2, after: ['val.methods'] },
  // ---------------------------------------------------------------- dcf
  { id: 'dcf.fcf', topic: 'dcf', name: 'Free cash flow', can: 'Build unlevered free cash flow from revenue down.', asks: 5, after: ['acct.link'] },
  { id: 'dcf.capm', topic: 'dcf', name: 'Cost of equity and beta', can: 'Get a cost of equity, and unlever and relever a beta.', asks: 4, after: ['dcf.fcf'] },
  { id: 'dcf.wacc', topic: 'dcf', name: 'WACC', can: 'Blend the cost of debt and equity at market weights.', asks: 5, after: ['dcf.capm'] },
  { id: 'dcf.tv', topic: 'dcf', name: 'Terminal value', can: 'Value the years after the forecast two ways and check one with the other.', asks: 4, after: ['dcf.fcf'] },
  { id: 'dcf.discount', topic: 'dcf', name: 'Discounting', can: 'Bring future cash to today, at year end or mid-year.', asks: 4, after: ['math.pct'] },
  { id: 'dcf.sens', topic: 'dcf', name: 'What moves a DCF', can: 'Predict which way value goes, and which input matters most.', asks: 4, after: ['dcf.wacc', 'dcf.tv'] },
  { id: 'dcf.levered', topic: 'dcf', name: 'Levered and other DCFs', can: 'Say when to discount cash to shareholders instead, and at what rate.', asks: 2, after: ['dcf.wacc'] },
  // ---------------------------------------------------------------- mergers
  { id: 'ma.accretion', topic: 'ma', name: 'Accretion and dilution', can: 'Work out whether a deal raises earnings per share.', asks: 5, after: ['ev.diluted', 'acct.link'] },
  { id: 'ma.rules', topic: 'ma', name: 'Quick accretion rules', can: 'Call it accretive or dilutive from two P/Es or a funding cost.', asks: 4, after: ['ma.accretion'] },
  { id: 'ma.ppa', topic: 'ma', name: 'Purchase accounting', can: 'Split a purchase price into assets, intangibles, deferred tax and goodwill.', asks: 3, after: ['acct.gw', 'acct.tax'] },
  { id: 'ma.synergy', topic: 'ma', name: 'Synergies and why deals happen', can: 'Tell cost synergies from hopes, and say what they are worth.', asks: 4, after: ['ma.accretion'] },
  { id: 'ma.structure', topic: 'ma', name: 'Paying with cash or stock', can: 'Compare cash and stock, set an exchange ratio, and read an earnout.', asks: 3, after: ['ma.accretion'] },
  { id: 'ma.process', topic: 'ma', name: 'How a company is sold', can: 'Take a company from first pitch to signed deal, in order.', asks: 4, after: [] },
  { id: 'ma.public', topic: 'ma', name: 'Buying public companies', can: 'Explain premiums, tenders, fairness opinions and defenses.', asks: 2, after: ['ma.process'] },
  // ---------------------------------------------------------------- buyouts
  { id: 'lbo.basics', topic: 'lbo', name: 'Why buyouts work', can: 'Name what makes a good target and why debt lifts returns.', asks: 5, after: ['ev.bridge'] },
  { id: 'lbo.su', topic: 'lbo', name: 'Sources and uses', can: 'Lay out where the money comes from and where it goes.', asks: 3, after: ['lbo.basics'] },
  { id: 'lbo.returns', topic: 'lbo', name: 'IRR and MOIC', can: 'Turn money in, money out and years into a return, in your head.', asks: 4, after: ['math.cagr', 'lbo.basics'] },
  { id: 'lbo.paper', topic: 'lbo', name: 'The paper LBO', can: 'Do a whole buyout with a pencil in five minutes.', asks: 3, after: ['lbo.su', 'lbo.returns'] },
  { id: 'lbo.debt', topic: 'lbo', name: 'Kinds of debt', can: 'Rank the layers of debt by cost, safety and rules.', asks: 3, after: ['lbo.basics'] },
  { id: 'lbo.value', topic: 'lbo', name: 'Where buyout returns come from', can: 'Split a return into growth, debt paid down and a better multiple.', asks: 3, after: ['lbo.returns'] },
  { id: 'lbo.exit', topic: 'lbo', name: 'Exits and recaps', can: 'Compare selling, listing and paying yourself a dividend.', asks: 2, after: ['lbo.returns'] },
  // ---------------------------------------------------------------- oil and gas
  { id: 'energy.basics', topic: 'energy', name: 'Who does what in oil and gas', can: 'Say how upstream, midstream, downstream and services each make money.', asks: 4, after: [] },
  { id: 'energy.reserves', topic: 'energy', name: 'Oil and gas reserves', can: 'Tell proved, probable and possible apart, and price each.', asks: 4, after: ['energy.basics'] },
  { id: 'energy.decline', topic: 'energy', name: 'Decline curves', can: 'Read a type curve and say what it does to spending.', asks: 3, after: ['energy.reserves'] },
  { id: 'energy.nav', topic: 'energy', name: 'Net asset value', can: 'Walk through a NAV and say why producers use it instead of a DCF.', asks: 5, after: ['energy.reserves', 'dcf.discount'] },
  { id: 'energy.metrics', topic: 'energy', name: 'EBITDAX and producer multiples', can: 'Use EBITDAX, flowing barrels, reserves and netbacks.', asks: 4, after: ['energy.basics', 'ev.pairs'] },
  { id: 'energy.price', topic: 'energy', name: 'Energy prices and hedging', can: 'Explain strip prices, differentials, and what a swap or collar locks in.', asks: 3, after: ['energy.basics'] },
  { id: 'energy.midstream', topic: 'energy', name: 'Pipelines and partnerships', can: 'Value a fee business and test whether its payout is covered.', asks: 3, after: ['energy.basics'] },
  { id: 'energy.finance', topic: 'energy', name: 'Reserve loans and asset deals', can: 'Explain a borrowing base and how acreage changes hands.', asks: 3, after: ['energy.reserves'] },
  { id: 'energy.power', topic: 'energy', name: 'Power and the transition', can: 'Say how utilities, merchant plants and renewables are paid and valued.', asks: 2, after: ['energy.basics'] },
  // ---------------------------------------------------------------- markets and credit
  { id: 'mkts.bonds', topic: 'mkts', name: 'Bond math', can: 'Say which way price goes when yield moves, and by about how much.', asks: 3, after: ['dcf.discount'] },
  { id: 'mkts.credit', topic: 'mkts', name: 'Reading credit', can: 'Judge whether a company can carry its debt.', asks: 3, after: ['acct.debt'] },
  { id: 'mkts.debt', topic: 'mkts', name: 'Loans and bonds', can: 'Compare loans, high-yield and investment-grade bonds.', asks: 2, after: ['mkts.credit'] },
  { id: 'mkts.equity', topic: 'mkts', name: 'Share sales', can: 'Walk through an IPO, a follow-on and a convertible.', asks: 3, after: ['ev.diluted'] },
  { id: 'mkts.rx', topic: 'mkts', name: 'When a company cannot pay', can: 'Run a recovery waterfall and find the layer that ends up owning it.', asks: 2, after: ['mkts.credit'] },
  { id: 'mkts.macro', topic: 'mkts', name: 'Rates and the economy', can: 'Explain the curve, the Fed, and what both do to deals.', asks: 3, after: [] },
  // ---------------------------------------------------------------- founder finance
  { id: 'founder.captable', topic: 'founder', name: 'Cap tables', can: 'Work out who owns what after a round and an option pool.', asks: 1, after: ['math.pct'] },
  { id: 'founder.safe', topic: 'founder', name: 'SAFEs and notes', can: 'Convert a SAFE with a cap and a discount into shares.', asks: 1, after: ['founder.captable'] },
  { id: 'founder.terms', topic: 'founder', name: 'Who gets paid first', can: 'Split an exit among preferred and common.', asks: 1, after: ['founder.captable'] },
  { id: 'founder.unit', topic: 'founder', name: 'Unit economics', can: 'Say whether one more customer makes or loses money.', asks: 2, after: ['math.pct'] },
  { id: 'founder.runway', topic: 'founder', name: 'Burn and runway', can: 'Say how long the money lasts and when to raise.', asks: 1, after: ['acct.cf'] },
  { id: 'founder.vc', topic: 'founder', name: 'How venture investors think', can: 'Work backward from a fund to the price of a round.', asks: 1, after: ['founder.captable', 'math.cagr'] },
  // ---------------------------------------------------------------- mental math
  { id: 'math.pct', topic: 'math', name: 'Percentages and growth', can: 'Do percentages, margins and growth without a calculator.', asks: 4, after: [] },
  { id: 'math.mult', topic: 'math', name: 'Multiply and divide fast', can: 'Get within two percent in five seconds.', asks: 4, after: [] },
  { id: 'math.cagr', topic: 'math', name: 'Compounding shortcuts', can: 'Turn doublings and triplings into yearly growth.', asks: 3, after: ['math.pct'] },
  { id: 'math.est', topic: 'math', name: 'Rough estimates', can: 'Break a strange question into parts and get the right order of magnitude.', asks: 2, after: ['math.mult'] },
  { id: 'math.teasers', topic: 'math', name: 'Brain teasers', can: 'Think out loud through odds, logic and clocks.', asks: 2, after: [] },
  // ---------------------------------------------------------------- fit
  { id: 'fit.story', topic: 'fit', name: 'Tell me about yourself', can: 'Tell your story in 90 seconds and end on why you are in this room.', asks: 5, after: [] },
  { id: 'fit.why', topic: 'fit', name: 'Why banking, why us', can: 'Give reasons only you could give.', asks: 5, after: ['fit.story'] },
  { id: 'fit.behav', topic: 'fit', name: 'Stories that prove it', can: 'Answer "tell me about a time" with a real story and a result.', asks: 5, after: ['fit.story'] },
  { id: 'fit.deals', topic: 'fit', name: 'Talk about a deal', can: 'Explain one recent deal: who, how much, why, and what you think.', asks: 4, after: ['ma.synergy'] },
  { id: 'fit.markets', topic: 'fit', name: 'Pitch a company', can: 'Pitch one stock and survive the follow-ups.', asks: 3, after: ['val.multiples'] },
  { id: 'fit.curve', topic: 'fit', name: 'Hard questions about you', can: 'Handle a low grade, a gap, or "why not someone else?" calmly.', asks: 3, after: ['fit.story'] },
  { id: 'fit.ask', topic: 'fit', name: 'Your questions for them', can: 'Ask things that show you did the work.', asks: 4, after: [] },
  // ---------------------------------------------------------------- desk
  { id: 'desk.role', topic: 'desk', name: 'What an analyst does', can: 'Describe an analyst’s week and who asks for what.', asks: 4, after: [] },
  { id: 'desk.docs', topic: 'desk', name: 'Teasers, CIMs and pitch books', can: 'Say what each document is for and what must be in it.', asks: 3, after: ['desk.role'] },
  { id: 'desk.excel', topic: 'desk', name: 'Spreadsheet speed', can: 'Move, fill and format without touching the mouse.', asks: 2, after: [] },
  { id: 'desk.format', topic: 'desk', name: 'Building a clean model', can: 'Lay out a model someone else can check.', asks: 2, after: ['desk.excel'] },
  { id: 'desk.email', topic: 'desk', name: 'Emails and coffee chats', can: 'Get a reply, run the call, and follow up.', asks: 3, after: [] },
]);

export type SkillId = (typeof SKILLS)[number]['id'];

const byId = new Map<string, Skill<SkillId>>(SKILLS.map((s) => [s.id, s as Skill<SkillId>]));
const topicById = new Map<string, Topic>(TOPICS.map((t) => [t.id, t]));

export const isSkill = (id: string): id is SkillId => byId.has(id);
export function skill(id: SkillId): Skill<SkillId> { return byId.get(id)!; }
export function topic(id: TopicId): Topic { return topicById.get(id)!; }
export const topicOf = (id: SkillId): TopicId => id.slice(0, id.indexOf('.')) as TopicId;
export const skillsIn = (t: TopicId): Skill<SkillId>[] => SKILLS.filter((s) => s.topic === t) as Skill<SkillId>[];
export const ALL_SKILLS: readonly Skill<SkillId>[] = SKILLS as readonly Skill<SkillId>[];

/** "acct.link" as "acct-link", for the page address, which cannot hold a dot. */
export const slug = (id: string): string => id.replace(/[./]/g, '-');
const bySlug = new Map(ALL_SKILLS.map((s) => [slug(s.id), s.id]));
export const skillFromSlug = (s: string): SkillId | null => bySlug.get(s) ?? null;
