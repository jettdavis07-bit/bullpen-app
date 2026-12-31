/** The lines of the bridge that trip people up: other owners, stakes in others, pensions, leases and bills left over from before a sale. */
import type { Question } from '~/core/exercise';

export const questions: Question[] = [
  {
    id: 'ev.other-01', skills: ['ev.other', 'ev.pairs'], level: 2, asks: 3,
    ask: 'Why do you add noncontrolling interest when you work out enterprise value?',
    short: 'So that it matches EBITDA. Say a company owns 80% of a subsidiary. The accounting rules make it count all of the subsidiary’s revenue and EBITDA, even though other people own 20% of it. The company’s own market cap only covers the 80%. So I add the value of the other 20%, and now the value and the EBITDA both cover the whole subsidiary. If I left it out, the company would look cheaper than it is.',
    full: 'Say you own 80% of a laundromat and your cousin owns the rest. When you tell people what the laundromat earns, you tell them all of it.\n\nA company does the same. Suppose it makes $100m of [[EBITDA]] on its own and has 80% of a subsidiary that makes $50m. Everything is worth 8 times EBITDA, and there is no debt.\n\n| | |\n|---|---|\n| Its own business | $800m |\n| Its 80% of the subsidiary | $320m |\n| **Market cap** | **$1,120m** |\n| The other owners’ 20% | $80m |\n| **Enterprise value** | **$1,200m** |\n\nReported EBITDA is $150m, with all of the subsidiary in it. $1,200m over $150m is 8.0x, which is right. Without the $80m you would get 7.5x, and nothing in this group is priced at 7.5x.\n\n> note: The 20% that belongs to other people is the [[noncontrolling interest]]. Older books call it minority interest.',
    points: [
      { id: 'all', text: 'The company counts all of the subsidiary’s EBITDA, even though it does not own all of it.', must: true },
      { id: 'share', text: 'Its market cap covers only its own share of the subsidiary.', must: true },
      { id: 'match', text: 'Adding the rest makes the value and the EBITDA cover the same thing.' },
    ],
    trap: 'Saying it is added because it is a kind of debt. Nobody has to pay it back. It is a share of a subsidiary that other people own.',
    follow: [
      { ask: 'The balance sheet shows it at $30m. Is that the number you use?', answer: 'Most people do, because it’s right there and it’s usually small. It’s an old accounting figure, though. Here the subsidiary makes $50m of EBITDA, and at 8 times, 20% of it is worth $80m. When the gap is big enough to matter, I’d use that.' },
      { ask: 'Is there another way to make the value and the EBITDA match?', answer: 'Take the other owners’ share out of EBITDA instead. In my example that leaves $140m, and $1,120m over $140m is 8 times again. People rarely do it, because the company may not say how much EBITDA the subsidiary makes.' },
    ],
    options: [
      { text: 'EBITDA counts the whole subsidiary, so the value has to as well', correct: true, why: 'The market cap covers only the company’s own share. Adding the rest makes the two match.' },
      { text: 'It is money the company will have to repay to the other owners', why: 'Nobody has to repay it. It is a share of a subsidiary that other people own.' },
      { text: 'It is a stake in another business, which a buyer also gets', why: 'That is the reverse case, a share this company owns in someone else’s business. That one comes off.' },
      { text: 'It sits in shareholders’ equity, so it is part of the market cap', why: 'It is in that part of the balance sheet, but the share price covers only the company’s own shareholders.' },
    ],
  },
  {
    id: 'ev.other-02', skills: ['ev.other', 'ev.bridge'], level: 2, asks: 2,
    ask: 'A company owns 30% of another business. What do you do with that stake when you work out enterprise value?',
    short: 'I take it off. At 30%, the company doesn’t count the other business’s revenue or EBITDA. It only shows its share of the profit on one line, further down. But investors know about the stake, so its value is already in the share price. Say the market cap is $950m with no debt, and the stake is worth $150m. The company’s own business is worth $800m. On $100m of EBITDA, that’s 8 times. If I left the stake in, it would look like 9.5.',
    full: 'It helps to learn this next to its opposite.\n\n| | In EBITDA | In the market cap | So |\n|---|---|---|---|\n| Owns 80% of a subsidiary | All of it | 80% | Add the other 20% |\n| Owns 30% of another company | None of it | 30% | Take off the 30% |\n\nIn both cases you change the value until it covers the same businesses as the [[EBITDA]].\n\nHere the other business is worth $500m, so 30% of it is $150m.\n\n| | |\n|---|---|\n| Market cap | $950m |\n| Less the 30% stake | ($150m) |\n| **Enterprise value** | **$800m** |\n| EBITDA | $100m |\n| EV / EBITDA | 8.0x |\n\nBetween 20% and 50%, a company normally uses the [[equity method]]: one line on the income statement for its share of the other company’s profit, and one line on the balance sheet. Above half, it usually counts everything, and you are back to the first row.',
    points: [
      { id: 'off', text: 'Takes the stake off.', must: true },
      { id: 'why', text: 'Says why: its profit is not in EBITDA, but its value is in the share price.', must: true },
      { id: 'numbers', text: 'Shows how the multiple changes, such as 9.5 times falling to 8 times.' },
      { id: 'opposite', text: 'Contrasts it with a subsidiary that is counted in full, where you add the part owned by others.' },
    ],
    trap: 'Adding it because it is an asset the buyer gets. The share price already includes it, so adding it counts it twice.',
    follow: [
      { ask: 'The balance sheet has the stake at $60m, and you think it would sell for $150m. Which one do you take off?', answer: 'The $150m, because that’s what’s in the share price. The $60m is what the company paid, plus its share of the profit since, less any dividends. If the other business is listed, 30% of its market cap gives a good figure. If not, I’d put a peer multiple on it.' },
      { ask: 'What else that a company owns would you take off?', answer: 'Anything that has a value and adds nothing to EBITDA: land it isn’t using, a building up for sale, shares in other companies. Tax losses it has saved up can count too, though a buyer in the US can only use so much of them each year.' },
    ],
    options: [
      { text: 'Take it off, because its profit is not in EBITDA', correct: true, why: 'The share price includes the stake. Taking it off leaves the business that makes the EBITDA.' },
      { text: 'Add it, because a buyer of the company gets it', why: 'The share price already includes it. Adding it would count it twice.' },
      { text: 'Add it, as you would a noncontrolling interest', why: 'That is for a subsidiary whose EBITDA is counted in full. Here none of it is.' },
      { text: 'Leave it alone, because 30% does not give control', why: 'Control decides how it is reported. The value is in the share price either way.' },
    ],
  },
  {
    id: 'ev.other-03', skills: ['ev.other', 'ev.bridge'], level: 3, asks: 2,
    ask: 'A company’s pension plan is $400m short of what it has promised its workers. How does that change your valuation?',
    short: 'I treat the shortfall like debt. The company has promised that money, so it will have to put $400m into the plan over time. It can deduct what it pays in, so at a 25% tax rate the real cost is $300m. I add that in the bridge, as I would a loan. If enterprise value was $2bn on $250m of EBITDA, that was 8 times, and now it’s 9.2. If I’m going the other way, from the value of the business down to a share price, the $300m comes off.',
    full: 'A pension plan is a pot of investments. The company fills it while people work, and the plan pays them once they retire.\n\nHere the pot holds $1,600m. What has been promised, in today’s money, is $2,000m. The company has to make up the $400m difference.\n\n| | |\n|---|---|\n| Shortfall | $400m |\n| Less tax saved, at 25% | ($100m) |\n| **What to add** | **$300m** |\n\nThree things to know about it:\n\n- Some bankers add the full $400m. Say which one you are using.\n- It does not count anything twice. Under US GAAP, only the pensions earned by this year’s work sit in [[EBITDA]] as a cost. The old shortfall is not in there.\n- It moves with interest rates. When rates rise, promises due in 30 years are worth less today, so the shortfall usually shrinks.\n\nThe number is in the notes to the financial statements, under pensions. Look for an [[unfunded pension|underfunded]] plan at older industrial companies.',
    points: [
      { id: 'debt', text: 'Treats the shortfall like debt: adds it to get to enterprise value, or takes it off to get to equity value.', must: true },
      { id: 'short', text: 'Uses the $400m shortfall, and leaves out the $2,000m total that was promised.' },
      { id: 'tax', text: 'Takes off the tax saving, so about $300m at 25%, and says some people use the full amount.' },
      { id: 'multiple', text: 'Says the multiple goes up once it is counted.' },
    ],
    trap: 'Ignoring it because it is not on the list of loans. A buyer who misses it pays for the company and then pays for the pensions too.',
    follow: [
      { ask: 'What if the plan has more money than it needs?', answer: 'It helps a little, because the company can stop paying in for a while. I wouldn’t count it as cash. Getting the extra money out usually means closing the plan, and the tax on it is heavy.' },
      { ask: 'What if the company only offers a 401(k)?', answer: 'Then there’s nothing to add. The company pays its part into each worker’s account as it goes, and after that it owes nothing. If the investments do badly, the worker bears it.' },
      { ask: 'Now the markets fall, and the shortfall grows by $100m. What happens to equity value and enterprise value?', answer: 'Equity value falls and enterprise value stays the same. The business earns what it earned yesterday, and more of it is now owed to the retirees. After the tax the company saves, the extra $100m costs shareholders about $75m. Once investors see it, the share price should fall by about that much in total.' },
    ],
  },
  {
    id: 'ev.other-04', skills: ['ev.other', 'acct.debt'], level: 3, asks: 2,
    ask: 'You’re comparing two retailers. One reports under US GAAP and the other under IFRS. What do you do about their store leases?',
    short: 'I put them on the same footing first. Under US GAAP, store rent is an operating cost, so EBITDA is after rent and I leave the lease liability out of enterprise value. Under IFRS, nearly every lease is treated like a loan. EBITDA is before rent, and the lease liability counts as debt. One and the same retailer could show 8 times under one and 7.3 under the other. So I’d take the rent off the IFRS company’s EBITDA, leave its lease liability out, and then compare.',
    full: 'Take one retailer and report it both ways. It makes $150m a year before rent and pays $50m of rent. The rent still to come on its leases is worth $300m today. Its shares and ordinary net debt come to $800m.\n\n| | US GAAP | IFRS |\n|---|---|---|\n| [[EBITDA]] | $100m | $150m |\n| Shares and net debt | $800m | $800m |\n| Lease liability | Left out | $300m |\n| Enterprise value | $800m | $1,100m |\n| EV / EBITDA | 8.0x | 7.3x |\n\nEach column is right by its own rules. The errors come from mixing them:\n\n- EBITDA before rent, with the leases left out, gives 5.3x. The stores look free.\n- EBITDA after rent, with the leases added, gives 11.0x. The stores are paid for twice.\n\nTo move the IFRS company onto the US basis, find the depreciation and the interest on its leases in the notes. Together they are close to its rent. Take them off EBITDA.\n\n> rule: If rent is still in EBITDA as a cost, leave the lease liability out. If rent has been taken out, put the lease liability in.',
    points: [
      { id: 'gaap', text: 'US GAAP: store rent is a cost inside EBITDA, so the lease liability stays out of enterprise value.', must: true },
      { id: 'ifrs', text: 'IFRS: rent is not in EBITDA, so the lease liability goes in.', must: true },
      { id: 'same', text: 'Puts both companies on one basis before comparing.', must: true },
      { id: 'numbers', text: 'Shows how far apart the same business can look, such as 8 against 7.3 times.' },
    ],
    trap: 'Adding the lease liability of the US company because it is on the balance sheet. Its EBITDA has already paid the rent.',
    follow: [
      { ask: 'US companies put these leases on the balance sheet too, do they not?', answer: 'Yes, listed ones since 2019. The income statement didn’t change, though. An operating lease is still one rent cost inside EBITDA, and that’s why its liability stays out of enterprise value.' },
      { ask: 'And if the US company has a finance lease?', answer: 'That’s debt under both sets of rules. A finance lease is close to buying the thing with a loan. Its cost shows up as depreciation and interest, below EBITDA, so its liability goes into enterprise value.' },
    ],
    options: [
      { text: 'Take the rent off the IFRS EBITDA and leave its lease liability out', correct: true, why: 'Now both EBITDAs are after rent, and neither value has the leases in it.' },
      { text: 'Nothing, because the rent is the same under either set of rules', why: 'The rent is the same. Reported EBITDA is not, because IFRS moves the rent below it.' },
      { text: 'Add the lease liability to both, and compare the multiples', why: 'The US company’s EBITDA has already paid the rent, so its stores would be counted twice.' },
      { text: 'Use EBITDA as reported, and leave the leases out of both', why: 'Then the IFRS company looks too cheap: no rent in its EBITDA and no leases in its value.' },
    ],
  },
  {
    id: 'ev.other-05', skills: ['ev.other', 'ma.process'], level: 3, asks: 2,
    ask: 'You’re selling a company for its owner. The buyer says the unpaid bonuses and a lawsuit settlement are “debt-like”. What do they mean, and do you agree?',
    short: 'They want them taken off the price. The buyer offered $60m for a business with no debt. If there’s still $2m of last year’s bonuses and a $3m settlement to pay, the buyer will be the one paying, so it wants to give our client $55m. On the settlement I’d probably agree. It’s a fixed bill from before the sale. On the bonuses, I’d first check whether they are already counted in working capital. If they are, taking them off the price too would charge our client twice.',
    full: 'If you bought a used car and found $300 of unpaid parking tickets, you would want $300 off. A debt-like item is the same idea: a bill from before the sale that the buyer will have to pay after it.\n\nBuyers bring a long list, and both sides argue about each line.\n\n| Item | What usually decides it |\n|---|---|\n| Lawsuit settlement | It is fixed and owed, so it often comes off |\n| Overdue taxes | The same |\n| Bonuses for last year | Is it already in [[working capital]]? |\n| Money customers paid in advance | What will it cost to do the work? |\n\nTwo questions settle most of them. Is it a bill from before the sale? Has the buyer already been given credit for it somewhere else, in the working capital target or in a lower [[EBITDA]]?\n\n> say: On a $60m sale, $5m of these is 8% of the price. It is worth going through the list with the client before a buyer does.',
    points: [
      { id: 'mean', text: 'Says what it means: a bill from before the sale that the buyer has to pay, so it comes off the price.', must: true },
      { id: 'amount', text: 'Puts a number on it: $60m less $5m leaves $55m.' },
      { id: 'settle', text: 'Accepts the settlement, or says a fixed bill from the past is hard to argue against.' },
      { id: 'twice', text: 'Checks that the bonuses are not already counted in working capital.', must: true },
    ],
    trap: 'Agreeing to the whole list because each item is small. Together they come straight out of what the owner receives.',
    follow: [
      { ask: 'What’s your best argument on the bonuses?', answer: 'That they’re an ordinary cost of the business, owed every year. If they sit in working capital, and the target both sides agreed was set with them in it, the buyer has already allowed for them.' },
      { ask: 'What about money customers have paid in advance?', answer: 'That’s the one people argue about most. The buyer says it has to do the work and the cash is gone. Our side says doing the work costs much less than the customers paid. A common middle ground is to take off only what it will cost to deliver.' },
    ],
  },
];
