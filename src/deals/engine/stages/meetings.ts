/** Stage six: the buyers’ accountants arrive. What was waved through and what was not mentioned comes out here. */
import { roundTo, sum } from '~/core/num';
import { $, fact, facts, field, solution, step as work, trap, x as times } from '~/drills/kit';
import { overOf, reckons, snagCost, snagKnown, WONDER } from '../market';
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

type Annual = { name: string; amount: number; ours: boolean };
interface Findings { yearly: Annual | null; extra?: Annual; once: { name: string; amount: number }[]; rows: number }
/** What a buyer still asks to take off in stage six, leaving out a snag that was already disclosed in the book. */
function due(s: State): { yearly: Annual[]; once: Findings['once']; already: { name: string; amount: number; yearly: boolean } | null } {
  const f = findings(s), early = s.spoke === 'early', { snag } = s.spec;
  return {
    yearly: [f.yearly, f.extra].filter((x): x is Annual => !!x && !(early && x.ours)),
    once: early && snag.once ? f.once.slice(0, 1) : f.once,
    already: early && (snag.yearly || snag.once) ? { name: snag.name, amount: snag.yearly || snag.once, yearly: snag.yearly > 0 } : null,
  };
}
/** A concession can reduce annual earnings even when the buyer also knows about the rent. */
export function findings(s: State): Findings {
  const { snag, challenge, repair } = s.spec, known = snagKnown(s);
  const concession = s.conceded > 0.01 ? { name: challenge.name, amount: s.conceded, ours: false } : null;
  const yearly = known && snag.yearly ? { name: snag.name, amount: snag.yearly, ours: true } : concession;
  const once = [{ name: 'the repair', amount: repair.amount }, ...(known && snag.once ? [{ name: snag.name, amount: snag.once }] : [])];
  if (yearly?.ours && concession) return { yearly, extra: concession, once, rows: once.length + 2 };
  return { yearly, once, rows: once.length + (yearly ? 1 : 0) };
}
/** Only one buyer came to meet the managers. */
const alone = (s: State): boolean => inState(s, 'visiting').length === 1;
const half = (cut: number): number => roundTo(cut / 2, 1);

const HELD_TO: Record<string, [did: string, instead: string]> = { hold: ['held the number and showed the file', 'Hold the number and show the file.'], split: ['met them halfway', 'Meet them halfway.'], give: ['agreed at once and took it off', 'Agree at once and take it off.'] };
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
        effect(s, 'money', -roundTo(over * multiple, 1), () => `The accountants took ${$(over)} out, for ${named(cut(s))}. At ${times(multiple)} that is ${$(roundTo(over * multiple, 1))} less than ${alone(s) ? 'the letter' : 'the letters'} had in mind.`);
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
        line('dana', over.length ? `They sent their diligence first pass, against our own quality of earnings report. They took ${$(overOf(s))} out, for ${named(over)}. I would have done the same.` : 'They sent their diligence first pass, against our own quality of earnings report. Everything we put in the book is still in it.'),
        ...(foundNow(s) ? [line('theo', `They also found ${s.spec.snag.name}. The email had one line and a question mark.`)] : []),
        line('renata', `Now they want ${$(challenge.cut)} more off, for ${challenge.name}. What do we say?`),
      ];
    }),
    papers: (s) => [{ id: 'audit', kind: 'page', title: 'What the accountants accept', blocks: [audit(s)] }, { id: 'claim', kind: 'note', title: 'The last argument', blocks: [{ type: 'text', text: `**They say.** ${s.spec.challenge.claim}` }, { type: 'text', text: `**In our file.** ${s.spec.challenge.file}` }] }],
    ask: (s) => ({
      kind: 'choose', prompt: `They want to take ${$(s.spec.challenge.cut)} off EBITDA for ${s.spec.challenge.name}. At ${times(s.base.multiple)} that is ${$(roundTo(s.spec.challenge.cut * s.base.multiple, 1))} of price.`, min: 1, max: 1,
      options: [
        { id: 'hold', label: 'Hold the number and show the file', note: 'It takes a week of calls.' },
        { id: 'split', label: 'Meet them halfway', note: `EBITDA comes down by ${$(half(s.spec.challenge.cut))}.` },
        { id: 'give', label: 'Agree, and take it off', note: 'It is settled this afternoon.' },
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
        s.conceded = half(c); s.doubt += (Math.max(0, fair - half(c)) * s.base.multiple * (1 + WONDER)) / s.base.worth.ev; after(s, 'meet.found:split', () => [line('theo', 'They said yes in four minutes. I have been wondering since what that means.')]); }
      else { s.conceded = c; effect(s, 'trust', -2, () => `${who} watched you give it away.`); if (fair > 0.01) s.doubt = Math.max(0, s.doubt - 0.4 * (s.notes.wonder ?? 0)); after(s, 'meet.found:give', () => [line('renata', 'Quick and clean. I hope they were right.')]); }
    },
    did: (_, m) => `You ${HELD_TO[m.picks![0]][0]}.`,
    instead: (_, m) => HELD_TO[m.picks![0]][1],
    because: ({ at, move, other, mine, money }) => {
      const { cut: c, fair, name } = at.spec.challenge, price = (e: number): string => $(roundTo(e * at.base.multiple, 1)), how = move.picks![0];
      if (fair < 0.01) return how === 'hold' ? `They had no case on ${name}, and the file said so. Giving in would have taken ${price(c)} off every offer for nothing.` : money > 0.05 ? `They had no case on ${name}. The file in the drawer proved it, and it stayed in the drawer. That cost the owner about ${$(money)}.` : `They had no case on ${name}, and it was given away all the same. This time it cost nothing, because another buyer set the price.`;
      return how === 'hold' ? money > 0.05 ? `They were ${fair < c ? 'half ' : ''}right about ${name}. Arguing for a week over ${$(fair)} did not save it, and it made them look harder at the rest. That cost about ${$(money)}.` : `They were ${fair < c ? 'half ' : ''}right about ${name}, and holding on did little harm this time.` : money > 0.05 ? `${how === 'give' && fair < c ? `They were half right about ${name}, and you gave them all of it.` : other.picks![0] === 'hold' ? (fair < c ? 'The file was better than you gave it credit for.' : 'They were right, and this time arguing about it would have ended better, because of what came after it.') : 'They were right, and doing it by halves left them wondering.'} It cost about ${$(money)}.` : how === 'split' && fair < c ? `They were half right about ${name}, and they got the half that was true. Agreeing at once kept them from looking for the next thing.` : how === 'give' && fair < c ? `They were half right about ${name}, and you gave them all of it. This time that cost nothing.` : `They were right about ${name}. Saying so at once kept them from looking for the next thing.`;
    },
    lost: ({ at, move }, other) => {
      const { cut: c, fair, name } = at.spec.challenge, how = move.picks![0];
      if (fair < 0.01) return `They had no case on ${name}${how === 'hold' ? ', and the file said so' : '. The file in the drawer proved it, and it stayed in the drawer'}. ${other}`;
      if (fair < c) return `They were half right about ${name}${how === 'hold' ? ', so the file could win only half of the argument' : how === 'split' ? ', and they got the half that was true' : ', and you gave them all of it'}. ${other}`;
      return `They were right about ${name}${how === 'hold' ? ', and a week of arguing could not change that' : how === 'split' ? ', and half an answer left them wondering' : '. Saying so at once kept them from looking for the next thing'}. ${other}`;
    },
  },
  {
    id: 'meet.price', stage: 'meetings', title: 'What a finding costs',
    arrive: (s) => { s.day += 2; },
    lines: (s) => wordsFor(s, 'meet.price', () => {
      const { yearly, extra, once, rows } = findings(s), hidden = once[1]?.name ?? (yearly?.ours ? yearly.name : ''), concession = yearly?.ours ? extra : yearly;
      const gave = concession ? `the ${$(concession.amount)} a year that we gave them for ${concession.name}` : '';
      const rest = [...(hidden ? [`${hidden}${s.spoke === 'early' ? ', from our own book' : ''}`] : []), ...(gave ? [gave] : [])];
      return [
        line('theo', `${inWords(rows, true)} ${rows === 1 ? 'finding' : 'findings'} on one page. ${s.spec.repair.what}${rest.map((x, i) => ` ${i === rest.length - 1 ? `And ${x}` : x.replace(/^./, (c) => c.toUpperCase())}.`).join('')}`),
        line('theo', `${alone(s) ? 'The buyer' : 'One of the buyers'} multiplied ${rows === 1 ? 'it' : rows === 2 ? 'both' : 'all three'} by ${times(s.base.multiple)} and sent me the total with a smile.`),
        line('dana', rows === 1 ? 'Send it back without the smile. And tell them how much of it was the smile.' : `Send it back without the smile. Ask of each line whether the next owner has it again next year.${hidden && s.spoke === 'early' ? ` And our book had ${hidden} in it, so ${alone(s) ? 'the letter has' : 'the letters have'} counted that already. Nobody gets to take it off twice.` : ''}`),
      ];
    }),
    ask: (s) => {
      const { yearly, once, already } = due(s), rows = once.length + yearly.length, m = s.base.multiple, one = roundTo(sum(once.map((x) => x.amount)), 1), theirs = roundTo(one * m, 1), sums = once.length > 1 ? `${once.map((x) => $(x.amount)).join(' + ')} = ${$(one)}` : $(one), both = once.length > 1 ? 'Both of them are' : 'It is';
      const lead = already ? `Already in the book: ${already.name}, so ${alone(s) ? 'the letter' : 'the letters'} counted it already. ` : '';
      const show = [facts([...yearly.map((x) => fact(`Off EBITDA every year: ${x.name}`, x.amount, 'usdm')), ...once.map((x) => fact(`Paid once: ${x.name}`, x.amount, 'usdm')), ...(already ? [fact(`Already in the ${alone(s) ? 'letter' : 'letters'}${already.yearly ? ' (yearly)' : ''}: ${already.name}`, already.amount, 'usdm')] : []), fact('Multiple in the offers', m, 'x')])];
      const rule = 'Multiply what lowers earnings every year. Take off once what is paid once.', say = 'When a buyer finds something, I ask whether it changes yearly earnings or is paid once. The first is worth its multiple, and the second is worth its face.', paid = trap(theirs, `${once.length > 1 ? 'They are' : 'It is'} paid once. Multiplying would charge the owner for a new one every year.`);
      if (!yearly.length) {
        // The buyer multiplied everything on its page, and what the letters had counted already is on that page too.
        const bag = roundTo((one + (already?.amount ?? 0)) * m, 1), over = roundTo(bag - one, 1), listed = already ? `(${$(one)} + ${$(already.amount)})` : $(one);
        return { kind: 'task', skills: ['acct.qoe', 'ma.process'], level: 2, task: {
          kind: 'number', prompt: `${lead}How much should ${rows === 1 ? (already ? 'this new finding' : 'this') : (already ? 'these two new findings' : 'these two')} take off a price that is **${times(m)}** EBITDA? And how much too much did the buyer take off?`, show,
          fields: [field('once', 'Off the price', one, 'usdm', { traps: [paid] }), field('over', 'Too much in the buyer’s total', over, 'usdm', { traps: [trap(bag, 'That is the buyer’s whole total. A part of it is fair.')] })],
          hints: ['Will the next owner pay it again next year?', 'The buyer multiplied it. Take the fair amount off what the buyer got.'],
          solution: solution(`${$(one)} is fair, and the buyer’s total has ${$(over)} too much in it.`, [work(`${both} paid once, so ${once.length > 1 ? 'they come' : 'it comes'} off once.`, sums), work('The buyer multiplied.', `${listed} * ${times(m)} = ${$(bag)}`), work('The difference is the smile.', `${$(bag)} - ${$(one)} = ${$(over)}`)], rule, say),
        } };
      }
      const annual = roundTo(sum(yearly.map((x) => x.amount)), 10), a = roundTo(annual * m, 1), all = roundTo(a + one, 1);
      const yearlyWork = yearly.length === 1 ? $(annual) : `(${yearly.map((x) => $(x.amount)).join(' + ')})`;
      return {
        kind: 'task', skills: ['acct.qoe', 'ma.process'], level: 2,
        task: {
          kind: 'number', prompt: `${lead}How much should these ${inWords(rows)}${already ? ' new findings' : ''} take off a price that is **${times(m)}** EBITDA?`, show,
          fields: [
            field('yearly', 'For what lowers EBITDA every year', a, 'usdm', { traps: [trap(annual, 'That is one year of it. The buyer pays for many years of earnings at once, so it is multiplied.')] }),
            field('once', once.length > 1 ? 'For the two that are paid once' : 'For what is paid once', one, 'usdm', { traps: [paid] }),
            field('all', 'Together', all, 'usdm', { traps: [trap(roundTo((annual + one) * m, 1), 'That multiplies everything. Only what lowers EBITDA every year is multiplied.'), trap(roundTo(annual + one, 1), 'What lowers EBITDA every year has to be multiplied first.')] }),
          ],
          hints: ['Ask of each one: will the next owner have it again next year?', 'What lowers EBITDA every year is multiplied. What is paid once counts once.'],
          solution: solution(`${$(a)} for what comes back every year, ${$(one)} for what is paid once, ${$(all)} together.`, [work(yearly.length === 1 ? 'One of them lowers EBITDA in every year that a buyer pays for.' : 'Add both yearly costs before multiplying.', `${yearlyWork} * ${times(m)} = ${$(a)}`), work(`${once.length > 1 ? 'The other two are' : 'The repair is'} paid once, so ${once.length > 1 ? 'they come' : 'it comes'} off once.`, sums), work('Together.', `${$(a)} + ${$(one)} = ${$(all)}`)], rule, say),
        },
      };
    },
    then: (s) => after(s, 'meet.price:after', () => []),
  },
  {
    id: 'meet.asked', stage: 'meetings', title: 'A question in the parking lot',
    when: (s) => inState(s, 'visiting').length > 0,
    arrive: (s) => { s.day += 4; },
    lines: (s) => { const x = asker(s); return wordsFor(s, 'meet.asked', () => [them(x, 'Nice people. Well run. Between the two of us, how many are still in this?', 'room'), line('theo', 'They all ask. Usually in the parking lot, usually with the car door open.')]); },
    ask: (s) => ({
      kind: 'choose', prompt: `${asker(s).person.name} of ${asker(s).name} wants to know how many buyers are left. There ${inState(s, 'visiting').length === 1 ? 'is one' : `are ${inWords(inState(s, 'visiting').length)}`}. What do you say?`, min: 1, max: 1,
      options: [{ id: 'truth', label: 'Say how many are left', note: alone(s) ? 'It is the only one, and then it knows.' : 'It will be with every buyer by tonight.' }, { id: 'quiet', label: 'Say that we do not discuss the others', note: 'Every banker says this, whatever the answer is.' }, { id: 'more', label: `Say there are ${inWords(inState(s, 'visiting').length + 2)}`, note: 'There is no way to check it. People do compare notes.' }],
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
    because: ({ at, move, other, money }) => {
      const n = inState(at, 'visiting').length, how = move.picks![0], usual = reckons(n), lie = other.picks![0] === 'more', odd = `This time another answer would have ended better by about ${$(money)}, because of what came after it.`;
      if (how === 'more') return `There were never ${inWords(n + 2)}, and people in this business can count. ${money > 0.05 ? `Wondering what else had been rounded up took about ${$(money)} off the price.` : 'It did no harm to the money this time. It did to the trust.'}`;
      if (how === 'truth') return n - 1 > usual ? `${inWords(n, true)} buyers were left, more than each of them had guessed. Hearing it made all of them reach further. It was Renata’s call to make, though. Most banks never give the number, because once it has been said, silence in the next sale sounds like a small one. ${money > 0.05 ? odd : money < -0.05 ? `This time silence would have brought ${$(-money)} less.` : 'This time silence would have brought as much.'}` : n - 1 < usual ? `They had been guessing that there were more. Hearing the real number let them relax, and ${money > 0.05 ? `that cost about ${$(money)}` : 'this time that cost nothing'}.` : 'The real number was what they had guessed, so saying it changed nothing.';
      return money > 0.05 && (lie || n - 1 <= usual) ? `Saying nothing was right. ${odd}` : money > 0.05 ? `There were ${inWords(n)}, more than each of them had guessed. The truth was the better sales pitch here, by about ${$(money)}. Most banks would still have said what you said, because an answer that is always the same gives nothing away.` : money < -0.05 ? `They guessed that ${usual === 1 ? 'one other was' : 'two others were'} in it and bid that way. ${lie ? `A larger number would have cost the owner ${$(-money)} once they had compared notes, and the real one would have cost more than that.` : `The real number would have cost the owner ${$(-money)}.`}` : 'They guessed about right, so it did not matter.';
    },
    lost: ({ at, move }, other) => {
      const n = inState(at, 'visiting').length, how = move.picks![0], usual = reckons(n);
      if (how === 'more') return `There were never ${inWords(n + 2)}, and people in this business can count. ${other}`;
      if (how === 'quiet') return `An answer that is always the same gives nothing away. ${other}`;
      return `${n - 1 > usual ? `${inWords(n, true)} buyers were left, more than each of them had guessed, so the real number made them reach further.` : n - 1 < usual ? 'They had been guessing that there were more, and the real number let them relax.' : 'The real number was what they had guessed.'} ${other}`;
    },
  },
];
export const asker = (s: State): Suit => [...inState(s, 'visiting')].sort((a, b) => b.first!.worth - a.first!.worth)[0];
