/**
 * A deal nobody wrote: a company from the company engine, an owner, something the owner did not mention, and buyers, all drawn from one number.
 * The same number always gives the same deal. The lines have fewer jokes in them than the ones written by hand, and the arithmetic is the same.
 */
import { roundStep, roundTo } from '~/core/num';
import { Rng } from '~/core/rng';
import { buyersOf, makeCompany, ownerOf, worthOf } from '~/finance/company';
import { personFor } from '~/finance/company/names';
import type { Company } from '~/finance/types';
import { $ } from '~/drills/kit';
import { line, owner, type Challenge, type Form, type Snag, type Spec, type State, type Suit } from '../model';
import { onTable } from '../market';

type Lines = Spec['words'][string];
interface Voice { of: 'founder' | 'family'; wants: string; /** The first call. `passing` is what the owner says about the thing that is not on the list. */ call(s: State, year: number, passing: string): ReturnType<Lines>; words: Readonly<Record<string, Lines>> }
/** With what the owner says about it on the first call. */
interface Hidden extends Snag { passing: string }

/** "Makes fishing rods." after a name or an "It". */
const does = (c: Company): string => c.what[0].toLowerCase() + c.what.slice(1);
const dig = 'What will a buyer find that is not on your list?', ask = 'Send us three years of statements and the list. We will be back inside two weeks.';
const VOICES: readonly Voice[] = [
  {
    of: 'founder', wants: 'The people who stay should be all right. After that, the price.',
    call: (s, year, passing) => [
      line('hollis', `${s.spec.client.name}. I liked the voice on the phone. The company ${does(s.base.company)}`, 'room'),
      owner(s, `I started in ${year} with two people and a loan from my brother-in-law. I have paid him back. He still brings it up.`, 'phone'),
      owner(s, 'I am tired. I do not mean today. I mean that a new order comes in and I think, who is going to do all that.', 'phone'),
      line('renata', dig, 'phone'),
      owner(s, `Nothing terrible. ${passing}`, 'phone'),
      line('renata', ask, 'phone'),
    ],
    words: {
      'pitch.number:fair': (s) => [owner(s, 'I had written a number on a napkin. Yours is close enough to it.', 'phone')],
      'pitch.number:high': (s) => [owner(s, 'That is a good deal better than my napkin.', 'phone'), line('dana', 'I would keep the napkin.')],
      'pitch.number:low': (s) => [owner(s, 'My napkin says more than that.', 'phone')],
      'final.pick': (s) => [owner(s, onTable(s).length === 1 ? 'I have read it, and there is only the one. Is it good enough?' : 'I have read all of them, and by now they all sound the same. Which one is it?', 'room'), line('renata', 'That is our job. Price, how it is paid, and whether they can finish.')],
      'close.wire:after': (s) => [owner(s, 'It is there. I told my brother-in-law. He asked whether there was any interest on that loan.', 'phone'), line('hollis', 'Was there?', 'phone'), owner(s, 'I am sending him a ham.', 'phone')],
      leak: (s) => [owner(s, 'My barber knows. I have never told my barber anything.', 'phone'), line('renata', 'Then your people know too. You talk to them today, before lunch, and you say what stays the same.')],
    },
  },
  {
    of: 'founder', wants: 'A buyer that will spend money on the place, and a fair price for what is there already.',
    call: (s, year, passing) => [
      line('hollis', `${s.spec.client.name} wants to talk about selling. The company ${does(s.base.company)} Come and listen.`, 'room'),
      owner(s, `I knew how to get this from nothing to where it is. It took me from ${year} until now. I do not know how to get it from here to three times as large, and I have stopped pretending.`, 'phone'),
      owner(s, 'Somebody out there knows how. I would like to meet them. I would like them to bring money.', 'phone'),
      line('hollis', 'And if they want you to stay for a while?', 'phone'),
      owner(s, 'A year. Two, if they are nice. I would be bad at having a boss.', 'phone'),
      line('renata', dig, 'phone'),
      owner(s, passing, 'phone'),
      line('renata', ask, 'phone'),
    ],
    words: {
      'pitch.number:fair': (s) => [owner(s, 'I can work with that. You showed me where it comes from, and nobody has done that before.', 'phone')],
      'pitch.number:high': (s) => [owner(s, 'Really? Then I have been too modest at dinner parties.', 'phone')],
      'pitch.number:low': (s) => [owner(s, 'For that I would rather keep it and be bad at it.', 'phone')],
      'final.pick': (s) => [owner(s, onTable(s).length > 2 ? 'I asked each of them what they would do on the first Monday. Two of them had an answer.' : onTable(s).length === 2 ? 'I asked both of them what they would do on the first Monday. One of them had an answer.' : 'I asked them what they would do on the first Monday. They said they would get back to me.', 'room'), line('dana', 'I have the prices, the odds and the promises on one page. The Monday is not on it.')],
      'close.wire:after': (s) => [owner(s, 'It arrived. I went in this morning, out of habit, and somebody had parked in my space.', 'phone'), line('hollis', 'What did you do?', 'phone'), owner(s, 'I parked somewhere else. It was the best part of the day.', 'phone')],
      leak: (s) => [owner(s, 'Somebody on my own floor asked me if I am leaving. I laughed. I do not think it was a good laugh.', 'phone'), line('renata', 'You tell them yourself, today. A bad laugh gets around faster than a letter.')],
    },
  },
  {
    of: 'family', wants: 'The name should stay on the door, and everybody in the family should be able to sit at one table afterward.',
    call: (s, year, passing) => [
      line('hollis', `${s.spec.client.name}. The family company ${does(s.base.company)} They have had it since ${year}.`, 'room'),
      owner(s, 'I run it because I was standing closest when my parents stopped. Nobody asked. I think I have done all right.', 'phone'),
      owner(s, 'There are eleven of us now. Three of us work here. The other eight ask about the dividend.', 'phone'),
      line('hollis', 'And what do the eight want?', 'phone'),
      owner(s, 'To stop asking.', 'phone'),
      line('renata', dig, 'phone'),
      owner(s, passing, 'phone'),
      line('renata', ask, 'phone'),
    ],
    words: {
      'pitch.number:fair': (s) => [owner(s, 'I will read that out at dinner on Sunday. If nobody shouts, we go ahead.', 'phone')],
      'pitch.number:high': (s) => [owner(s, 'They will love you. Please be right. I am the one who sits next to them.', 'phone')],
      'pitch.number:low': (s) => [owner(s, 'Divided by eleven? Do you want to tell them, or should I?', 'phone')],
      'final.pick': (s) => [owner(s, 'I have eleven opinions here. Two of them are about the price.', 'room'), line('hollis', 'In my experience a family wants one sentence from the bank. Let us find the sentence.')],
      'close.wire:after': (s) => [owner(s, 'It came in, and it went out again to eleven accounts. It looked like a bird bath.', 'phone'), line('hollis', 'And the dinner?', 'phone'), owner(s, 'Nobody asked about the dividend. We did not know what to talk about.', 'phone')],
      leak: (s) => [owner(s, 'My aunt called me. She heard it from somebody at the dentist. She was not even in the family meeting.', 'phone'), line('renata', 'So the dentist knows. Then today your people hear it from you, with a date and with what stays the same.')],
    },
  },
];

const tenth = (x: number): number => Math.max(0.1, roundTo(x, 1));
interface Size { ev: number; ebitda: number }
const SNAGS: readonly ((x: Size) => Hidden)[] = [
  ({ ev }) => { const once = tenth(ev * 0.012); return { passing: 'There is supposed to be an old fuel tank under the parking lot. Nobody has ever looked, and I have never asked.', name: 'the old fuel tank', yearly: 0, once, shows: 'close', told: `There is an old fuel tank under the parking lot. A firm that does this for a living wants ${$(once)} to take it out and clean the ground.`, found: 'The buyer’s engineer walked across the parking lot with an old map in his hand, and stopped.' }; },
  ({ ev }) => { const once = tenth(ev * 0.01); return { passing: 'We used to pay some people by the day. Everybody was happy with it, except one lawyer.', name: 'the unpaid overtime', yearly: 0, once, shows: 'meetings', told: `For two years some people were paid by the day, with nothing extra for overtime. The law asks for it. A lawyer puts what is still owed to them at ${$(once)}.`, found: 'The buyers’ lawyers asked for one month of time sheets and laid it next to one month of payslips.' }; },
  ({ ebitda }) => { const yearly = tenth(ebitda * 0.035); return { passing: 'The landlord has written to me about the lease. I have put the letter on the pile.', name: 'the lease on the main building', yearly, once: 0, shows: 'close', told: `The lease on the main building ends next year, and the landlord has already written. The new rent is ${$(yearly)} a year higher.`, found: 'The buyer’s lawyers asked for the lease in the last week. It had ten months left.' }; },
  ({ ebitda }) => { const yearly = tenth(ebitda * 0.025); return { passing: 'Our health plan is very cheap. I have never understood why.', name: 'the health plan', yearly, once: 0, shows: 'meetings', told: `The company left a line out of its health plan that the law asks for. Putting it back costs ${$(yearly)} a year.`, found: 'The buyers’ accountants read the health plan. All of it, including the page that says what is missing.' }; },
  ({ ebitda }) => { const yearly = tenth(ebitda * 0.03); return { passing: 'Our largest customer wants to talk about prices. They always want to talk about prices.', name: 'the discount for the largest customer', yearly, once: 0, shows: 'close', guarded: 0.02, told: `The largest customer has asked for lower prices from next year. Over the whole year it comes to ${$(yearly)}.`, found: 'Every buyer calls the largest customer before it signs. The discount came up in the first minute.' }; },
];
const CHALLENGES: readonly ((x: Size) => Challenge)[] = [
  ({ ebitda }) => { const cut = Math.max(0.2, roundTo(ebitda * 0.04, 1)); return { name: 'the insurance', cut, fair: 0, claim: `Insurance has become more expensive for everybody. They put the rise here at ${$(cut)} a year, and last year’s numbers do not show it.`, file: 'The new policy, signed in December for two years. It costs what the old one cost.' }; },
  ({ ebitda }) => { const cut = Math.max(0.2, roundStep(ebitda * 0.05, 0.2)); return { name: 'the raises', cut: roundTo(cut, 1), fair: roundTo(cut / 2, 1), claim: `Everybody was given a raise in the middle of last year. A full year of it costs ${$(cut)} more than the numbers show.`, file: 'The payroll. Half of the people had their raise in January, so half of this is in the numbers already.' }; },
  ({ ebitda }) => { const cut = Math.max(0.2, roundTo(ebitda * 0.03, 1)); return { name: 'the big order', cut, fair: cut, claim: `One customer bought far more than usual last year. That brought about ${$(cut)} of EBITDA that will not come back.`, file: 'The order, and a letter from the customer. Both of them say “just this once”.' }; },
];
const REPAIRS = ['The heating in the main building has to be replaced before the winter', 'The accounting system has to be replaced, because nobody can repair it any more', 'The roof over the back half of the main building has to be replaced'];
const SEASONS: readonly (readonly [months: readonly number[], day: number])[] = [
  [[0.88, 0.9, 0.94, 0.98, 1, 1.02, 1.04, 1.05, 1.06, 1.1, 1.12, 1.1], 1.08],
  [[1.1, 1.12, 1.1, 1.05, 1, 0.98, 0.96, 0.95, 0.95, 0.92, 0.9, 0.9], 0.96],
  [[0.95, 0.92, 0.95, 1, 1.05, 1.08, 1.05, 1, 0.97, 0.94, 0.96, 1.02], 1.06],
];
const HAND = [10, 40, 61, 164, 286, 570], ENERGY = ['upstream', 'midstream', 'oilfield'];

/** Good enough to sell: an owner who can say yes, a size that this bank takes on, debt it can carry, buyers, and a list with something to argue about. */
function suits(c: Company): boolean {
  const o = ownerOf(c);
  if (ENERGY.includes(c.industry) || /landscape/i.test(c.name) || (o.kind !== 'founder' && o.kind !== 'family') || o.since > 2014) return false;
  const w = worthOf(c), debt = c.capital.debt.reduce((a, d) => a + d.amount, 0);
  // Nobody can name a fair price if the page points somewhere else, so at least two of the three ways to look at it have to reach it.
  if (w.ways.filter((x) => w.ev >= x.low * 0.94 && w.ev <= x.high * 1.06).length < 2) return false;
  const found = buyersOf(c), end = c.history[c.history.length - 1].bs, capital = end.receivables + end.inventory + end.prepaid - end.payables - end.accrued - end.deferredRevenue;
  return w.ev >= 45 && w.ev <= 350 && w.ebitda > 3 && debt < w.ev * 0.45 && Math.abs(capital) >= 1 && found.length >= 5 && found.some((b) => b.kind === 'strategic' && b.most.ev > w.ev * 1.05);
}

/** One fund pays a part later, one listed buyer pays a part in shares, one gives a range and one names a price for the shares. */
function dressed(all: Suit[], rng: Rng, ebitda: number): Suit[] {
  const funds = all.filter((x) => x.kind === 'financial' && x.certain < 0.9), listed = all.filter((x) => x.kind === 'strategic' && !x.rival && /shares trade/.test(String(x.what))), years = rng.pick([2, 3]);
  const later = funds.length && rng.chance(0.7) ? rng.pick(funds).id : '', paper = listed.length && rng.chance(0.6) ? rng.pick(listed).id : '', plain = rng.shuffle(all.filter((x) => x.id !== later && x.id !== paper).map((x) => x.id));
  const form = (x: Suit): Form => (x.id === later ? { kind: 'later', part: rng.pick([0.2, 0.25]), odds: rng.pick([0.5, 0.6]), years, goal: `EBITDA is above ${$(roundTo(ebitda * 1.2, 1))} in the ${years === 2 ? 'second' : 'third'} year` } : x.id === paper ? { kind: 'shares', part: rng.pick([0.25, 0.3]) } : { kind: 'cash' });
  return all.map((x) => ({ ...x, form: form(x), letter: x.id === plain[0] ? 'range' : x.id === plain[1] ? 'shares only' : 'price', ...(x.id === paper ? { risk: 'It has the cash part. The rest is its own shares.' } : {}) }));
}

/** How long each of them needs, which is written on its plan, and what it asks for. */
const timed = (all: Suit[], rng: Rng): Suit[] => all.map((x) => { const needs = rng.pick(x.rival ? [35, 45, 45, 52] : x.kind === 'strategic' ? [30, 35, 45] : x.certain < 0.9 ? [35, 45, 45, 52] : [30, 35, 45]); return { ...x, needs, asks: needs < 45 ? 45 : 60 }; });

const made = new Map<number, Spec>();
export function fresh(seed: number): Spec {
  const known = made.get(seed);
  if (known) return known;
  const rng = new Rng(seed).fork('a deal nobody wrote');
  let from = 0, company: Company | null = null;
  for (let i = 0; i < 400 && !company; i++) { from = rng.int(1000, 999999); const c = HAND.includes(from) ? null : makeCompany(from, { listed: false, size: 'small' }); if (c && suits(c)) company = c; }
  if (!company) throw new Error(`No company could be found for ${seed}.`);
  const c = company, o = ownerOf(c), { ev, ebitda } = worthOf(c), size = { ev, ebitda }, family = o.kind === 'family' ? o.who.replace(/^The | family$/g, '') : null, person = personFor(rng, new Set(), family), short = person.split(' ')[0];
  const voice = rng.pick(VOICES.filter((v) => v.of === o.kind)), [season, onTheDay] = rng.pick(SEASONS), year = o.kind === 'family' ? o.since : c.founded, { passing, ...snag } = rng.pick(SNAGS)(size), repair = tenth(ev * rng.float(0.004, 0.008));
  const spec: Spec = {
    id: `fresh-${seed}`, title: c.name, level: 2, minutes: 35, seed,
    hook: `${c.name} ${does(c)} The ${o.kind === 'family' ? 'family' : 'founder'} wants to sell. Nobody wrote this one by hand, so nobody can tell you how it ends.`,
    teaches: ['ma.process', 'acct.qoe', 'val.precedents', 'ev.bridge', 'acct.wc'],
    company: () => c,
    client: { name: person, short, role: `${o.kind === 'family' ? 'President' : 'Founder'}, ${c.name}`, wants: voice.wants, who: o.kind === 'family' ? 'the family' : 'the owners', he: 'they', him: 'them', his: 'their' },
    trust: rng.int(54, 64), leakCost: rng.pick([0.04, 0.045, 0.05]),
    extras: (found) => found, snag, challenge: rng.pick(CHALLENGES)(size), repair: { what: `${rng.pick(REPAIRS)}, for ${$(repair)}.`, amount: repair },
    season, onTheDay, luck: { drops: rng.chance(0.5) ? `b${rng.int(2, 5)}` : null, claim: rng.chance(0.3) ? tenth(ev * 0.02) : 0, calm: rng.chance(0.5) },
    claim: 'A customer had been billed twice for two years, and wanted it back.',
    suits: (found) => timed(dressed(found, new Rng(seed).fork('how they pay'), ebitda), new Rng(seed).fork('how long they need')),
    words: { ...voice.words, 'call.owner': (s) => voice.call(s, year, passing) },
  };
  made.set(seed, spec);
  return spec;
}
