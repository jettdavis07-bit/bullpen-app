/** Stage seven: the final bids, one more round or not, and the one the owner is told to take. */
import { roundStep, roundTo } from '~/core/num';
import type { Block } from '~/core/exercise';
import { $, fact, facts, field, pct, solution, step as work, trap } from '~/drills/kit';
import { heldAgainst, inFinals, isClose, onTable, raise, ranked, writeFinals } from '../market';
import { FAILED } from '../money';
import { after, effect, inState, inWords, line, owner, suit, wordsFor, type State, type Step, type Suit } from '../model';
import { letterOf, maybeLeak, terms } from './bids';

/** Below this the owner makes up his or her own mind about the bids. */
export const FOLLOWS = 45;
/** Below this, an owner who was promised more does not sign for less. */
export const SIGNS = 40;
/** How far a buyer moves toward its limit in one more round: a lot when somebody is close behind, a little when nobody is. */
export const FELT = 0.4;
export const UNFELT = 0.08;
/** How far a buyer moves when it is offered the company today for a better number. */
export const TODAY = 0.3;

/** The owner’s own favorite: the best headline among those that keep what matters, if it is not too far behind. */
export function favorite(s: State): Suit | undefined {
  const all = onTable(s), top = Math.max(0, ...all.map((x) => x.last!.headline)), keep = all.filter((x) => x.keeps && x.last!.headline >= top * 0.9);
  return s.spec.favorite?.(all) ?? [...(keep.length ? keep : all)].sort((a, b) => b.last!.headline - a.last!.headline)[0];
}
/** What the company brings if a sale fails this late. */
const fallback = (s: State): number => { const v = (s.base.worth.ev + (inFinals(s) - s.base.ebitda) * s.base.multiple) * (1 - FAILED); return roundStep(v, v > 200 ? 5 : 1); };
const board = (s: State): Block => ({ type: 'table', head: ['', 'Final offer', 'How it is paid', 'What we count it as', 'Time alone'], rows: onTable(s).map((x) => [x.name, $(x.last!.headline), terms(x, x.last!), $(roundTo(x.last!.worth, 1)), `${x.asks} days`]) });
const title = (n: number): string => (n === 1 ? 'The final offer' : 'Final offers');
const PUSHED: Record<string, [did: string, instead: string]> = { take: ['took the bids as they were', 'Take the bids as they are.'], one: ['took the bid as it was', 'Take the bid as it is.'], push: ['asked the best two for one more round', 'Ask the best two for one more round.'], today: ['told the best one what it would take to sign the letter this week', 'Tell the best one what it would take to sign the letter this week.'] };

export const finals: Step[] = [
  {
    id: 'final.compare', stage: 'final', title: 'What an offer is worth if it might not close',
    arrive: (s) => {
      s.day += 21;
      const gone = inState(s, 'visiting').find((x) => x.id === s.luck.drops);
      if (gone) { gone.state = 'out'; gone.why = 'It dropped out before the final bids. It said the timing was wrong.'; s.notes.dropped = 1; effect(s, 'buyer', 0, () => `${gone.name} dropped out. Its board has other worries this month.`); }
      maybeLeak(s);
      if (!inState(s, 'visiting').length) { s.over = 'unsold'; s.end = 'The only buyer in the second round dropped out, and nobody was left.'; return; }
      writeFinals(s); s.notes.bidOn = s.day; s.notes.wrote = s.day;
      const best = ranked(s)[0].last!.worth, who = s.spec.client.short, seen = heldAgainst(s, best, false);
      if (s.told && seen < s.told.low) effect(s, 'trust', -Math.min(14, Math.round(4 + 50 * (s.told.low / seen - 1))), () => `The best final bid is worth ${$(roundTo(best, 1))}, and ${who} still has your ${$(s.told!.low)} written down.`);
      else if (s.told) effect(s, 'trust', 3, () => (ranked(s).length === 1 ? 'The final bid is where you had said it would be.' : 'The final bids are where you had said they would be.'));
    },
    lines: (s) => wordsFor(s, 'final.compare', () => [
      line('theo', `${inWords(ranked(s).length, true)} ${ranked(s).length === 1 ? 'envelope' : 'envelopes'}. I made a table.`),
      line('hollis', 'Two men offered for my father’s boat. The one with the better offer was going to sell his truck first. We are still waiting for that truck.'),
      line('renata', 'So count it. Price, times the odds that it closes, plus what we are left with if it does not.'),
    ]),
    papers: (s) => [{ id: 'finals', kind: 'page', title: title(ranked(s).length), blocks: [board(s)] }, ...ranked(s).map((x) => letterOf(s, x, x.last!, true))],
    ask: (s) => {
      const [a, b] = ranked(s), if_ = fallback(s), count = (x: Suit): number => roundTo(x.certain * roundTo(x.last!.worth, 1) + (1 - x.certain) * if_, 1), two = [a, ...(b ? [b] : [])];
      return {
        kind: 'task', skills: ['ma.process', 'ma.structure'], level: 2,
        task: {
          kind: 'number', prompt: `If a sale fails this late, the next offers will be near ${$(if_)}. Count ${two.length > 1 ? 'the two best offers' : 'the offer'} with ${two.length > 1 ? 'their' : 'its'} odds. ${[a, ...(b ? [b] : [])].map((x) => `About ${x.name}: ${x.risk.replace(/^./, (c) => c.toLowerCase())}`).join(' ')}`,
          show: [facts([...two.flatMap((x) => [fact(`${x.name}, counted in cash`, roundTo(x.last!.worth, 1), 'usdm'), fact(`Odds that ${x.name} closes`, x.certain, 'pct', 0)]), fact('If it falls through', if_, 'usdm', 0)])],
          fields: two.map((x) => field(x.id, `${x.name}, with its odds`, count(x), 'usdm', { traps: [trap(roundTo(x.certain * roundTo(x.last!.worth, 1), 1), 'You counted nothing for the case in which it fails. The owner still has a company then, and somebody will offer something for it.'), trap(roundTo(x.last!.worth, 1), 'That takes it as certain.')] })),
          hints: ['There are two endings for each offer. Weigh each one by how likely it is.', 'Odds times the price, plus the rest of the odds times what comes after a failed sale.'],
          solution: solution(`${two.map((x) => `${x.name} counts as ${$(count(x))}`).join(', and ')}.`, two.map((x) => work(`${x.name} closes with odds of ${pct(x.certain, 0)}. In the other ${pct(roundTo(1 - x.certain, 4), 0)} the owner starts again near ${$(if_)}.`, `${pct(x.certain, 0)} * ${$(roundTo(x.last!.worth, 1))} + ${pct(roundTo(1 - x.certain, 4), 0)} * ${$(if_)} = ${$(count(x))}`)), 'An offer is worth its price times the odds that it closes, plus what is left if it does not.', 'I would not compare headlines. I multiply each price by the chance that it closes and add what the client would get after a failed sale, and sometimes the safer offer comes out ahead.'),
        },
      };
    },
    then: (s) => after(s, 'final.compare:after', () => []),
  },
  {
    id: 'final.push', stage: 'final', title: 'One more round',
    arrive: (s) => { s.day += 1; },
    lines: (s) => wordsFor(s, 'final.push', () => {
      const [a, b] = ranked(s);
      return [line('renata', b ? `${a.name} is first, ${b.name} is second, and ${a.last!.worth - b.last!.worth < 0.05 ? 'next to nothing' : $(roundTo(a.last!.worth - b.last!.worth, 1))} is between them. They were told these are final bids.` : `One bid, from ${a.name}. It was told this is the final round.`), line('hollis', 'You can always ask once more. You cannot ask once more twice.')];
    }),
    papers: (s) => [{ id: 'finals', kind: 'page', title: title(ranked(s).length), blocks: [board(s)] }],
    ask: (s) => {
      const alone = ranked(s).length < 2;
      return {
        kind: 'choose', prompt: alone ? 'What do we do with the bid?' : 'What do we do with the bids?', min: 1, max: 1,
        options: [
          { id: 'take', label: alone ? 'Take it as it is' : 'Take them as they are', note: 'We said final, and we meant it.' },
          { id: 'push', label: 'Ask the best two for one more round', note: 'Ten days. Both learn that the other is still there, and how the first round felt to them.', ...(alone ? { shut: 'There is only one.' } : {}) },
          { id: 'today', label: `Tell ${alone ? ranked(s)[0].name : 'the best one'} what it would take to sign the letter this week`, note: `It gets the company if it moves. ${alone ? 'It may also work out why we are in a hurry.' : 'The others hear that we are done.'}` },
        ],
      };
    },
    choice: (s) => ({ ids: ranked(s).length < 2 ? ['take', 'today'] : ['take', 'push', 'today'], min: 1, max: 1 }),
    tries: () => ['take', 'push', 'today'].map((id) => ({ scene: 'final.push', picks: [id] })),
    usual: (s) => ({ scene: 'final.push', picks: [isClose(s) && !ranked(s)[0].proud ? 'push' : 'take'] }),
    then: (s, m) => {
      const how = m.picks![0], [a, b] = ranked(s), near = isClose(s);
      if (how === 'push') {
        effect(s, 'days', 10, () => 'Ten more days for one more round.');
        const gone = [a, b].find((x) => x?.proud);
        if (gone) {
          gone.state = 'out'; gone.why = 'It had said that its offer was final. When it was asked again, it left.'; s.notes.left = 1;
          effect(s, 'buyer', 0, () => `${gone.name} left. It had said final, and it had meant it.`);
          const rest = ranked(s)[0];
          if (!rest) { s.over = 'unsold'; s.end = `${gone.name} left when it was asked for more, and there was nobody else.`; }
          else raise(s, rest, UNFELT);
          after(s, 'final.push:left', () => [line('renata', 'Some people say final and mean it. Now we know one.')]);
          return;
        }
        const got = raise(s, a, near ? FELT : UNFELT); raise(s, b, near ? FELT : UNFELT * 2);
        effect(s, 'money', roundTo(got, 1), () => `${a.name} went to ${$(a.last!.headline)}.`);
        after(s, near ? 'final.push:close' : 'final.push:far', () => [line('theo', near ? `Both came up. ${a.name} by ${$(roundTo(got, 1))}. It sent the new number at eleven at night, so I think it hurt.` : `${a.name} came up by ${$(roundTo(got, 1))}. It asked twice whether there was really somebody behind it.`)]);
      } else if (how === 'today') {
        const got = a.proud ? 0 : raise(s, a, TODAY); s.day = Math.max(0, s.day - 3); s.notes.cold = 1; s.notes.only = 1;
        if (got) effect(s, 'money', roundTo(got, 1), () => `${a.name} went to ${$(a.last!.headline)} to have it settled.`);
        after(s, 'final.push:today', () => [line('renata', `${a.name} said yes before I had finished the sentence. ${b ? 'The others have been told. If this one breaks, we start again with people who have already said goodbye.' : 'There was nobody else to tell. If this one breaks, we start again from the first page.'}`)]);
      } else after(s, 'final.push:take', () => [line('dana', 'Then what is on the page is on the page.')]);
    },
    did: (s, m) => `You ${PUSHED[m.picks![0] === 'take' && ranked(s).length === 1 ? 'one' : m.picks![0]][0]}.`,
    instead: (s, m) => PUSHED[m.picks![0] === 'take' && ranked(s).length === 1 ? 'one' : m.picks![0]][1],
    because: ({ at, move, other, money }) => {
      const how = move.picks![0], [a, b] = ranked(at), near = isClose(at), gap = !b ? '' : a.last!.worth - b.last!.worth < 0.05 ? 'less than $0.1m' : $(roundTo(a.last!.worth - b.last!.worth, 1));
      const proud = [a, b].find((y) => y?.proud);
      if (proud && how === 'push') return `${proud.name} says a number once. Asked again, it left. ${money > 0.05 ? `That cost about ${$(money)}.` : 'In the end it was not missed.'}`;
      if (money <= 0.05) return how === 'push' ? near ? `The two best were ${gap} apart, and both had room. ${money < -0.05 ? `Asking once more was worth ${$(-money)}` : 'This time asking once more changed nothing in the end'}.` : 'Nobody was close behind, and asking did no harm.' : how === 'today' ? `Nobody was close enough to scare ${a.name}, so the promise of an end was worth more to it than another round.` : proud ? `${proud.name} had said final and meant it. Asking again would have lost it.` : 'Asking again would have brought nothing.';
      return other.picks![0] === 'push' ? `The two best were ${gap} apart, and both had room to go higher. One more round would have brought about ${$(money)}.` : other.picks![0] === 'today' ? `${b ? `${b.name} was ${gap} behind, too far to be felt` : `There was nobody behind ${a.name}`}. Offering ${b ? a.name : 'it'} an end that week, for a better number, would have brought about ${$(money)}.` : `It cost more than it brought, about ${$(money)}.`;
    },
    lost: ({ at, move }, other) => {
      const proud = ranked(at).slice(0, 2).find((y) => y.proud);
      return proud && move.picks![0] === 'push' ? `${proud.name} says a number once. Asked again, it left. ${other}` : other;
    },
  },
  {
    id: 'final.pick', stage: 'final', title: 'The one to take',
    arrive: (s) => { s.day += 3; },
    lines: (s) => wordsFor(s, 'final.pick', () => [
      owner(s, 'You have shown me the table. Now tell me what you would do.', 'room'),
      line('hollis', `Remember what ${s.spec.client.he} said on the first day. All of it.`),
    ]),
    papers: (s) => [{ id: 'finals', kind: 'page', title: title(onTable(s).length), blocks: [board(s)] }, ...onTable(s).map((x) => letterOf(s, x, x.last!, true))],
    ask: (s) => ({
      kind: 'choose', prompt: onTable(s).length === 1 ? `One offer is left. Do you tell ${s.spec.client.short} to take it?` : `Which offer do you tell ${s.spec.client.short} to take?`, min: 1, max: 1,
      options: onTable(s).map((x) => ({ id: x.id, label: `**${x.name}**`, note: x.promise, facts: [{ label: 'Final offer', value: $(x.last!.headline) }, { label: 'Paid in', value: terms(x, x.last!) }, { label: 'We count it as', value: $(roundTo(x.last!.worth, 1)) }, { label: 'How sure', value: x.risk }, { label: 'Time alone it asks for', value: `${x.asks} days` }] })),
    }),
    choice: (s) => ({ ids: onTable(s).map((x) => x.id), min: 1, max: 1 }),
    tries: (s) => onTable(s).map((x) => ({ scene: 'final.pick', picks: [x.id] })),
    usual: (s) => ({ scene: 'final.pick', picks: [[...onTable(s)].sort((a, b) => b.certain * b.last!.worth - a.certain * a.last!.worth || b.last!.worth - a.last!.worth)[0].id] }),
    then: (s, m) => {
      const said = suit(s, m.picks![0]), own = favorite(s)!, follows = s.trust >= FOLLOWS || own.id === said.id, x = follows ? said : own, who = s.spec.client.short;
      s.notes.followed = follows ? 1 : 0;
      if (s.told && heldAgainst(s, x.last!.worth, false) < s.told.low * 0.95 && s.trust < SIGNS) { const { headline, worth } = x.last!; s.over = 'unsold'; s.notes.refused = 1; s.end = `${who} had been told ${$(s.told.low)} at the least, and would not sign for ${$(headline)}${headline >= s.told.low - 0.05 ? `, which is worth about ${$(worth)} once the risk in it is counted` : ''}.`; return; }
      if (!follows) { effect(s, 'trust', -2, () => `${who} listened, thanked you, and chose ${x.name}.`); after(s, 'final.pick:own', () => [owner(s, `I heard you. I am going with ${x.name}.`), line('renata', 'That is what it looks like when they stop believing us. It started long before today.')]); }
      else after(s, `final.pick:${x.id}`, () => [owner(s, `${x.name}, then. Call them before I think about it too long.`)]);
      s.chosen = x; x.state = 'chosen'; s.bid = { ...x.last! };
      const rest = ranked(s); s.second = rest[0] ?? null; s.notes.chosen = +x.id.slice(1) || 0;
      for (const y of rest) if (y !== s.second) { y.state = 'out'; y.why = 'Its offer was not taken.'; }
      effect(s, 'buyer', 0, () => `${x.name} has the company, if it can finish.`);
    },
    did: (s, m) => `You told ${s.spec.client.short} to take ${suit(s, m.picks![0]).name}.`,
    instead: (s, m) => `Tell ${s.spec.client.short} to take ${suit(s, m.picks![0]).name}.`,
    lost: ({ at, move, mine }, other) => {
      const who = at.spec.client.short;
      if (mine.notes.refused) return `${mine.end} ${other}`;
      const own = at.suits.find((z) => z.id === `b${mine.notes.chosen}`);
      return mine.notes.followed || !own ? other : `${who} did not follow you, and chose ${own.name}. ${other}`;
    },
    because: ({ at, move, other, mine, theirs, money }) => {
      const x = suit(at, move.picks![0]), y = suit(at, other.picks![0]), who = at.spec.client.short;
      if (!mine.notes.followed) return `${who} did not follow it and chose ${at.suits.find((z) => z.id === `b${mine.notes.chosen}`)?.name ?? 'nobody'}, so what you said here changed nothing.`;
      const more = ranked(at).find((z) => z.last!.worth > x.last!.worth && z.certain < at.luck.close);
      if (money <= 0.05) return mine.notes.fell ? (mine.notes.fell === 2 ? `${x.name} left when ${who} said no to its price, and nothing else would have done better.` : `${x.name} fell through, and nothing else would have done better.`) : `No other offer would have left ${who} with more money.${theirs.notes.fell && theirs.chosen ? ` ${y.name} ${theirs.notes.fell === 2 ? `would have left when ${who} said no to its price` : 'could not have finished'}, and ${theirs.over === 'sold' ? `it would have ended with ${theirs.chosen.name} after all, for less` : 'nobody would have bought it in the end'}.` : ''}${more && more.id !== y.id ? ` ${more.name} had offered more, and it would not have been able to finish.` : ''}${mine.chosen && !mine.chosen.keeps ? ` Set that next to what ${at.spec.client.he} asked for on the first day, and to what ${mine.chosen.name} would do with the company. ${mine.chosen.promise}` : ''}`;
      if (mine.notes.fell) return mine.notes.fell === 2 ? `${x.name} left when ${who} said no to its price. ${y.name} would have left ${who} with ${$(money)} more.` : `${x.name} could not finish. You had given it odds of ${pct(x.certain, 0)}, and this time the other ${pct(roundTo(1 - x.certain, 4), 0)} came up. ${y.name} would have left ${who} with ${$(money)} more${theirs.notes.fell ? ', even though it could not have finished' : ''}.`;
      if (x.keeps && !y.keeps && !theirs.notes.fell) return `${y.name} would have paid about ${$(money)} more. ${x.name} had something else to offer. ${x.promise} That is what the ${$(money)} bought.`;
      if (x.form.kind !== 'cash') return `Part of ${x.name}’s offer was a promise${x.form.kind === 'later' && x.form.odds < at.luck.goal ? ', and the goal was missed. The odds had said it could be' : x.form.kind === 'shares' ? ' in shares, and the shares moved' : ''}. ${y.name} would have left ${who} with ${$(money)} more.`;
      return `${y.name} would have left ${who} with ${$(money)} more${theirs.notes.fell ? (theirs.notes.fell === 2 ? ', even though it would have left after a no' : ', even though it could not have finished') : ''}.`;
    },
  },
];
