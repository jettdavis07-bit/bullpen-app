/** Selling a company from the first call to the money: the order, what a rival is worth, and the higher offer that is lower. */
import { $, ask, dial, field, keep, lastPrice, options, out, pct, play, scene, solution, step, text, trap, type Lesson } from './_kit';

/** The most each of four buyers would pay, best first, and the least the owner would take. */
const BIDS = [92, 86, 80, 71], LEAST = 65;
/** The rivals drop out from the strongest down. The best buyer stays. */
const race = (gone: number) => { const left = [BIDS[0], ...BIDS.slice(1 + gone)]; return { left, price: lastPrice(left, LEAST) }; };

export const lesson: Lesson = {
  id: 'ma.process',
  title: 'Forty calls, one buyer. What happens in between?',
  blurb: 'An owner wants to sell. Put the sale in order, and see what each step is for.',
  minutes: 6,
  steps: [
    text('The owner of a company that makes seats for school buses is 66 and wants to retire. There is nobody in the family to take over, so your bank is hired to find a buyer.\n\n“How long will it take?” the owner asks. “And what do we do first?”'),
    ask({
      kind: 'choice', seconds: 25,
      prompt: 'What do you do first?',
      options: options('Check the numbers and write the materials.', 'Every buyer will ask for the same things. Have them ready, and find the bad news yourself before a buyer does.', [
        ['Call the largest competitor today.', 'It would ask for numbers that are not ready. And from today on it would know that the company is for sale.'],
        ['Announce the sale, so that every buyer hears of it.', 'Customers and staff would hear of it too, and some could leave before anybody makes an offer.'],
        ['Give the first buyer who asks a month alone with it.', 'With nobody else in the race, that buyer has no reason to pay more.'],
      ]),
      solution: solution('Get ready first. That often takes one to three months, and the whole sale usually takes six to nine.', [step('Go through the numbers, write what buyers will read, and agree with the owner on who should be called.')]),
    }),
    ask({
      kind: 'order', seconds: 60, first: 'First', last: 'Last',
      prompt: 'Now the rest of it. Put the steps in order.',
      items: [
        'Forty buyers get a [[teaser]] of one page, with no name on it.',
        'Those who sign an [[NDA]] get the [[CIM]] that describes the business.',
        'Twelve send a first offer, usually a price range.',
        'Four visit, meet the managers and see the files.',
        'The ones still interested send a [[letter of intent]] with one price.',
        'One gets a few weeks alone to finish its checks.',
        'Both sides sign the contract.',
        'The approvals come in, and the money moves.',
      ],
      hints: ['Each step shows the buyers more than the one before, and asks for more in return.'],
      solution: solution('Teaser, NDA and CIM, first offers, visits, letters of intent, one buyer alone, contract, money.', [
        step('Each step shows the buyers more and asks for more in return: a signature, then a price range, then one price, then a contract. The group gets smaller as the detail grows.', undefined, {
          type: 'table', head: ['What they get', 'What it is for'],
          rows: [['Teaser', 'To see who is interested, without saying who is for sale'], ['NDA', 'A promise to keep it private'], ['CIM', 'Everything needed for a first offer'], ['Data room', 'The files themselves: contracts, tax returns, customers'], ['Letter of intent', 'One price, and a request to talk to nobody else']],
        }),
      ]),
    }),
    play({
      title: 'What is a rival worth?',
      text: 'The four who visited have each worked out the most they would pay: $92m, $86m, $80m and $71m. They bid against each other until one is left. Below $65m the owner would rather keep the company. Move the dial and rivals drop out, the strongest one first. The best buyer stays the whole time.',
      dials: [dial('gone', 'Rivals that drop out', 'int', 0, [0, 3, 1])],
      work: (v) => {
        const { left, price } = race(v.gone);
        return {
          out: [out('Buyers still bidding', left.length, { unit: 'int' }), out('The best buyer would pay', BIDS[0], { linked: true, decimals: 0 }), out('What it has to pay', price, { strong: true, decimals: 0 })],
          say: left.length === 1 ? 'Nobody is bidding against it. The only floor left is what the owner would take.' : `The last rival stops at ${$(left[1])}, so the best buyer wins with a little more than that.`,
        };
      },
      goal: {
        text: 'It is the same company and the same best buyer. Bring the price down to $65m.',
        done: (v) => race(v.gone).price === LEAST,
        hint: 'The best buyer never changes its mind about $92m. What makes it offer that much?',
        after: 'The best buyer thought the company was worth $92m all along, and without a rival it can have it for $27m less. So a bank keeps at least two buyers in the race for as long as it can. Time alone with the company is the last thing it gives away.',
      },
    }),
    ask((rng) => {
      const later = rng.step(16, 32, 8), chance = rng.pick([0.25, 0.5, 0.75]), now = rng.step(60, 90, 5), worth = now + later * chance, gap = rng.int(2, 4), safe = Math.min(worth + gap, now + later - 2), more = safe - worth;
      return {
        kind: 'number', seconds: 70,
        prompt: `Two letters of intent come back. The first says ${$(now + later)}: ${$(now)} on the day, and ${$(later)} two years later if the company reaches a goal. You put the chance of that at ${pct(chance)}. The second says ${$(safe)}, all of it on the day. Leave out what waiting costs.`,
        fields: [
          field('worth', 'What the first letter is worth', worth, 'usdm', { decimals: 0, traps: [trap(now + later, 'That counts the later payment as if it were certain.'), trap(now, 'The later payment has a chance of coming, so it is worth something. Count that part of it.')] }),
          field('more', 'How much more the second one is worth', more, 'usdm', { decimals: 0, traps: [trap(safe - now - later, 'Compare it with what the first letter is worth, and leave the number on its first page.'), trap(safe - now, 'That leaves the later payment out completely. It has a chance.')] }),
        ],
        hints: [`Take ${pct(chance)} of the later payment and add it to what is paid on the day.`],
        solution: solution(`The first is worth ${$(worth)}. The second is worth ${$(more)} more, although the number on it is lower.`, [
          step('Count the later payment at its chance.', `${pct(chance)} * ${$(later)} = ${$(later * chance)}`),
          step('Add what is paid on the day.', `${$(now)} + ${$(later * chance)} = ${$(worth)}`),
          step('Compare.', `${$(safe)} - ${$(worth)} = ${$(more)}`),
          step('A payment that depends on results is called an [[earnout]]. Before you tell the owner which letter to sign, also ask whether the buyer has the money, and what is left to check.'),
        ]),
      };
    }),
    scene(
      ['renata', 'We picked one and the contract is signed. Can we go home?'],
      ['dana', 'Until it closes, a lot can still go wrong. A regulator can object, a lender can back out, or a big customer can refuse to move over. Larger deals are filed with the government first. It usually gets 30 days to look, and longer if it has questions.'],
      ['theo', 'So the contract says who carries each of those risks, and what is owed if the deal dies.'],
    ),
    ask({
      kind: 'recall', talk: 45, seconds: 75,
      prompt: 'Your turn, out loud. “Walk me through how a company gets sold, from the day you are hired.”',
      points: [
        { id: 'ready', must: true, text: 'Getting ready comes first: check the numbers, write the materials, agree on a list of buyers.' },
        { id: 'nda', must: true, text: 'Buyers sign a confidentiality agreement before they get the CIM, the full book.' },
        { id: 'rounds', must: true, text: 'Two rounds: price ranges first, then visits and files, then one firm price.' },
        { id: 'alone', text: 'One buyer gets time alone only after the firm offers, and then the contract is signed.' },
        { id: 'time', text: 'Gives a rough length, such as six to nine months.' },
      ],
      solution: solution('Four stages: get ready, first round, second round, sign and close.', [
        step('It usually takes six to nine months. First we get ready: check the numbers, write the materials and agree on a list of buyers. Then we send out a page with no name on it. Buyers who sign a confidentiality agreement get the CIM, which is the full book, and send a price range.'),
        step('We invite the best few to meet the managers and see the files, and they send one firm price. Then we pick one, give it a few weeks to finish its checks, and sign. It closes when the approvals are in.'),
      ]),
      follow: [
        { ask: 'When is the seller in the strongest position?', answer: 'Just before signing the letter of intent, while several buyers still compete. Afterward it has usually promised to talk to only one of them.' },
        { ask: 'Why does the first page leave out the name?', answer: 'Because the news can hurt. Customers look for another supplier and good people look for another job. Most of the forty never need to know who it is.' },
      ],
    }),
    keep('A sale shows the buyers more at each step and asks for more in return. Keep at least two of them in it until the price and the terms are agreed.'),
  ],
};
