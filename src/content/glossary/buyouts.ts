/** Buyouts: how they are paid for, the layers of debt, what the fund gets back, and who the fund is. */
import type { Entry } from './types';

export const buyouts: Entry[] = [
  // ---------------------------------------------------------------- the deal
  {
    name: 'Leveraged buyout', aka: ['LBO', 'buyout'], skill: 'lbo.basics', see: ['private-equity', 'sources-and-uses', 'irr', 'paper-lbo'],
    def: 'Buying a company using a lot of borrowed money, which the company itself pays back. The buyer sells it some years later.',
    example: 'Pay $500m, with $300m of debt and $200m of equity. Repay $150m of the debt and sell for $600m. The equity gets $450m, or 2.25 times its money.',
    watch: 'The company owes the debt, so the most the fund can lose is the equity it put in.',
  },
  {
    name: 'Private equity', aka: ['PE', 'buyout fund', 'private equity firm'], skill: 'lbo.basics', see: ['leveraged-buyout', 'general-partner', 'limited-partner', 'venture-capital'],
    def: 'Firms that raise money from investors such as pension funds, buy whole companies with it, try to improve them, and sell them.',
    example: 'A $1bn fund buys 10 companies with about $100m of equity in each, and holds each one for about five years.',
    watch: 'Be ready to say how it differs from venture capital, which buys small parts of young companies and uses no debt.',
  },
  {
    name: 'Sources and uses', aka: ['S&U', 'sources & uses'], skill: 'lbo.su', see: ['sponsor-equity', 'transaction-fees', 'financing-fees', 'leveraged-buyout'],
    def: 'A table with two equal sides: where the money for a deal comes from, and what it is spent on.',
    example: 'Uses: a $500m price and $20m of fees. Sources: $300m of debt and $220m of equity. Each side comes to $520m.',
    watch: 'Equity is the number that makes the two sides equal, so work it out last.',
  },
  {
    name: 'Sponsor equity', aka: ['equity check', 'equity contribution'], skill: 'lbo.su', see: ['sources-and-uses', 'management-rollover', 'moic', 'financial-sponsor'],
    def: 'The fund’s own money in a buyout: what is still left to pay once all the debt has been raised.',
    formula: 'Sponsor equity = total uses - debt',
    example: 'The deal needs $520m and lenders give $300m. The fund puts in $220m, or 42% of the total.',
    watch: 'Put the fees into the uses before you work it out, and take off what the managers put in as well.',
  },
  {
    name: 'Management rollover', aka: ['rollover', 'rollover equity', 'equity rollover'], skill: 'lbo.su', see: ['sponsor-equity', 'sources-and-uses', 'leveraged-buyout'],
    def: 'When the owners or managers of a company being sold keep part of their money in it instead of taking everything in cash.',
    example: 'A founder sells for $100m and puts $15m of it back in. The new equity is $50m in all, so the founder owns 30% of it.',
    watch: 'It lowers the check the fund writes and gives the people who know the business a reason to stay.',
  },
  {
    name: 'Transaction fees', aka: ['deal fees', 'advisory fees', 'transaction costs'], skill: 'lbo.su', see: ['financing-fees', 'sources-and-uses', 'success-fee'],
    def: 'What a buyer pays its bankers, lawyers and accountants to get a deal done.',
    example: '2% of a $500m price is $10m, and it goes into the uses.',
    watch: 'The buyer takes these as an expense at closing, while fees for raising debt are spread over the life of the loan.',
  },
  {
    name: 'Financing fees', aka: ['debt issuance costs', 'debt fees'], skill: 'lbo.su', see: ['transaction-fees', 'oid', 'sources-and-uses', 'non-cash-expense'],
    def: 'What a company pays banks for raising its debt. The cost is spread over the life of the loan.',
    example: '3% of $300m of debt is $9m. Over a six-year loan that is $1.5m of expense a year.',
    watch: 'The cash goes out on day one, so the yearly charge is added back in cash flow.',
  },
  // ---------------------------------------------------------------- how much debt
  {
    name: 'Leverage ratio', aka: ['debt to EBITDA', 'debt/EBITDA', 'leverage', 'total leverage'], skill: 'lbo.debt', see: ['net-debt', 'debt-capacity', 'leverage-covenant', 'interest-coverage'],
    def: 'Debt divided by EBITDA. It says how many years of EBITDA the debt comes to.',
    formula: 'Leverage = debt / EBITDA',
    example: '$300m of debt on $60m of EBITDA is 5.0x. After $30m of cash, net leverage is 4.5x.',
    watch: 'Ask whether cash has been taken off, and whose EBITDA it is.',
  },
  {
    name: 'Debt capacity', skill: 'lbo.debt', see: ['leverage-ratio', 'interest-coverage', 'covenant'],
    def: 'How much debt a company can carry and still pay the interest and the repayments in a bad year.',
    example: 'Lenders offer 5x on $60m of EBITDA, which is $300m. At 10% interest that costs $30m a year, so EBITDA covers it 2.0x.',
    watch: 'Steady cash flow raises it more than size does, so a company whose profit swings can borrow less.',
  },
  // ---------------------------------------------------------------- the layers
  {
    name: 'Revolver', aka: ['revolving credit facility', 'RCF', 'revolving credit line'], skill: 'lbo.debt', see: ['term-loan-a', 'borrowing-base', 'covenant'],
    def: 'A loan that works like a company credit card: borrow when cash is short and pay it back when cash comes in, up to a limit.',
    example: 'A company has drawn $10m of a $50m revolver. It pays interest on the $10m and a small fee on the other $40m.',
    watch: 'It is there for gaps in cash, so a company that draws it every month to pay its bills has a problem.',
  },
  {
    name: 'Term loan A', aka: ['TLA'], skill: 'lbo.debt', see: ['term-loan-b', 'revolver', 'amortization-schedule'],
    def: 'A bank loan paid back in steady steps over about five years. Banks usually keep it themselves, and it is cheaper than a term loan B.',
    example: '$100m over five years might be repaid 5%, 10%, 15%, 20% and 50%.',
    watch: 'Its repayments use up cash early, so buyout funds often prefer a term loan B.',
  },
  {
    name: 'Term loan B', aka: ['TLB', 'institutional term loan'], skill: 'lbo.debt', see: ['term-loan-a', 'leveraged-loan', 'cash-sweep', 'sofr'],
    def: 'A loan sold to investment funds. Only about 1% is repaid each year, and the rest falls due at the end, often after seven years.',
    example: 'A $200m loan repays $2m a year for six years and the last $188m in year seven.',
    watch: 'Small repayments leave cash free, and a cash sweep often takes part of it to pay the loan down early.',
  },
  {
    name: 'Second lien', aka: ['second lien loan', 'second-lien debt'], skill: 'lbo.debt', see: ['collateral', 'seniority', 'term-loan-b', 'recovery-rate'],
    def: 'A loan with a claim on the same collateral as the first loan, paid only after the first one has been paid in full.',
    example: 'The collateral sells for $260m. The first lender is owed $200m and gets all of it. The second is owed $80m and gets $60m.',
    watch: 'It is ahead of unsecured debt only as far as the collateral goes.',
  },
  {
    name: 'Unitranche', aka: ['unitranche loan'], skill: 'lbo.debt', see: ['second-lien', 'term-loan-b', 'middle-market'],
    def: 'One loan that takes the place of a senior and a junior one, at a rate in between. Private credit funds are the usual lenders.',
    example: '$120m at 8% and $40m at 12% cost $14.4m a year. One loan of $160m at 9% costs the same.',
    watch: 'Borrowers like dealing with one lender and closing fast, and may pay a little more for it.',
  },
  {
    name: 'Senior notes', aka: ['senior unsecured notes'], skill: 'lbo.debt', see: ['high-yield-bond', 'subordinated-debt', 'call-protection', 'incurrence-covenant'],
    def: 'Bonds that are paid before junior debt. They pay a fixed rate, and the whole amount falls due on the last day.',
    example: '$200m at 9% for eight years is $18m of interest a year, and then the $200m in year eight.',
    watch: 'Senior is about whose turn it is, so without collateral they still come after the bank loans in practice.',
  },
  {
    name: 'High-yield bond', aka: ['junk bond', 'speculative-grade bond'], skill: 'mkts.debt', see: ['high-yield', 'senior-notes', 'call-protection', 'credit-rating'],
    def: 'A bond from a company rated below investment grade. It pays more, because there is a bigger chance of not being paid back.',
    example: 'A safe company borrows at 5% and a risky one at 8.5% for the same number of years. The extra 3.5% pays for the risk.',
    watch: 'It has looser rules than a loan, and it costs money to pay back early.',
  },
  {
    name: 'Subordinated debt', aka: ['junior debt', 'sub debt', 'subordinated notes'], skill: 'lbo.debt', see: ['seniority', 'mezzanine-debt', 'recovery-rate'],
    def: 'Debt whose lenders have agreed to wait until other lenders are paid if things go wrong. They charge more for waiting.',
    example: 'A company is worth $350m and owes $300m of senior debt and $100m of junior debt. The junior lenders get $50m, or 50%.',
    watch: 'The order matters only in trouble, and in good years every lender gets its interest on time.',
  },
  {
    name: 'Mezzanine debt', aka: ['mezz', 'mezzanine'], skill: 'lbo.debt', see: ['subordinated-debt', 'pik-interest', 'warrants', 'unitranche'],
    def: 'A layer between debt and equity: a junior loan with high interest, part of it added to the loan, and often a small right to shares.',
    example: '$50m at 8% in cash plus 4% added to the loan. After a year the lender has received $4m and is owed $52m.',
    watch: 'It costs more than other debt and less than equity, which is why it fills the gap between them.',
  },
  {
    name: 'Seller note', aka: ['seller financing', 'vendor note'], skill: 'lbo.debt', see: ['earnout', 'subordinated-debt', 'sources-and-uses'],
    def: 'A part of the price that the seller agrees to be paid later, as a loan to the buyer.',
    example: 'On a $50m sale the buyer pays $42m now and owes the seller $8m.',
    watch: 'It fills a gap in the financing and shows that the seller trusts the business to pay it back.',
  },
  // ---------------------------------------------------------------- the rules of a loan
  {
    name: 'Covenant', aka: ['covenants', 'loan covenant'], skill: 'lbo.debt', see: ['maintenance-covenant', 'incurrence-covenant', 'leverage-covenant', 'default'],
    def: 'A rule in a loan or a bond that the borrower has to keep, such as a limit on debt or on dividends.',
    example: 'Debt may not go above 5.0x EBITDA. With $200m of debt, EBITDA can fall to $40m before the rule is broken.',
    watch: 'Know the two kinds: maintenance covenants, tested every quarter, and incurrence covenants, tested when the company does something.',
  },
  {
    name: 'Maintenance covenant', skill: 'lbo.debt', see: ['covenant', 'incurrence-covenant', 'leverage-covenant', 'default'],
    def: 'A loan rule tested every quarter, whatever the company does, such as keeping debt under five times EBITDA.',
    example: 'The limit is 5.0x and debt is $200m. EBITDA falls from $50m to $38m, so leverage goes from 4.0x to 5.3x and the rule is broken.',
    watch: 'It brings lenders to the table early, before any payment is missed.',
  },
  {
    name: 'Incurrence covenant', skill: 'lbo.debt', see: ['covenant', 'maintenance-covenant', 'high-yield-bond'],
    def: 'A rule tested only when the company does something, such as borrowing more or paying a dividend.',
    example: 'New debt is allowed only below 5.0x. If EBITDA falls and leverage climbs to 6.0x by itself, no rule is broken.',
    watch: 'High-yield bonds usually have this kind, so one bad year does not break the rule.',
  },
  {
    name: 'Amortization schedule', aka: ['repayment schedule'], skill: 'lbo.debt', see: ['term-loan-a', 'cash-sweep', 'amortization'],
    def: 'A table of how a loan is paid back: each payment, how much of it is interest, and what is still owed.',
    example: '$100m at 8%, repaid $20m a year. Year one has $8m of interest. Year two has $6.4m, because only $80m is still owed.',
    watch: 'Repaying a loan is no expense, so only the interest is on the income statement.',
  },
  {
    name: 'Cash sweep', aka: ['excess cash flow sweep'], skill: 'lbo.debt', see: ['term-loan-b', 'deleveraging', 'amortization-schedule', 'free-cash-flow'],
    def: 'Using spare cash each year to pay debt down early, beyond the payments that are due.',
    example: 'Of $40m of free cash flow, $5m goes to required payments and $5m stays as a cushion. The other $30m pays down debt.',
    watch: 'The bank loan is paid first even when other debt costs more, because the contracts say so.',
  },
  {
    name: 'Call protection', aka: ['call premium', 'non-call period', 'prepayment penalty'], skill: 'lbo.debt', see: ['high-yield-bond', 'senior-notes', 'fixed-rate'],
    def: 'A rule that keeps a borrower from paying a bond back early for some years, or charges a fee for doing it.',
    example: 'A bond can be paid back after three years at 104.5% of its face value. On $200m that is a fee of $9m.',
    watch: 'It protects investors from losing a good rate when market rates fall.',
  },
  {
    name: 'OID', aka: ['original issue discount'], skill: 'lbo.debt', see: ['financing-fees', 'yield-to-maturity', 'term-loan-b'],
    def: 'Original issue discount: the lender hands over a little less than the borrower has to pay back. It is extra pay for the lender.',
    example: 'A $200m loan sold at 98% of face value brings in $196m, and the full $200m is due at the end.',
    watch: 'On a loan expected to last four years, each point of it adds about a quarter of a point to the yearly yield.',
  },
  {
    name: 'SOFR', aka: ['secured overnight financing rate'], skill: 'mkts.debt', see: ['floating-rate', 'federal-funds-rate', 'term-loan-b'],
    def: 'Secured overnight financing rate: what it costs to borrow overnight against US government bonds. Most US floating-rate loans are priced from it.',
    example: 'A loan at SOFR plus 3.5% costs 7.5% when SOFR is 4%, and 6.5% when it is 3%.',
    watch: 'It took the place of LIBOR, so an old guide that says LIBOR plus a margin means the same idea.',
  },
  // ---------------------------------------------------------------- what comes back
  {
    name: 'MOIC', aka: ['multiple of invested capital', 'multiple of money', 'MoM', 'money multiple', 'cash-on-cash return'], skill: 'lbo.returns', see: ['irr', 'holding-period', 'sponsor-equity'],
    def: 'Multiple of invested capital: everything an investor got back, divided by everything it put in.',
    formula: 'MOIC = money out / money in',
    example: 'Put in $200m and get back $500m: 2.5x, whether it took three years or seven.',
    watch: 'It ignores time, so give it together with IRR.',
  },
  {
    name: 'Holding period', aka: ['hold period'], skill: 'lbo.returns', see: ['irr', 'moic', 'exit'],
    def: 'The years between buying a company and selling it. Buyout funds often plan for about five.',
    example: 'Doubling your money takes about 26% a year over three years, and about 15% a year over five.',
    watch: 'The same multiple of money is a lower yearly return the longer you hold.',
  },
  {
    name: 'Multiple expansion', skill: 'lbo.value', see: ['deleveraging', 'exit', 'ev-ebitda'],
    def: 'Selling a company for a higher multiple of EBITDA than you paid for it.',
    example: 'Buy at 8x and sell at 9x, with EBITDA of $60m both times. That is $60m of value with no growth at all.',
    watch: 'Assume none of it in a model, because nobody can promise what buyers will pay in five years.',
  },
  {
    name: 'Deleveraging', aka: ['debt paydown', 'paying down debt'], skill: 'lbo.value', see: ['cash-sweep', 'multiple-expansion', 'leverage-ratio'],
    def: 'Paying debt down, so that more of what the company is worth belongs to its owners.',
    example: 'The company stays worth $500m while its debt falls from $300m to $180m. The equity grows from $200m to $320m.',
    watch: 'It is one of three sources of return in a buyout, next to EBITDA growth and a higher multiple.',
  },
  {
    name: 'Exit', aka: ['exit strategy'], skill: 'lbo.exit', see: ['ipo', 'strategic-buyer', 'dividend-recap', 'holding-period'],
    def: 'How a fund gets its money back: selling the company to another company, to another fund, or to the public.',
    example: 'EBITDA of $75m at 8x is $600m. With $200m of net debt left, the owners get $400m.',
    watch: 'After an IPO a fund sells its shares over years, so it is a slower way out than a sale.',
  },
  {
    name: 'Dividend recap', aka: ['dividend recapitalization', 'recap'], skill: 'lbo.exit', see: ['exit', 'leverage-ratio', 'dividends'],
    def: 'When a company borrows more and pays the money to its owners as a dividend, without being sold.',
    example: 'A company with $80m of EBITDA goes from 3x to 5x of debt. The extra $160m goes to the fund.',
    watch: 'Getting money back early usually raises IRR, and the company is left with more debt to carry through a bad year.',
  },
  {
    name: 'Paper LBO', skill: 'lbo.paper', see: ['leveraged-buyout', 'moic', 'irr', 'sources-and-uses'],
    def: 'A buyout worked out with a pencil in a few minutes and round numbers. Interviewers use it to see how you think.',
    example: 'Buy $50m of EBITDA at 10x with half debt, so $250m of equity. Sell $70m at 10x with $150m of debt left. The equity gets $550m, or 2.2x.',
    watch: 'Say your assumptions first, keep the numbers round, and talk while you write.',
  },
  // ---------------------------------------------------------------- the fund
  {
    name: 'Hurdle rate', aka: ['preferred return'], skill: 'lbo.returns', see: ['carried-interest', 'irr', 'limited-partner'],
    def: 'The lowest return a project or a fund has to earn before it counts as a success.',
    example: 'A fund holds $100m for a year with an 8% hurdle. The first $8m of profit goes to its investors.',
    watch: 'In a fund it is what investors get before the managers share in the profit, and 8% a year is common.',
  },
  {
    name: 'Carried interest', aka: ['carry'], skill: 'lbo.basics', see: ['general-partner', 'hurdle-rate', 'limited-partner'],
    def: 'The share of a fund’s profit that goes to the people who run it, often 20%, once investors have their money back.',
    example: 'A fund turns $500m into $900m. Of the $400m of profit, its managers get 20%, or $80m.',
    watch: 'It is why fund managers care more about how much they make than about how many deals they do.',
  },
  {
    name: 'General partner', aka: ['GP'], skill: 'lbo.basics', see: ['limited-partner', 'carried-interest', 'private-equity'],
    def: 'The firm that runs a private equity fund. It chooses the companies, manages them and sells them.',
    example: 'On a $500m fund it might get a 2% yearly fee, which is $10m, plus a share of the profit.',
    watch: 'Know the two ways it earns: a yearly fee on the fund’s size, and carried interest when deals go well.',
  },
  {
    name: 'Limited partner', aka: ['LP', 'fund investor'], skill: 'lbo.basics', see: ['general-partner', 'carried-interest', 'dry-powder'],
    def: 'An investor in a fund, such as a pension plan or a university. It puts up most of the money and does not choose the deals.',
    example: 'A pension plan promises $50m to a fund. The fund asks for it bit by bit, as it finds companies to buy.',
    watch: 'The name means that the most it can lose is the money it put in.',
  },
  {
    name: 'Dry powder', aka: ['uncalled capital'], skill: 'lbo.basics', see: ['limited-partner', 'private-equity', 'auction'],
    def: 'Money that investors have promised to a fund and that the fund has not spent yet.',
    example: 'A $1bn fund has spent $650m on companies. It has $350m left.',
    watch: 'When funds hold a lot of it, more of them bid for each company, and prices go up.',
  },
  // ---------------------------------------------------------------- buying more
  {
    name: 'Platform company', aka: ['platform'], skill: 'lbo.value', see: ['add-on-acquisition', 'multiple-expansion', 'private-equity'],
    def: 'The first company a fund buys in an industry, big enough to add smaller ones to.',
    example: 'A fund pays 9x for an air conditioning company with $20m of EBITDA, or $180m. Then it buys five small rivals.',
    watch: 'It needs managers and systems that can take in other companies, so a cheap one with a weak team is a poor start.',
  },
  {
    name: 'Add-on acquisition', aka: ['add-on', 'tuck-in', 'tuck-in acquisition'], skill: 'lbo.value', see: ['platform-company', 'bolt-on-acquisition', 'multiple-expansion'],
    def: 'A smaller company bought by one that a fund already owns, usually at a lower multiple.',
    example: 'Buy $4m of EBITDA at 5x for $20m. Inside a company valued at 9x, it counts for $36m.',
    watch: 'Part of that gain is only the higher multiple, so ask whether the companies really work better together.',
  },
];
