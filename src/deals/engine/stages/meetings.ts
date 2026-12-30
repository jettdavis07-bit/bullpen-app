/** Stage six: the buyers’ accountants arrive. What was waved through and what was not mentioned comes out here. */
import { roundTo, sum } from '~/core/num';
import { $, fact, facts, field, solution, step as work, trap, x as times } from '~/drills/kit';
import { overOf, reckons, snagCost, WONDER } from '../market';
import { after, effect, inState, inWords, line, them, wordsFor, type Extra, type State, type Step, type Suit } from '../model';
import type { Block } from '~/core/exercise';
import { maybeLeak } from './bids';
import { named } from './call';

const cut = (s: State): Extra[] => s.base.extras.filter((x) => s.kept.includes(x.id) && x.amount > x.accepted + 1e-9);
/** Found by the accountants in this round, because it was in the data room or because it could not be missed. */
const foundNow = (s: State): boolean => s.spoke === 'asked' || (s.spoke === 'never' && s.spec.snag.shows === 'meetings');

/** The page the accountants send: from the EBITDA in the book to the one they accept. */
function audit(s: State): Block {
  const over = cut(s), { snag } = s.spec, rows: (string | number)[][] = [['EBITDA in the book', s.shown], ...over.map((x): [string, number] => [x.what, -roundTo(x.amount - x.accepted, 1)]), ...(snag.yearly && s.spoke !== 'never' ? [[`${s.spoke === 'early' ? 'As the book says' : 'Found in the data room'}: ${snag.name}`, -snag.yearly]] : snag.yearly && foundNow(s) ? [[`Found: ${snag.name}`, -snag.yearly]] : [])];
  const left = roundTo(sum(rows.map((r) => r[1] as number)), 1);
  return { type: 'table', head: ['$ in millions', 'EBITDA'], decimals: 1, rows: [...rows, ['EBITDA they accept so far', left]], totals: [rows.length], note: over.length ? over.map((x) => `**${x.what}.** ${x.verdict}`).join(' ') : undefined };
}

const HELD_TO: Record<string, [did: string, instead: string]> = { hold: ['held the number and showed the file', 'Hold the number and show the file.'], split: ['met them halfway', 'Meet them halfway.'], give: ['took it off for everybody at once', 'Take it off for everybody at once.'] };
const TOLD: Record<string, [did: string, instead: string]> = { truth: ['said how many were left', 'Say how many are left.'], quiet: ['said that we do not discuss the others', 'Say that we do not discuss the others.'], more: ['named a larger number', 'Name a larger number.'] };

export const meetings: Step[] = [
  {
    id: 'meet.found', stage: 'meetings', title: 'The accountants write back',
    arrive: (s) => {
      s.day += 18 - (s.notes.hurried ?? 0);
      const over = overOf(s), { multiple, worth } = s.base, wonders = (by: number): void => { s.doubt += by; s.notes.wonder = (s.notes.wonder ?? 0) + by; };
      s.notes.over = over; s.notes.foundOn = s.day;
      if (over > 0.05) {
        wonders((over * multiple * WONDER) / worth.ev);
        effect(s, 'money', -roundTo(over * multiple, 1), () => `The buyers’ accountants took out ${named(cut(s))}. At ${times(multiple)}, ${$(over)} of EBITDA is ${$(roundTo(over * multiple, 1))} less than the letters had in mind.`);
      }
      if (foundNow(s)) {
        wonders((snagCost(s) * WONDER * (s.spoke === 'never' ? 1 : s.spec.snag.guarded ? 0 : 0.5)) / worth.ev);
        effect(s, 'money', -snagCost(s), () => `They found ${s.spec.snag.name}.`);
        if (s.spoke === 'never') effect(s, 'trust', -6, () => 'They asked why nobody had mentioned it.');
      }
      maybeLeak(s);
    },
    lines: (s) => wordsFor(s, 'meet.found', () => {
      const over = cut(s), { challenge } = s.spec;
      return [
        line('dana', over.length ? `They sent their first pass. ${named(over).replace(/^./, (c) => c.toUpperCase())}: gone. I would have done the same.` : 'They sent their first pass. Everything we put in the book is still in it.'),
        ...(foundNow(s) ? [line('theo', `They also found ${s.spec.snag.name}. The email had one line and a question mark.`)] : []),
        line('renata', `Now they want ${$(challenge.cut)} more off, for ${challenge.name}. What do we say?`),
      ];
    }),
    papers: (s) => [{ id: 'audit', kind: 'page', title: 'What the buyers’ accountants accept', blocks: [audit(s)] }, { id: 'claim', kind: 'note', title: 'The last argument', blocks: [{ type: 'text', text: `**They say.** ${s.spec.challenge.claim}` }, { type: 'text', text: `**In our file.** ${s.spec.challenge.file}` }] }],
    ask: (s) => ({
      kind: 'choose', prompt: `They want to take ${$(s.spec.challenge.cut)} off EBITDA for ${s.spec.challenge.name}. At ${times(s.base.multiple)} that is ${$(roundTo(s.spec.challenge.cut * s.base.multiple, 1))} of price.`, min: 1, max: 1,
      options: [
        { id: 'hold', label: 'Hold the number and show the file', note: 'It takes a week of calls.' },
        { id: 'split', label: 'Meet them halfway', note: `EBITDA comes down by ${$(s.spec.challenge.cut / 2)}.` },
        { id: 'give', label: 'Take it off for everybody at once', note: 'It is settled this afternoon.' },
      ],
    }),
    choice: () => ({ ids: ['hold', 'split', 'give'], min: 1, max: 1 }),
    tries: () => ['hold', 'split', 'give'].map((id) => ({ scene: 'meet.found', picks: [id] })),
    usual: (s) => ({ scene: 'meet.found', picks: [s.spec.challenge.fair < s.spec.challenge.cut / 2 ? 'hold' : 'give'] }),
    then: (s, m) => {
      const { cut: c, fair } = s.spec.challenge, how = m.picks![0], who = s.spec.client.short;
      if (how === 'hold') {
        s.conceded = fair; effect(s, 'days', 7, () => 'A week of calls about one line.');
        if (fair > 0.01) { s.doubt += 0.015; effect(s, 'trust', -3, () => 'You argued for a number that did not stand.'); after(s, 'meet.found:hold-wrong', () => [line('dana', `They came back with our own file, and it says what they said. ${$(fair)} is gone, and so is a week.`)]); }
        else after(s, 'meet.found:hold', () => [line('dana', 'They read the file and took the line back out. No apology. Accountants do not apologize, they send a new version.')]);
      } else if (how === 'split') {
        // Where they are right, they take the other half as well, quietly, and start to wonder.
        s.conceded = c / 2; s.doubt += (Math.max(0, fair - c / 2) * s.base.multiple * (1 + WONDER)) / s.base.worth.ev; after(s, 'meet.found:split', () => [line('theo', 'They said yes in four minutes. I have been wondering since what that means.')]); }
      else { s.conceded = c; effect(s, 'trust', -2, () => `${who} watched you give it away.`); if (fair > 0.01) s.doubt = Math.max(0, s.doubt - 0.4 * (s.notes.wonder ?? 0)); after(s, 'meet.found:give', () => [line('renata', 'Quick and clean. I hope they were right.')]); }
    },
    did: (_, m) => `You ${HELD_TO[m.picks![0]][0]}.`,
    instead: (_, m) => HELD_TO[m.picks![0]][1],
    because: ({ at, move, other, money }) => {
      const { cut: c, fair, name } = at.spec.challenge, price = (e: number): string => $(roundTo(e * at.base.multiple, 1)), how = move.picks![0];
      if (fair < 0.01) return how === 'hold' ? `They had no case on ${name}, and the file said so. Giving in would have taken ${price(c)} off every offer for nothing.` : money > 0.05 ? `They had no case on ${name}. The file in the drawer proved it, and it stayed in the drawer. That cost the owner about ${$(money)}.` : `They had no case on ${name}, and it was given away all the same. This time it cost nothing, because another buyer set the price.`;
      return how === 'hold' ? money > 0.05 ? `They were ${fair < c ? 'half ' : ''}right about ${name}. Arguing for a week over ${$(fair)} did not save it, and it made them look harder at the rest. That cost about ${$(money)}.` : `They were ${fair < c ? 'half ' : ''}right about ${name}, and holding on did little harm this time.` : money > 0.05 ? `${how === 'give' && fair < c ? `They were half right about ${name}, and you gave them all of it.` : other.picks![0] === 'hold' ? 'The file was better than you gave it credit for.' : 'They were right, and doing it by halves left them wondering.'} It cost about ${$(money)}.` : how === 'split' && fair < c ? `They were half right about ${name}, and they got the half that was true. Agreeing at once kept them from looking for the next thing.` : `They were right about ${name}. Saying so at once kept them from looking for the next thing.`;
    },
  },
  {
    id: 'meet.price', stage: 'meetings', title: 'What a finding costs',
    arrive: (s) => { s.day += 2; },
    lines: (s) => wordsFor(s, 'meet.price', () => [
      line('theo', `Two findings on one page. ${s.spec.repair.what} And ${s.spec.snag.name}. One of the buyers multiplied both by ${times(s.base.multiple)} and sent me the total with a smile.`),
      line('dana', 'Send it back without the smile. One of those happens every year. The other happens once.'),
    ]),
    ask: (s) => {
      const yearly = s.spec.snag.yearly || s.spec.challenge.cut, name = s.spec.snag.yearly ? s.spec.snag.name : s.spec.challenge.name, m = s.base.multiple, one = s.spec.repair.amount, a = roundTo(yearly * m, 1), all = roundTo(a + one, 1);
      return {
        kind: 'task', skills: ['acct.qoe', 'ma.process'], level: 2,
        task: {
          kind: 'number', prompt: `How much should each of the two take off a price that is **${times(m)}** EBITDA?`,
          show: [facts([fact(`Every year: ${name}`, yearly, 'usdm'), fact('Once: the repair', one, 'usdm'), fact('Multiple in the offers', m, 'x')])],
          fields: [
            field('yearly', 'For what comes back every year', a, 'usdm', { traps: [trap(yearly, 'That is one year of it. The buyer pays for many years of earnings at once, so it is multiplied.')] }),
            field('once', 'For what happens once', one, 'usdm', { traps: [trap(roundTo(one * m, 1), 'It is paid once. Multiplying it would charge the owner for a new one every year.')] }),
            field('all', 'Together', all, 'usdm', { traps: [trap(roundTo((yearly + one) * m, 1), 'That multiplies both. Only the cost that comes back every year is multiplied.'), trap(roundTo(yearly + one, 1), 'The yearly cost has to be multiplied first.')] }),
          ],
          hints: ['Ask of each one: will the next owner pay it again next year?', 'What lowers EBITDA every year is multiplied. What is paid once counts once.'],
          solution: solution(`${$(a)} for the yearly cost, ${$(one)} for the repair, ${$(all)} together.`, [work('The yearly cost lowers EBITDA in every year a buyer pays for.', `${$(yearly)} * ${times(m)} = ${$(a)}`), work('The repair is paid once, so it comes off once.', `${$(one)}`), work('Together.', `${$(a)} + ${$(one)} = ${$(all)}`)], 'Multiply what comes back every year. Take off once what happens once.', 'When a buyer finds something, I ask whether it changes yearly earnings or happens once. The first is worth its multiple, and the second is worth its face.'),
        },
      };
    },
    then: (s) => after(s, 'meet.price:after', () => []),
  },
  {
    id: 'meet.asked', stage: 'meetings', title: 'A question in the parking lot',
    when: (s) => inState(s, 'visiting').length > 0,
    arrive: (s) => { s.day += 4; },
    lines: (s) => { const x = asker(s); return wordsFor(s, 'meet.asked', () => [them(x, 'Nice people. Good floor. Between the two of us, how many are still in this?', 'room'), line('theo', 'They all ask. Usually in the parking lot, usually with the car door open.')]); },
    ask: (s) => ({
      kind: 'choose', prompt: `${asker(s).person.name} of ${asker(s).name} wants to know how many buyers are left. There ${inState(s, 'visiting').length === 1 ? 'is one' : `are ${inWords(inState(s, 'visiting').length)}`}. What do you say?`, min: 1, max: 1,
      options: [{ id: 'truth', label: 'Say how many are left', note: 'It will be with every buyer by tonight.' }, { id: 'quiet', label: 'Say that we do not discuss the others', note: 'Every banker says this, whatever the answer is.' }, { id: 'more', label: `Say there are ${inWords(inState(s, 'visiting').length + 2)}`, note: 'There is no way to check it. People do compare notes.' }],
    }),
    choice: () => ({ ids: ['truth', 'quiet', 'more'], min: 1, max: 1 }),
    tries: () => ['truth', 'quiet', 'more'].map((id) => ({ scene: 'meet.asked', picks: [id] })),
    usual: (s) => ({ scene: 'meet.asked', picks: [inState(s, 'visiting').length > 3 ? 'truth' : 'quiet'] }),
    then: (s, m) => {
      const here = inState(s, 'visiting').length - 1, how = m.picks![0], x = asker(s);
      if (how === 'truth') { s.guess = here; after(s, 'meet.asked:truth', () => [them(x, here > 2 ? `${inWords(here + 1, true)}. Right. Thank you for being straight with me.` : here > 0 ? `${inWords(here + 1, true)}. Good to know. Really, thank you.` : 'So it is me. Good to know. Really, thank you.')]); }
      if (how === 'quiet') { s.guess = null; after(s, 'meet.asked:quiet', () => [them(x, 'That is what I would say too.')]); }
      if (how === 'more') {
        // Buyers use the same lawyers and lenders. The story lasts a week and a half, and then the one who was told it holds back.
        s.guess = null; s.doubt += 0.02; effect(s, 'trust', -6, () => `There were never ${inWords(here + 3)}, and ${s.spec.client.short} heard that from the buyer.`);
        after(s, 'meet.asked:more', () => [them(x, `You said ${inWords(here + 3)}. Funny thing, ${here ? 'we use the same lender as one of the others' : 'we know everybody in this trade'}, and between us we counted ${inWords(here + 1)}.`, 'phone'), line('dana', 'So now they are thinking about the other things we told them.')]);
      }
    },
    did: (_, m) => `You ${TOLD[m.picks![0]][0]}.`,
    instead: (_, m) => TOLD[m.picks![0]][1],
    because: ({ at, move, money }) => {
      const n = inState(at, 'visiting').length, how = move.picks![0], usual = reckons(n);
      if (how === 'more') return `There were never ${inWords(n + 2)}, and people in this business can count. ${money > 0.05 ? `Wondering what else had been rounded up took about ${$(money)} off the price.` : 'It did no harm to the money this time. It did to the trust.'}`;
      if (how === 'truth') return n - 1 > usual ? `${inWords(n, true)} buyers were left, more than each of them had guessed. Hearing it made all of them reach further. Silence would have brought ${$(-money)} less.` : n - 1 < usual ? `They had been guessing that there were more. Hearing the real number let them relax, and that cost about ${$(money)}.` : 'The real number was what they had guessed, so saying it changed nothing.';
      return money > 0.05 ? `There were ${inWords(n)}, more than each of them had guessed. The truth was the better sales pitch here, by about ${$(money)}.` : money < -0.05 ? `They guessed that ${usual === 1 ? 'one other was' : 'two others were'} in it and bid that way. The real number would have cost the owner ${$(-money)}.` : 'They guessed about right, so it did not matter.';
    },
  },
];
export const asker = (s: State): Suit => [...inState(s, 'visiting')].sort((a, b) => b.first!.worth - a.first!.worth)[0];
