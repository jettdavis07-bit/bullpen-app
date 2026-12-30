/** The job: who does what in a bank, the documents, the models, and the words people use about them. */
import type { Entry } from './types';

export const job: Entry[] = [
  // ---------------------------------------------------------------- people
  {
    name: 'Analyst', aka: ['investment banking analyst', 'first-year analyst'], skill: 'desk.role', see: ['associate', 'summer-analyst', 'staffer', 'model'],
    def: 'The first full-time job in a bank, usually for two or three years after college. Analysts build the models and the slides.',
    example: 'One day can hold a model update in the morning, a list of buyers in the afternoon and changes to a pitch book at night.',
    watch: 'Be ready to say what you would do all day, because it shows that you know what you are asking for.',
  },
  {
    name: 'Associate', skill: 'desk.role', see: ['analyst', 'vice-president', 'deal-team', 'turn-of-comments'],
    def: 'The level above analyst, reached by promotion or after business school. Associates check the analysts’ work and plan who does what.',
    example: 'The analyst builds the model, the associate checks every number in it, and then the vice president sees it.',
    watch: 'It is the person you will work with most, so ask in a coffee chat what they look for in an analyst.',
  },
  {
    name: 'Vice president', aka: ['VP'], skill: 'desk.role', see: ['associate', 'managing-director', 'deal-team'],
    def: 'The person who runs a deal from day to day. They talk to the client, set the deadlines and answer for the work.',
    example: 'The client calls at 5 p.m. with a change. The VP decides which pages it touches and tells the associate.',
    watch: 'In a bank it is a middle rank, held by many people, far from the second in command of the whole firm.',
  },
  {
    name: 'Managing director', aka: ['MD'], skill: 'desk.role', see: ['vice-president', 'coverage-group', 'pitch-book'],
    def: 'The most senior banker on a team. Their job is to know clients well and bring in deals.',
    example: 'One may visit a family business twice a year for five years before the owner decides to sell.',
    watch: 'They may read only the first page and the main numbers, so those have to be right.',
  },
  {
    name: 'Staffer', skill: 'desk.role', see: ['analyst', 'deal-team', 'live-deal'],
    def: 'The person who decides which analyst works on which deal. They keep track of who is busy and who is free.',
    example: 'Three people ask for the same analyst this week. The staffer gives two of them someone else.',
    watch: 'When you have too much or too little to do, this is the person to tell.',
  },
  {
    name: 'Deal team', skill: 'desk.role', see: ['analyst', 'associate', 'vice-president', 'managing-director'],
    def: 'The few people at a bank who work on one deal, from the most senior banker to the analyst.',
    example: 'It might be one managing director, one vice president, one associate and one analyst, who knows the numbers best.',
    watch: 'Ask how big the teams are, because on a small one an analyst gets to do more.',
  },
  {
    name: 'Summer analyst', aka: ['SA', 'summer internship'], skill: 'desk.role', see: ['analyst', 'superday', 'staffer'],
    def: 'A student who works at a bank for about 10 weeks, usually in the summer before the last year of college.',
    example: 'You start in June, help on real deals, and often hear by the end of the summer whether you have a full-time offer.',
    watch: 'Banks hire many of their full-time analysts from this group, so treat every week of it as part of the interview.',
  },
  // ---------------------------------------------------------------- kinds of banks and teams
  {
    name: 'Coverage group', aka: ['industry group'], skill: 'desk.role', see: ['product-group', 'managing-director', 'pitch-book'],
    def: 'A team that looks after the companies of one industry, such as energy or health care.',
    example: 'The energy group knows the pipeline companies in Texas. When one wants to buy a rival, it works on the deal with the M&A group.',
    watch: 'Be ready to say which industry you would choose and what makes its profits go up and down.',
  },
  {
    name: 'Product group', skill: 'desk.role', see: ['coverage-group', 'boutique-bank'],
    def: 'A team that knows one kind of deal, such as mergers, loans or share sales, for companies in any industry.',
    example: 'The M&A group may sell a hospital chain this month and a trucking company the next.',
    watch: 'Many small banks have no such split, so their analysts see both sides.',
  },
  {
    name: 'Boutique bank', aka: ['boutique', 'boutique investment bank'], skill: 'desk.role', see: ['middle-market', 'bulge-bracket'],
    def: 'A smaller investment bank that mostly gives advice on deals and usually does not lend.',
    example: 'It might be 40 people in Houston who sell energy companies worth $20m to $300m.',
    watch: 'Some, called elite boutiques, advise on the largest deals in the world, so a small bank does not always mean small deals.',
  },
  {
    name: 'Middle market', aka: ['mid-market'], skill: 'desk.role', see: ['boutique-bank', 'bulge-bracket', 'private-equity'],
    def: 'Companies that are too big to be small businesses and too small for most giant banks to chase.',
    example: 'A family-owned valve maker has $80m of sales and $12m of EBITDA. At 8x it sells for $96m.',
    watch: 'Every bank draws its own lines around it, so give the size you mean when you use the word.',
  },
  {
    name: 'Bulge bracket', skill: 'desk.role', see: ['boutique-bank', 'middle-market', 'league-table'],
    def: 'The largest global investment banks, which work on every kind of deal and also lend and trade.',
    example: 'A $10bn merger that needs $6bn of new debt calls for a bank that can both advise and lend.',
    watch: 'At a smaller firm you will be asked why you did not choose one of these, so have a real reason.',
  },
  // ---------------------------------------------------------------- winning the work
  {
    name: 'Pitch book', aka: ['pitchbook', 'pitch', 'pitch deck'], skill: 'desk.docs', see: ['football-field', 'bake-off', 'tombstone', 'cim'],
    def: 'Slides a bank shows a company to win its business: who the bank is, what the company might be worth and what it could do.',
    example: 'A short one has 20 pages: the market, possible buyers, a chart of values and the deals the bank has done.',
    watch: 'Most of them lead to no deal, so analysts make many, and each still has to be right.',
  },
  {
    name: 'Bake-off', aka: ['beauty contest'], skill: 'ma.process', see: ['pitch-book', 'engagement-letter', 'league-table'],
    def: 'When several banks pitch for the same job, one after another, and the company picks one.',
    example: 'Four banks get an hour each to say what the company is worth, who would buy it and what they charge.',
    watch: 'The bank that names the highest value does not always win, because owners doubt a number that sounds too good.',
  },
  {
    name: 'Live deal', aka: ['live transaction'], skill: 'desk.role', see: ['deal-team', 'pitch-book', 'engagement-letter'],
    def: 'A deal that is really under way, for a client who has hired the bank.',
    example: 'A sale with bids due on Friday is live. A pitch to a company that may sell one day is not.',
    watch: 'It comes before pitches when time is short, and you may not talk about it outside the team.',
  },
  {
    name: 'League table', aka: ['league tables'], skill: 'desk.docs', see: ['bulge-bracket', 'tombstone', 'pitch-book'],
    def: 'A ranking of banks by the deals they have done, either by value or by number.',
    example: 'A bank with 90 small deals in a year can be first by number and 25th by value.',
    watch: 'Banks show the version in which they do best, so read the small print under it.',
  },
  {
    name: 'Tombstone', skill: 'desk.docs', see: ['deal-toy', 'pitch-book', 'league-table'],
    def: 'A small box that announces a finished deal: the names, the amount and the bank. Banks line them up in pitch books.',
    example: '“Alder Foods has been sold to a strategic buyer for $85m. Brandt & Cruz advised the seller.”',
    watch: 'Read a firm’s before you interview there, and ask about one of the deals.',
  },
  {
    name: 'Deal toy', aka: ['lucite'], skill: 'desk.role', see: ['tombstone', 'live-deal'],
    def: 'A small object, often clear plastic, given to the people who worked on a deal once it closes.',
    example: 'For the sale of a truck maker, it might be a plastic truck with the date and the names on it.',
    watch: 'If an interviewer has one on the desk, asking about that deal is a good way to start.',
  },
  // ---------------------------------------------------------------- the work
  {
    name: 'Turn of comments', aka: ['turning comments', 'turn'], skill: 'desk.role', see: ['pitch-book', 'associate', 'checks'],
    def: 'One round of changes. A senior person marks up the pages, and the analyst makes the changes and sends them back.',
    example: 'The VP sends 40 marks at 7 p.m. The analyst fixes them, ticks off each one and sends a new version by 10.',
    watch: 'Make every change, and say which ones you could not make or think are wrong.',
  },
  {
    name: 'Comps set', aka: ['comp set'], skill: 'val.comps', see: ['peer-group', 'comparable-companies', 'multiple'],
    def: 'The companies chosen for a comparison, with their values, profits and multiples laid out in one table.',
    example: 'Eight pipeline companies are in the table with their enterprise value and EBITDA. The middle multiple is 9x.',
    watch: 'Every number in it needs a source that someone else can find, because someone will check.',
  },
  {
    name: 'Model', aka: ['financial model'], skill: 'desk.format', see: ['checks', 'hard-code', 'circular-reference', 'sensitivity-table'],
    def: 'A spreadsheet that turns what you assume about a business into forecasts and values, so that you can change one thing and see the rest move.',
    example: 'Change sales growth from 5% to 6%, and profit, cash, debt and value all move.',
    watch: 'Its answer is only as good as what you assumed, so know the three inputs that matter most.',
  },
  {
    name: 'Circular reference', aka: ['circularity', 'circular loop'], skill: 'desk.format', see: ['model', 'cash-sweep', 'checks'],
    def: 'A formula that depends on its own answer, so the spreadsheet goes around in a loop.',
    example: 'Interest depends on how much debt there is, debt depends on cash, and cash depends on interest.',
    watch: 'Know a way out: work out interest on the debt at the start of the year, or build a switch that turns the loop off.',
  },
  {
    name: 'Hard-code', aka: ['hardcode', 'hard-coded number'], skill: 'desk.format', see: ['model', 'checks'],
    def: 'A number typed in where a formula should be. It stays the same when the rest of the model changes.',
    example: '`=B5*1.05` hides a growth rate of 5% inside a formula. Put the 5% in a cell of its own, such as B2, and write `=B5*(1+B2)`.',
    watch: 'Type inputs in cells of their own, in blue, so that everyone can find them and change them.',
  },
  {
    name: 'Checks', aka: ['model checks', 'balance check'], skill: 'desk.format', see: ['model', 'hard-code', 'balance-sheet'],
    def: 'Lines in a model that prove it holds together, such as assets less liabilities and equity, which should be zero.',
    example: 'Assets are $500m, and liabilities and equity come to $498m. The line shows 2, so something is missing.',
    watch: 'Put them where everyone sees them, and find the mistake instead of typing over the line.',
  },
  // ---------------------------------------------------------------- getting in
  {
    name: 'Superday', aka: ['final round', 'super day'], skill: 'fit.story', see: ['coffee-chat', 'summer-analyst'],
    def: 'The last round of interviews: several in a row on one day, with people from analyst to managing director.',
    example: 'It might be five interviews of 30 minutes each, some about finance and some about you.',
    watch: 'The interviewers compare notes afterward, so tell everyone the same story about yourself.',
  },
  {
    name: 'Coffee chat', aka: ['informational interview', 'networking call'], skill: 'desk.email', see: ['superday', 'analyst'],
    def: 'A short, informal talk with someone who has the job, by phone or in person, to learn about it and to be remembered.',
    example: 'It takes 20 minutes: your story in one, five or six good questions, and a short note of thanks the same day.',
    watch: 'Never ask what their website already says, because the questions show whether you prepared.',
  },
  // ---------------------------------------------------------------- the regulator
  {
    name: 'SEC', aka: ['Securities and Exchange Commission'], skill: 'val.comps', see: ['10-k', 's-1', 'gaap', '8-k'],
    def: 'Securities and Exchange Commission: the US agency that sets the rules for public companies and markets and makes companies publish their results.',
    example: 'Every 10-K, 10-Q and S-1 is free to read on its website, in a database called EDGAR.',
    watch: 'It checks that investors are told enough, and leaves it to them to judge whether a stock is good.',
  },
];
