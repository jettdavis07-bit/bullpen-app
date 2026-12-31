/** Founder finance: who owns what, what investors ask for, and whether each customer makes money. */
import type { Entry } from './types';

export const founder: Entry[] = [
  // ---------------------------------------------------------------- who owns what
  {
    name: 'Cap table', aka: ['capitalization table'], skill: 'founder.captable', see: ['option-pool', 'founder-shares', 'diluted-shares', 'post-money-valuation'],
    def: 'A list of who owns what in a company: each holder, how many shares they have, and what percentage that is.',
    example: 'Founders hold 8 million shares, investors 1.5 million and the option pool 0.5 million. That is 80%, 15% and 5%.',
    watch: 'Count everything that can become a share, options not yet handed out included, or the percentages are wrong.',
  },
  {
    name: 'Founder shares', aka: ['founder stock', 'founders’ shares'], skill: 'founder.captable', see: ['vesting', 'common-shares', '83-b-election', 'cap-table'],
    def: 'The common shares founders get at the start for almost no money. They usually have to earn them over four years.',
    example: 'Two founders each buy 4 million shares at $0.0001 a share, which costs each of them $400.',
    watch: 'Without vesting, a founder who leaves after a few months keeps a large part of the company.',
  },
  {
    name: 'Option pool', aka: ['employee option pool'], skill: 'founder.captable', see: ['pre-money-valuation', 'cap-table', 'stock-options', '409a-valuation'],
    def: 'Shares set aside for people the company will hire. Investors usually want it made before their money goes in, so the founders pay for it.',
    example: 'An investor gets 20% and the pool is 10%, made before the round. The founders are left with 70%.',
    watch: 'A bigger pool lowers the price per share, so settle it together with the valuation.',
  },
  {
    name: 'Common shares', aka: ['common stock', 'ordinary shares'], skill: 'founder.terms', see: ['preferred-shares', 'founder-shares', 'liquidation-preference'],
    def: 'Ordinary shares. In a start-up founders and staff hold them, and in a listed company nearly everyone does. They are paid last.',
    example: 'In a $30m sale, investors take $10m first. The other $20m is split over 10 million common shares, so $2 each.',
    watch: 'They are worth less than the price investors just paid, because the investors’ shares have extra rights.',
  },
  {
    name: 'Preferred shares', aka: ['convertible preferred'], skill: 'founder.terms', see: ['liquidation-preference', 'common-shares', 'preferred-stock', 'participating-preferred'],
    def: 'The shares investors get in a start-up. They are paid back first in a sale, and the holder can turn them into common shares.',
    example: 'Investors put in $5m for 25%. In an $8m sale, 25% would be $2m, so they take their $5m first and the founders get $3m.',
    watch: 'In a listed company, preferred stock means shares with a set dividend, which is a different thing.',
  },
  // ---------------------------------------------------------------- what it is worth
  {
    name: 'Pre-money valuation', aka: ['pre-money'], skill: 'founder.captable', see: ['post-money-valuation', 'option-pool', 'priced-round'],
    def: 'What founders and investors agree that a company is worth before the new money goes in.',
    example: '$8m before the round and $2m of new money make $10m after it. The new investor owns 20%.',
    watch: 'Ask whether the option pool is counted in it, because that changes how much the founders keep.',
  },
  {
    name: 'Post-money valuation', aka: ['post-money'], skill: 'founder.captable', see: ['pre-money-valuation', 'priced-round', 'safe'],
    def: 'What a company is worth right after a round: the value before it plus the new money.',
    formula: '"Post-money" = investment / stake',
    example: 'An investor puts in $5m for 20%. The company is worth $25m after the round and $20m before it.',
    watch: 'An investor’s percentage is their money divided by this number, and never by the value before the round.',
  },
  {
    name: 'Priced round', aka: ['equity round'], skill: 'founder.captable', see: ['pre-money-valuation', 'series-a', 'safe', 'term-sheet'],
    def: 'A round where investors buy shares at a set price per share, based on an agreed value for the company.',
    example: 'The company is worth $8m before the round and has 8 million shares, so a share costs $1.00. $2m buys 2 million new ones.',
    watch: 'SAFEs and notes turn into shares here too, so work out the new cap table before you agree on a price.',
  },
  {
    name: 'Seed round', aka: ['seed', 'seed funding'], skill: 'founder.vc', see: ['series-a', 'safe', 'runway'],
    def: 'The first large check from outside investors, used to build a product and find the first customers.',
    example: 'A founder raises $2m at $10m post-money and gives up 20% of the company.',
    watch: 'Say what the money is meant to prove, because the next investors will pay for that proof.',
  },
  {
    name: 'Series A', skill: 'founder.vc', see: ['seed-round', 'priced-round', 'preferred-shares', 'cohort'],
    def: 'The first large round after the seed, usually for a company that has real customers and wants to grow faster.',
    example: '$10m for 20% values the company at $50m after the round.',
    watch: 'Investors ask for numbers now: how fast it grows, how many customers stay and what each one costs to win.',
  },
  {
    name: 'Down round', skill: 'founder.terms', see: ['anti-dilution-protection', 'pre-money-valuation', 'dilution'],
    def: 'A round where investors pay less per share than they did in the round before.',
    example: 'The last round was at $4.00 a share and this one is at $2.50, which is 37.5% lower.',
    watch: 'Compare the price per share, because the total value can look higher only because new money came in.',
  },
  // ---------------------------------------------------------------- money now, shares later
  {
    name: 'SAFE', aka: ['simple agreement for future equity', 'SAFEs'], skill: 'founder.safe', see: ['valuation-cap', 'conversion-discount', 'convertible-note', 'priced-round'],
    def: 'Simple agreement for future equity: an investor pays now and gets shares later, when the company next sells shares at a set price.',
    example: '$500,000 on a SAFE with a $10m post-money cap turns into 5% of the company, before the next round’s new shares.',
    watch: 'It is no loan: it earns no interest and has no date by which it must be paid back.',
  },
  {
    name: 'Valuation cap', aka: ['SAFE cap'], skill: 'founder.safe', see: ['safe', 'conversion-discount', 'convertible-note'],
    def: 'The highest company value at which a SAFE or a note turns into shares. It protects early investors if the price has gone up a lot.',
    example: 'The cap is $10m and the next round values the company at $20m. The early investor pays about half of what new investors pay per share.',
    watch: 'It limits the price an investor pays and is no agreement on what the company is worth today.',
  },
  {
    name: 'Conversion discount', aka: ['SAFE discount', 'note discount'], skill: 'founder.safe', see: ['valuation-cap', 'safe', 'convertible-note'],
    def: 'A price cut for early investors when their SAFE or note turns into shares, often 20%.',
    example: 'New investors pay $2.00 a share. With a 20% discount the early one pays $1.60, so $160,000 buys 100,000 shares.',
    watch: 'When there is a cap as well, the investor usually gets the better of the two and does not get both.',
  },
  {
    name: 'Convertible note', aka: ['convertible promissory note'], skill: 'founder.safe', see: ['safe', 'conversion-discount', 'valuation-cap', 'convertible-debt'],
    def: 'A loan to a young company that turns into shares at the next round, usually at a discount. It earns interest and has a due date.',
    example: '$100,000 at 6% is $106,000 after a year. The round is at $2.00 a share and the discount is 20%, so it turns into 66,250 shares.',
    watch: 'If no round comes before the due date, the company owes money it probably does not have.',
  },
  // ---------------------------------------------------------------- what investors ask for
  {
    name: 'Term sheet', skill: 'founder.terms', see: ['liquidation-preference', 'pre-money-valuation', 'letter-of-intent', 'option-pool'],
    def: 'A short document with the main terms of an investment: price, amount, who is paid first, seats on the board. Most of it is not binding.',
    example: '“$5m at $20m pre-money, paid back first in a sale, one board seat, and a 10% option pool.”',
    watch: 'Read past the valuation, because the other terms can cost founders more than a lower price would.',
  },
  {
    name: 'Liquidation preference', aka: ['liq pref'], skill: 'founder.terms', see: ['preferred-shares', 'participating-preferred', 'common-shares'],
    def: 'What investors get back before anyone else when a company is sold, usually the amount they put in.',
    example: '$10m was invested for 20%. In a $30m sale the investors take $10m, because 20% would be only $6m.',
    watch: 'It matters in a small sale, and in a large one investors do better by turning their shares into common.',
  },
  {
    name: 'Participating preferred', aka: ['participating preferred stock'], skill: 'founder.terms', see: ['participation-cap', 'liquidation-preference', 'preferred-shares'],
    def: 'Preferred shares that first get their money back and then also share in what is left, as if they were common.',
    example: '$10m was invested for 20%, and the company sells for $60m. The investors take $10m and 20% of the other $50m, so $20m. Without this right they would take $12m.',
    watch: 'Investors get paid twice, so founders should push back on it.',
  },
  {
    name: 'Participation cap', aka: ['capped participation'], skill: 'founder.terms', see: ['participating-preferred', 'liquidation-preference'],
    def: 'A limit on how much participating preferred can take in total, often two or three times what was put in.',
    example: 'With $10m invested and a limit of 3x, the investors stop at $30m, unless turning into common would bring them more.',
    watch: 'Between a middling sale and a very large one, the investors get the same amount whatever the price is.',
  },
  {
    name: 'Anti-dilution protection', aka: ['anti-dilution', 'full ratchet', 'weighted average anti-dilution'], skill: 'founder.terms', see: ['down-round', 'preferred-shares', 'dilution'],
    def: 'A right that lowers the price early investors paid if the company later sells shares for less, so that they get more shares.',
    example: 'An investor bought 1 million shares at $2.00 and the next round is at $1.00. With the strongest version, a full ratchet, they turn into 2 million.',
    watch: 'The common version, the weighted average, moves the price only part of the way and is easier on founders.',
  },
  {
    name: 'Pro rata rights', aka: ['pro rata', 'preemptive rights'], skill: 'founder.vc', see: ['dilution', 'series-a', 'rights-offering'],
    def: 'An investor’s right to buy enough of the next round to keep the same percentage of the company.',
    example: 'An investor with 10% may buy 10% of the next $20m round, which costs $2m.',
    watch: 'Early investors use it on their best companies, which leaves less room for new ones.',
  },
  // ---------------------------------------------------------------- earning the shares
  {
    name: 'Vesting', aka: ['vesting schedule'], skill: 'founder.captable', see: ['cliff', 'founder-shares', '83-b-election', 'restricted-stock-units'],
    def: 'Earning your shares or options bit by bit by staying at the company, usually over four years.',
    example: '48,000 shares over 48 months are 1,000 a month. Leave after two years and you keep half, or 24,000.',
    watch: 'Shares that are not earned go back to the company, which protects the founders who stay.',
  },
  {
    name: 'Cliff', aka: ['vesting cliff', 'one-year cliff'], skill: 'founder.captable', see: ['vesting', 'founder-shares'],
    def: 'The first stretch of vesting, usually a year, in which you earn nothing. When it ends you get all of that year’s shares at once.',
    example: 'A grant of 48,000 shares over four years has a one-year cliff. Leave after 11 months and you get none. Stay 12 and you have 12,000.',
    watch: 'It keeps a hire who leaves in the first months from owning a part of the company.',
  },
  {
    name: '83(b) election', aka: ['83(b)'], skill: 'founder.captable', see: ['vesting', 'founder-shares', '409a-valuation'],
    def: 'A letter to the IRS asking to be taxed on shares now, while they are worth almost nothing, instead of each time some of them vest.',
    example: 'Your shares are worth $400 today and might be worth $400,000 by the time they vest. With the letter, you pay income tax on the $400 less what you paid for them. If you paid $400, that is nothing.',
    watch: 'It has to go out within 30 days of getting the shares, and a missed deadline cannot be repaired.',
  },
  {
    name: '409A valuation', aka: ['409A'], skill: 'founder.captable', see: ['stock-options', 'common-shares', 'option-pool'],
    def: 'An outside estimate of what a private company’s common shares are worth. It sets the lowest price at which staff can be given options.',
    example: 'Investors pay $2.00 for preferred shares, and the estimate puts common shares at $0.60. Options are granted at $0.60.',
    watch: 'It lasts for 12 months at most, and a new round or other big news ends it sooner.',
  },
  // ---------------------------------------------------------------- how long the money lasts
  {
    name: 'Burn rate', aka: ['burn', 'cash burn', 'net burn'], skill: 'founder.runway', see: ['runway', 'burn-multiple', 'break-even'],
    def: 'How much cash a young company loses each month. Net burn is the money going out less the money coming in.',
    example: '$500,000 goes out and $200,000 comes in each month. Net burn is $300,000.',
    watch: 'Say whether you mean gross or net, because gross burn leaves out the money coming in.',
  },
  {
    name: 'Runway', aka: ['cash runway'], skill: 'founder.runway', see: ['burn-rate', 'seed-round', 'break-even'],
    def: 'How many months a company’s cash will last if it keeps losing money at today’s rate.',
    formula: 'Runway = cash / net burn a month',
    example: '$3.6m in the bank and a net burn of $300,000 a month make 12 months.',
    watch: 'Raising money takes months, so a company has to start long before this gets to zero.',
  },
  {
    name: 'Burn multiple', skill: 'founder.runway', see: ['burn-rate', 'annual-recurring-revenue', 'rule-of-40'],
    def: 'How much cash a company burns for each new dollar of yearly recurring revenue. Lower is better.',
    formula: 'Burn multiple = net burn / new ARR',
    example: 'A company burns $6m in a year and adds $4m of recurring revenue. That is 1.5x.',
    watch: 'It shows in one number whether growth is being bought at too high a price.',
  },
  // ---------------------------------------------------------------- one customer at a time
  {
    name: 'CAC', aka: ['customer acquisition cost', 'cost to acquire a customer'], skill: 'founder.unit', see: ['ltv', 'payback-period', 'contribution-margin'],
    def: 'Customer acquisition cost: what a company spends on sales and marketing to win one new customer.',
    formula: 'CAC = sales and marketing / new customers',
    example: '$600,000 of sales and marketing brings in 2,000 customers, so each one costs $300.',
    watch: 'Count salaries as well as ads, or it looks lower than it is.',
  },
  {
    name: 'LTV', aka: ['lifetime value', 'customer lifetime value', 'CLV'], skill: 'founder.unit', see: ['cac', 'churn', 'contribution-margin', 'payback-period'],
    def: 'Lifetime value: the profit one customer brings in before leaving, after the cost of serving them.',
    formula: 'LTV = monthly profit / monthly churn',
    example: 'A customer pays $50 a month at an 80% margin, so $40. If 4% of customers leave each month, one is worth $1,000.',
    watch: 'Use profit instead of revenue, and note that lenders say LTV for loan to value.',
  },
  {
    name: 'Payback period', aka: ['CAC payback', 'payback'], skill: 'founder.unit', see: ['cac', 'ltv', 'contribution-margin'],
    def: 'How many months it takes to earn back what a customer cost to win, or what a project cost to build.',
    example: 'A customer costs $300 to win and brings in $25 of profit a month. That is 12 months.',
    watch: 'It leaves out everything after that point, so a short one can still belong to a poor business.',
  },
  {
    name: 'Churn', aka: ['churn rate', 'customer churn'], skill: 'founder.unit', see: ['ltv', 'cohort', 'net-revenue-retention'],
    def: 'The share of customers, or of subscription revenue, that a company loses in a month or a year.',
    example: 'A company starts the month with 2,000 customers and loses 60, which is 3%. At that pace it loses about 31% in a year.',
    watch: 'Do not multiply a monthly rate by 12, because each month’s loss comes out of a smaller group.',
  },
  {
    name: 'Contribution margin', aka: ['contribution'], skill: 'founder.unit', see: ['gross-margin', 'break-even', 'cac'],
    def: 'What one sale leaves after the costs that come with that sale. It has to pay for everything else.',
    example: 'A $50 meal kit costs $30 in food and $8 to pack and ship. It leaves $12, or 24%.',
    watch: 'If it is below zero, selling more only loses more.',
  },
  {
    name: 'Cohort', aka: ['cohort analysis', 'customer cohort'], skill: 'founder.unit', see: ['churn', 'net-revenue-retention', 'ltv'],
    def: 'A group of customers who joined at the same time, followed month by month to see how many stay.',
    example: 'Of 1,000 people who joined in January, 700 were left in April and 650 in July. The losses are slowing down.',
    watch: 'The total can grow because of new customers while every older group is shrinking.',
  },
  {
    name: 'Gross merchandise value', aka: ['GMV'], skill: 'founder.unit', see: ['take-rate', 'revenue'],
    def: 'The full price of everything sold through a marketplace. Most of it goes to the sellers.',
    example: 'People buy $100m of goods through a site that keeps 12%. Its revenue is $12m.',
    watch: 'It is much bigger than revenue, so check which of the two a marketplace is talking about.',
  },
  {
    name: 'Take rate', skill: 'founder.unit', see: ['gross-merchandise-value', 'revenue', 'gross-margin'],
    def: 'The part of each sale that a marketplace keeps as its own revenue, as a percentage.',
    formula: 'Take rate = revenue / GMV',
    example: '$12m of revenue on $100m of goods sold through the site is 12%.',
    watch: 'Raising it lifts revenue at once, and it can also drive sellers away.',
  },
  {
    name: 'Break-even', aka: ['break-even point', 'breakeven point'], skill: 'founder.unit', see: ['contribution-margin', 'operating-leverage', 'burn-rate', 'bootstrapping'],
    def: 'The point where sales just cover all costs, so that there is no profit and no loss.',
    formula: 'Units = fixed costs / contribution per unit',
    example: 'Fixed costs are $60,000 a month and each sale leaves $12. It takes 5,000 sales a month.',
    watch: 'Divide by what each sale leaves after its own costs, and never by its full price.',
  },
  // ---------------------------------------------------------------- the investors
  {
    name: 'Venture capital', aka: ['VC'], skill: 'founder.vc', see: ['power-law', 'private-equity', 'series-a', 'preferred-shares'],
    def: 'Money for young, risky companies in return for part of the ownership. The investors expect most to fail and a few to win big.',
    example: 'A fund puts $2m into each of 25 companies. One of them returns $150m, which is three times the whole $50m.',
    watch: 'Private equity buys whole companies with debt, and venture capital buys small stakes without it.',
  },
  {
    name: 'Power law', aka: ['power law returns'], skill: 'founder.vc', see: ['venture-capital', 'expected-value', 'moic'],
    def: 'A pattern in which one result is bigger than all the others together. In venture funds, one company often makes most of the money.',
    example: 'A fund puts $1m into each of 20 companies. 12 return nothing, seven return $2m each and one returns $60m, which is 81% of the total.',
    watch: 'It explains why these investors ask how big a company could get before they ask how safe it is.',
  },
  {
    name: 'Bootstrapping', aka: ['bootstrapped'], skill: 'founder.vc', see: ['venture-capital', 'break-even', 'burn-rate'],
    def: 'Building a company from its own sales and the founder’s savings, without outside investors.',
    example: 'A founder starts with $20,000 of savings, pays every bill from sales after the first year and still owns 100%.',
    watch: 'The founder keeps control, and growth is limited to what the sales can pay for.',
  },
];
