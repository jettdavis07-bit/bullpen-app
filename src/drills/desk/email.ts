/** Writing to people who are busy: which sentences can go, what a changed number does to the price, the subject line, what comes in which order, when to write again, what to check before it goes, and saying it out loud. */
import type { Block, Rich } from '~/core/exercise';
import { many } from '~/core/fmt';
import type { Rng } from '~/core/rng';
import { a as an, companyName, drill, fact, facts, list, options, ps, roundTo, solution, step, trap, type Drill } from '~/drills/kit';
import { blank, cardSteps, clockTime, deal, draw, ended, project, usd, whole, type Card, type Moment } from './_kit';

const CITIES = ['Lubbock', 'Waco', 'San Marcos', 'Beaumont', 'Tulsa', 'Baton Rouge', 'Albuquerque', 'Wichita', 'Shreveport', 'Fort Collins'];
const PEOPLE = ['Ms. Reyes', 'Mr. Halloran', 'Ms. Whitcomb', 'Mr. Adeyemi', 'Ms. Castellano', 'Mr. Brandvold', 'Ms. Haddad', 'Mr. Tran', 'Ms. Kowalski', 'Mr. Vasquez'];
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const NUMBER = ['no', 'one', 'two', 'three', 'four', 'five'];

/** Two days that somebody is free: "Tuesday and Thursday after two". */
const free = (r: Rng): string => `${r.some([0, 1, 2, 3, 4], 2).sort((x, y) => x - y).map((d) => DAYS[d]).join(' and ')} after ${r.pick(['one', 'two', 'three'])}`;

/** A first email to a banker, sentence by sentence. */
const first = (sold: string, city: string): Card[] => [
  [(r) => r.pick([`I’m a ${r.pick(['sophomore', 'junior'])} studying ${r.pick(['finance', 'accounting', 'economics'])} in ${city}, and I’d like to do the work you do.`, `I study ${r.pick(['finance', 'accounting', 'economics'])} in ${city}, and after college I want to work on the sale of companies.`]), 'stays', 'Who is writing, in one line.'],
  [(r) => r.pick([`I read about the sale of ${sold} that your firm worked on, and I’d like to know why ${r.pick(['one of its suppliers', 'its biggest customer', 'an investment firm'])} bought it.`, `Your firm sold ${sold} this year, and I’d like to know why the owners chose ${r.pick(['a competitor', 'one of its suppliers', 'an investment firm'])} as the buyer.`]), 'stays', 'Why you write to this person. The sentence could go to nobody else, and it shows that you looked.'],
  [(r) => r.pick([`Could I ask you about it in a ${r.pick(['ten', 'fifteen'])}-minute call next week?`, `Would you have ${r.pick(['ten', 'fifteen'])} minutes for a call about it next week?`]), 'stays', 'What you want. It is small, so it is easy to say yes to.'],
  [(r) => r.pick([`I’m free ${free(r)}.`, `${free(r)} would work for me.`]), 'stays', 'When. Now one word is enough for an answer.'],
  [(r) => r.pick(['I hope this email finds you well.', 'I hope you had a wonderful weekend.']), 'goes', 'It could go to anybody, and it takes up the line that a phone shows first.'],
  [(r) => r.pick(['I have followed your career for years.', 'I have long admired your work.']), 'goes', 'You found the name last week. If the call gets to it, you have nothing to say.'],
  [(r) => r.pick(['I know how busy you must be, so I understand if you have no time for me.', 'You probably get hundreds of these, so please feel free to ignore this one.']), 'goes', 'It is kind, and it says no in the banker’s place. Ask, and leave the answer to them.'],
  ['I’ve attached my resume and would be grateful for any openings this summer.', 'goes', 'It asks a stranger for the biggest thing first. A reply can give you fifteen minutes. It can’t give you a job.'],
  [(r) => `My GPA is 3.${r.int(5, 9)}, and I’m active in ${r.pick(['three', 'four', 'five'])} clubs.`, 'goes', 'They can ask. The more you list, the later they find out what you want.'],
  [(r) => r.pick(['I’m a hard worker, a fast learner and a team player.', 'People tell me that I am curious, reliable and good under pressure.']), 'goes', 'Everybody writes that, so it says nothing about you.'],
  [(r) => r.pick(['Finance has fascinated me since I was a child.', 'Ever since high school I have dreamed of working on Wall Street.']), 'goes', 'The line about who you are already says that you want this work.'],
  ['Your firm is known as one of the finest in the country.', 'goes', 'It could go to any firm, and there is nothing to answer.'],
  [(r) => r.pick(['I would love to learn more about finance and about your career path.', 'I would be grateful for any advice that you can give me.']), 'goes', 'It could go to anybody, and it leaves the banker to work out what to talk about.'],
  [(r) => `I’ve written to ${r.pick(['nine', 'twelve', 'fifteen'])} other bankers this week, and nobody has answered.`, 'goes', 'It may be true. It tells the banker that anybody would do.'],
];

/** The numbers behind a note to a VP: what EBITDA was and is, and the multiple it is valued at. */
interface News { was: number; now: number; multiple: number }
const change = (v: News): number => roundTo(Math.abs(v.now - v.was), 1);
const worth = (v: News): number => roundTo(change(v) * v.multiple, 1);
const news = (rng: Rng, falls = true): News => draw(rng, (r) => { const was = r.step(8, 48, 0.1), by = r.step(0.4, 3.2, 0.1); return { was: roundTo(was, 1), now: roundTo(falls ? was - by : was + by, 1), multiple: r.int(6, 12) }; }, (v) => { const off = change(v) / v.was; return off >= 0.03 && off <= 0.15 && !whole(v.was) && !whole(v.now) && Math.abs(worth(v) - v.now) > 0.5; });
/** Why EBITDA is lower than the client first said. */
const REASONS = ['its insurance costs more since it was renewed', 'the rent for a second warehouse was missing', 'a customer sent goods back in the last month', 'the pay of a new sales team was missing'];
const pagesOf = (rng: Rng, count: number): number[] => rng.some([4, 5, 6, 7, 8, 9, 11, 12, 14, 15, 17], count).sort((x, y) => x - y);

/** A note to a VP about a changed number, sentence by sentence. */
const note = (v: News, by: string, pages: number[]): Card[] => [
  [(r) => r.pick([`I need your OK by ${ended(by)}`, `Could you OK the new pages by ${by}?`]), 'stays', 'What you need, and by when. This belongs at the top.'],
  [(r) => r.pick([`EBITDA is ${usd(v.now)}. It was ${usd(v.was)}.`, `EBITDA goes from ${usd(v.was)} to ${usd(v.now)}.`]), 'stays', 'What changed, with the old number and the new one.'],
  [(r) => r.pick([`At ${v.multiple} times EBITDA, that takes ${usd(worth(v))} off the price.`, `The book uses ${v.multiple} times EBITDA, so the price drops by ${usd(worth(v))}.`]), 'stays', 'What it does to the price. That is the first thing she will be asked.'],
  [(r) => r.pick([`Pages ${list(pages.map(String))} change, and they are attached.`, `Pages ${list(pages.map(String))} are new, and they are attached.`]), 'stays', 'Which pages she has to say yes to.'],
  [(r) => `I was going through the client’s new file ${r.pick(['this morning', 'after lunch', 'an hour ago'])} and noticed that something looked different.`, 'goes', 'That is the order in which it happened to you. She needs the end of the story.'],
  [(r) => `I have been working on this since ${r.pick(['six', 'seven', 'eight'])} this morning.`, 'goes', 'It may be true, and it changes nothing about her answer.'],
  [(r) => `As you may remember, the client sent us its first numbers in ${r.pick(['January', 'March', 'June', 'September'])}.`, 'goes', 'She knows. It only pushes the news down the screen.'],
  [(r) => `The client’s file has ${r.int(8, 19)} tabs, and the change is on the ${r.pick(['third', 'fourth', 'sixth', 'seventh'])} one.`, 'goes', 'You need that to do the work. She doesn’t need it to decide.'],
  ['At first I thought that the mistake was in our own model.', 'goes', 'It wasn’t, so she can do nothing with it.'],
  [(r) => r.pick(['Sorry to bother you with this during your meeting.', 'I’m really sorry to write to you at such a bad time.']), 'goes', 'She would much rather hear it now than after the book is out.'],
  [(r) => r.pick(['Some of the numbers have moved quite a bit.', 'There have been a few changes to the results.']), 'goes', 'Which numbers, and by how much? This sentence makes her ask.'],
  [(r) => r.pick(['Let me know if you have any thoughts.', 'Please let me know how you would like to proceed.']), 'goes', 'It asks for nothing in particular. Ask one question, with a time.'],
  ['I hope the meeting is going well.', 'goes', 'It is friendly, and it takes up the one line that her phone shows.'],
  ['It took me a while to find every cell that depends on it.', 'goes', 'That is how you did it. She needs to know what came out.'],
];

/** Somebody has to know from the subject line alone what this is about. */
const SUBJECTS: Moment[] = [
  { level: 1, make: (r, name) => { const city = r.pick(CITIES); return { ask: `You study in ${city}. You want to ask a banker about the sale of ${name}, which her firm worked on. She has never heard of you.`, right: [`Student in ${city}, question about the sale of ${name}`, 'It says who writes, and why to her. Nobody could mistake it for advertising.'], wrong: [['Introduction', 'It could be from anybody, about anything.'], ['Any chance of a summer internship at your firm this year?', 'It asks a stranger for the biggest thing, before she has read a word.'], ['An opportunity that you should not miss', 'It sounds like advertising, and it will be treated like advertising.']] }; } },
  { level: 1, make: (r) => { const v = news(r), code = project(r), by = clockTime(r.int(14, 18) * 60); return { ask: `The client of ${code} has changed its results: EBITDA is ${usd(v.now)}, and it was ${usd(v.was)}. The book goes out at ${by}, and Renata has to agree first.`, right: [`${code}: EBITDA is ${usd(v.now)}, not ${usd(v.was)}. OK to send at ${by}?`, 'What changed, and what you need by when. She can answer without opening it.'], wrong: [[`${code}: update`, 'She has five of those today. Nothing says that this one can’t wait.'], [`${code}: important changes in the client’s numbers, please read as soon as you can`, 'It is long, and she still doesn’t know what changed or what you need.'], ['Quick question', 'About what? She will open that one last.']] }; } },
  { level: 1, make: (r) => { const code = project(r), was = r.int(15, 17), late = r.int(2, 4), comes = was - r.int(1, 2); return { ask: `Renata expects the pages for ${code} at ${ended(clockTime(was * 60))} The client’s file comes at ${clockTime(comes * 60)}, which is later than promised, so the pages will be ready at ${ended(clockTime((was + late) * 60))} You tell her now.`, right: [`${code}: pages at ${clockTime((was + late) * 60)}, because the client’s file comes at ${clockTime(comes * 60)}`, 'The new time, and the reason. She can plan around it without opening the email.'], wrong: [[`${code}: small delay`, 'How small? She has to open it to find out.'], ['Sorry!', 'She doesn’t know for what, and she can’t plan with it.'], [`${code}: still waiting for the client’s file, will let you know as soon as it is here`, 'It says what you are waiting for. She is waiting for the pages, and needs a time.']] }; } },
  { level: 1, make: (r) => { const code = project(r), v = r.int(6, 19); return { ask: `Version ${v} of the ${code} book has gone to the client, and that is the end of it. You send Renata a copy to keep. She has nothing to do.`, right: [`${code}: version ${v} of the book, as sent to the client, for your files`, 'She knows that it is finished, and she will find it again in a month.'], wrong: [[`URGENT: ${code} final book`, 'Nothing here is urgent. Next time she won’t believe you.'], [`${code}: please look at version ${v} of the book when you have a moment today`, 'It asks her for work that nobody needs.'], ['Document', 'She will never find that again.']] }; } },
  { level: 1, make: (r) => { const code = project(r), day = r.pick(DAYS), at = r.int(9, 13), to = at + r.int(1, 3); return { ask: `The call about ${code} is on ${day} at ${ended(clockTime(at * 60))} The lawyers can only come at ${ended(clockTime(to * 60))} It moves if Renata agrees.`, right: [`${code}: can we move ${day}’s call from ${clockTime(at * 60)} to ${clockTime(to * 60)}?`, 'The whole question is there. She can say yes from the lock screen.'], wrong: [[`${code}: scheduling`, 'That is the topic. She needs the question.'], [`${day}`, `Which ${day}, and what about it?`], [`${code}: we have a problem with the lawyers and need to talk about it`, 'It sounds like a fight. It is a call that starts later.']] }; } },

  { level: 2, make: (r) => { const v = news(r), code = project(r), by = clockTime(r.int(14, 18) * 60), [p, q] = pagesOf(r, 2); return { ask: `Three things are new in the book for ${code}. Page ${p} has the client’s new logo. A typing error on page ${q} is gone. And EBITDA is ${usd(v.now)}, where it was ${usd(v.was)}. Renata has to agree by ${ended(by)}`, right: [`${code}: EBITDA cut to ${usd(v.now)}, need your OK by ${by}`, 'Only one of the three needs her. The other two fit into the last line of the text.'], wrong: [[`${code}: three changes, need your OK by ${by}`, 'It hides a lower price behind a logo and a typing error.'], [`${code}: new logo on page ${p}, typing error on page ${q}, and EBITDA`, 'It goes by page number. The one that matters comes last, where her phone cuts it off.'], [`${code}: new version of the book attached`, 'It sounds as if nothing had happened.']] }; } },
  { level: 2, make: (r) => { const code = project(r), page = r.int(5, 16), right = r.step(80, 460, 5), wrong = right + r.pick([-1, 1]) * r.step(10, 45, 5); return { ask: `The book for ${code} went to the client an hour ago. Now you see that page ${page} says ${usd(wrong)} for the whole company. It should say ${usd(right)}. You have told Dana, and she asks you to write to Renata.`, right: [`${code}: page ${page} of the book we sent is wrong, ${usd(right)} and not ${usd(wrong)}`, 'What is wrong, how much, and that the client has it. Now she can decide what to tell them.'], wrong: [[`${code}: small correction on page ${page}`, 'It isn’t small. She will remember that you called it that.'], ['I am so sorry', 'She has to open it to find out for what.'], [`${code}: corrected book attached, please use this version from now on`, 'It leaves out the part that hurts: the client has the wrong one.']] }; } },
  { level: 2, make: (r, name) => { const code = project(r), day = r.pick(DAYS); return { ask: `${name} is for sale. Your bank calls the deal ${code}. You send a possible buyer the confidentiality agreement, which has to be signed by ${day}. Until then the buyer may not know who is for sale.`, right: [`${code}: confidentiality agreement, please sign by ${day}`, 'The code name, what it is, and by when. The company’s name comes after the signature.'], wrong: [[`Sale of ${name}: please sign the attached agreement by ${day}`, 'Now the buyer knows who is for sale, and has signed nothing.'], [`${code} (${name}): agreement to sign`, 'A code name is worth nothing with the real one beside it.'], ['Confidential', 'The buyer can’t tell who it is from or what to do with it.']] }; } },
  { level: 2, make: (r) => { const code = project(r), [p, q] = pagesOf(r, 2), at = r.int(11, 14), to = at + r.int(1, 3); return { ask: `Renata asks you to write one email to Dana and Theo about ${code}. Dana checks page ${p} by ${ended(clockTime(at * 60))} Theo finishes page ${q} by ${ended(clockTime(to * 60))}`, right: [`${code}: Dana, page ${p} by ${ended(clockTime(at * 60))} Theo, page ${q} by ${clockTime(to * 60)}`, 'Each of them sees the name, the page and the time.'], wrong: [[`${code}: next steps`, 'Both will think that the other one is meant.'], [`${code}: Renata would like everybody to finish the open pages today`, 'Which pages, and by when? Both have to write back and ask.'], ['Dana and Theo: two quick things', 'It has their names, and leaves out what they have to do.']] }; } },
  { level: 2, make: (r) => { const code = project(r), at = r.int(10, 16), left = r.int(3, 6); return { ask: `At ${clockTime(at * 60)} Renata meets the client of ${code}. She thinks that ${NUMBER[left - 1]} buyers are left. ${r.pick(['Ten', 'Fifteen', 'Twenty'])} minutes before, you hear that one more has dropped out.`, right: [`${code}: one buyer is out, ${NUMBER[left - 2]} left. Please read before you go in`, 'The news is in the line. She has it even if she opens nothing.'], wrong: [[`${code}: news about the buyers, please read when you have time`, 'Good news or bad? She may well save it for after the meeting.'], [`${code}: please call me`, 'She can read under the table. She can’t phone.'], [`${code}: buyer list, new version`, 'It sounds like a file to put away.']] }; } },
  { level: 2, make: (r) => { const code = project(r), low = r.step(80, 360, 10), high = low + r.step(20, 60, 10), by = clockTime(r.int(13, 17) * 60); return { ask: `The client of ${code} wants to hear by ${by} what its company could sell for. You and Dana think ${usd(low)} to ${usd(high)}, and Renata has to agree. The last email between you and her was about lunch, and you hit “Reply.”`, right: [`${code}: OK to tell the client ${usd(low)} to ${usd(high)}? Need it by ${by}`, 'A new topic gets a new line. The range and the time are in it.'], wrong: [['Re: Lunch on Friday?', 'She will read that on Friday.'], [`${code}: a question about the price range that we would like to discuss with you`, 'It says that there is a question, and doesn’t ask it.'], [`${usd(low)} to ${usd(high)}`, 'She has several deals. She can’t tell which one, or what you want.']] }; } },
];

/** From finding a name to the second thank-you. Each step can only come after the one before it. */
const COURSE: [text: (r: Rng, sold: string) => Rich, why: Rich][] = [
  [(_, sold) => `You read that her firm worked on the sale of ${sold}, and write down one question about it.`, 'It starts with something she did. The question is why you write to her and to nobody else.'],
  [(r) => r.pick(['You send her a first email of five sentences.', 'You write to her: who you are, why her, and could you have fifteen minutes.']), 'One small request, with a length and two times.'],
  [(r) => r.pick(['She hasn’t answered for a week, so you write two lines in the same thread.', 'A week has passed in silence. You send one short reminder.']), 'One reminder is polite. It has no blame in it.'],
  [(r) => r.pick([`She writes back: “${r.pick(DAYS)} at three?” You say yes within the hour.`, 'She offers you a time, and you take it on the same day.']), 'Answer the same day, and don’t mention the wait.'],
  [(r) => r.pick(['The evening before the call, you put your three questions in order.', 'The night before you talk, you choose the question to ask first.']), 'If the call gets cut short, you will have asked the best one.'],
  [(r) => r.pick(['You thank her for picking up and say who you are, in two sentences.', 'She picks up. You thank her, and tell her that you have three questions.']), 'She can relax. You have a plan for her fifteen minutes.'],
  [(r) => r.pick(['With two minutes left, you ask who else you should talk to.', 'Before you hang up, you ask her for one more name.']), 'One name is how you get the next call.'],
  [(r) => r.pick(['On the evening of the call you thank her in writing for one thing she said.', 'A few hours after the call, you send her three sentences of thanks.']), 'The same day, and with something she really said.'],
  [(r) => r.pick(['The day after the call, you write to the person she named.', 'The next morning you write to her old boss, and say who sent you.']), 'Start with who sent you. Two days is the longest that you should wait.'],
  [(r) => r.pick(['Two months later you tell her what you did with her advice.', 'In the next season you write again, because you have news for her.']), 'Most people never send this one, so you will be remembered for it.'],
];

const MONTHS: [name: string, days: number][] = [['January', 31], ['February', 28], ['March', 31], ['April', 30], ['May', 31], ['June', 30], ['July', 31], ['August', 31], ['September', 30], ['October', 31], ['November', 30], ['December', 31]];
/** A day of a year with 365 days, counted from January 1 as 1, the way people write it: 60 is "March 1". */
function dated(day: number): string {
  let rest = day;
  for (const [name, days] of MONTHS) { if (rest <= days) return `${name} ${rest}`; rest -= days; }
  return dated(rest);
}

/** Things to look at before an email goes, each with what is wrong when it is wrong and what is right when it is right. */
interface Mail { greets: string; to: string; subject: string; attached: string; deadline: number; printer: number; was: number; now: number; said: number; multiple: number; price: number; count: number; pages: number[]; version: number }
interface Flaw { id: string; says: Rich; levels: number[]; spoil(m: Mail, r: Rng): Mail; bad(m: Mail): Rich; fine(m: Mail): Rich }
const cutOf = (m: Mail): number => roundTo(m.was - m.now, 1);
const FLAWS: Flaw[] = [
  { id: 'greets', levels: [1], says: 'It greets the wrong person', spoil: (m, r) => ({ ...m, greets: r.pick(['Dana', 'Hollis', 'Theo']) }), bad: (m) => `It goes to Renata, and it starts with “${m.greets}.” That happens when you write over an older email.`, fine: () => 'It goes to Renata, and it greets Renata.' },
  { id: 'to', levels: [1], says: 'It goes to somebody who must not read it', spoil: (m, r) => ({ ...m, to: `Renata Cruz; ${r.pick(['the buyer’s CFO', 'the buyer’s lawyer', 'a reporter in Dallas'])}` }), bad: (m) => `The “To” line has ${m.to.split('; ')[1]} in it. Email programs like to fill in names. Once it is gone, you can’t get it back.`, fine: () => 'Only Renata is on it, and she is on your team.' },
  { id: 'file', levels: [1, 2], says: 'The file isn’t the one that the text promises', spoil: (m, r) => ({ ...m, attached: r.pick(['Nothing', `Book, version ${m.version - 1}`]) }), bad: (m) => (m.attached === 'Nothing' ? `The text promises version ${m.version}, and nothing is attached.` : `The text promises version ${m.version}, and version ${m.version - 1} is attached.`), fine: (m) => `The text promises version ${m.version}, and that is what is attached.` },
  { id: 'time', levels: [1, 2], says: 'The answer would come too late', spoil: (m, r) => ({ ...m, printer: m.deadline - 60 * r.int(1, 2) }), bad: (m) => `You ask for an answer by ${clockTime(m.deadline)}, and the printer gets the book at ${ended(clockTime(m.printer))}`, fine: (m) => `You need the answer by ${clockTime(m.deadline)}, and the printer gets the book at ${ended(clockTime(m.printer))}` },
  { id: 'cut', levels: [2], says: 'The subject line has a different change in EBITDA than the text', spoil: (m, r) => ({ ...m, said: roundTo(cutOf(m) + r.pick([-0.3, -0.2, 0.2, 0.3, 0.5]), 1) }), bad: (m) => `From ${usd(m.was)} to ${usd(m.now)} is ${usd(cutOf(m))}, and the subject line says ${ended(usd(m.said))}`, fine: (m) => `From ${usd(m.was)} to ${usd(m.now)} is ${usd(cutOf(m))}, as the subject line says.` },
  { id: 'price', levels: [2], says: 'The change in the price is worked out wrong', spoil: (m, r) => ({ ...m, price: roundTo(m.price + r.pick([-1, 1, 2]) * cutOf(m), 1) }), bad: (m) => `${m.multiple} times ${usd(cutOf(m))} is ${usd(cutOf(m) * m.multiple)}, and the text says ${ended(usd(m.price))}`, fine: (m) => `${m.multiple} times ${usd(cutOf(m))} is ${usd(m.price)}, as the text says.` },
  { id: 'pages', levels: [1, 2], says: 'The number of pages doesn’t fit the list of pages', spoil: (m, r) => ({ ...m, count: m.count + r.pick([-1, 1]) }), bad: (m) => `It says ${NUMBER[m.count]} pages, and it lists ${NUMBER[m.pages.length]}. She will ask which of the two is right.`, fine: (m) => `It says ${NUMBER[m.count]} pages, and it lists ${NUMBER[m.pages.length]}.` },
];
/** The email as she would see it. */
const shown = (m: Mail, code: string): Block => ({ type: 'table', rows: [
  ['To', m.to], ['Subject', `${code}: EBITDA cut by ${usd(m.said)}. Need your OK by ${clockTime(m.deadline)}`], ['Attached', m.attached],
  ['Text', `${m.greets}, EBITDA is ${usd(m.now)}, and it was ${usd(m.was)}. At ${m.multiple} times EBITDA, the price falls by ${usd(m.price)}. ${NUMBER[m.count][0].toUpperCase()}${NUMBER[m.count].slice(1)} pages change: ${list(m.pages.map(String))}. They are in version ${m.version}, attached. The book goes to the printer at ${ended(clockTime(m.printer))}`],
] });

export const drills: Drill[] = [
  drill('desk.email/cut', 'What can go?', [1, 2], (rng, level) => {
    if (level === 1) {
      const sold = companyName(rng), who = rng.pick(PEOPLE), cards = deal(rng, first(sold, rng.pick(CITIES)), { stays: 4, goes: rng.int(3, 4) });
      return {
        kind: 'sort', prompt: `You write to ${who}, a banker you have never met, whose firm sold ${sold}. You need one sentence each for who you are, why this banker, what you want, and when. Everything else goes. What stays?`,
        bins: [{ id: 'stays', label: 'Stays' }, { id: 'goes', label: 'Goes' }], cards,
        hints: ['Four of them stay.', 'For each sentence, ask what would be missing without it.'],
        solution: solution('Who you are, why this person, what you want, and when. Four sentences stay.', cardSteps(cards), 'A sentence that could go to anybody can go.', `I say who I am in one line, and why I’m writing to this person: the sale of ${sold}. Then I ask for one small thing and give two days. ${who} reads it on a phone in fifteen seconds, and can answer in one word.`),
        seconds: 60,
      };
    }
    const code = project(rng), v = news(rng), by = clockTime(rng.int(14, 18) * 60), cards = deal(rng, note(v, by, pagesOf(rng, 3)), { stays: 4, goes: rng.int(3, 4) });
    return {
      kind: 'sort', prompt: `The client of ${code} has cut its EBITDA from ${usd(v.was)} to ${usd(v.now)}. You write to Renata, who is in a meeting and reads on her phone. Keep only what she needs to say yes or no. What stays?`,
      bins: [{ id: 'stays', label: 'Stays' }, { id: 'goes', label: 'Goes' }], cards,
      hints: ['Would her answer be different without this sentence?', 'What you need, what changed, what it does to the price, and which pages.'],
      solution: solution('What you need and by when, what changed, what it does to the price, and which pages.', cardSteps(cards), 'Leave out how you found it and how long it took. Say what changed and what you need.', `“I need your OK by ${ended(by)} EBITDA is ${usd(v.now)}, and it was ${usd(v.was)}. At ${v.multiple} times, that takes ${usd(worth(v))} off the price. The new pages are attached.” She can answer that in one word.`),
      seconds: 60,
    };
  }),

  drill('desk.email/price', 'What does it do to the price?', [1, 2], (rng, level) => {
    const code = project(rng), falls = rng.chance(0.7), by = clockTime(rng.int(14, 18) * 60), verb = falls ? 'falls' : 'rises', less = falls ? 'lower' : 'higher';
    if (level === 1) {
      const v = news(rng, falls), sum = `${usd(Math.max(v.was, v.now))} - ${usd(Math.min(v.was, v.now))} = ${usd(change(v))}`;
      return {
        kind: 'number', prompt: `The client of ${code} has sent new results. EBITDA is ${usd(v.now)}, and it was ${usd(v.was)}. The book for the client’s board values the company at ${v.multiple} times EBITDA. You owe Renata two lines, with the number that she will be asked for. By how much does the price change?`,
        fields: [
          blank('ebitda', `EBITDA ${verb} by`, change(v), 'usdm', { decimals: 1 }),
          blank('price', `The price ${verb} by`, worth(v), 'usdm', { decimals: 1, traps: [trap(change(v), `That is the change in EBITDA. The price is ${v.multiple} times EBITDA, so it moves by ${v.multiple} times as much.`), trap(v.now * v.multiple, 'That is the whole new price. She asked by how much it changes.')] }),
        ],
        hints: ['First the change in EBITDA.', `Every dollar of EBITDA is ${v.multiple} dollars of price.`],
        solution: solution(`The price ${verb} by ${ended(usd(worth(v)))}`, [step('The change in EBITDA.', sum), step('Times the multiple.', `${v.multiple} * ${usd(change(v))} = ${usd(worth(v))}`), step(`In the subject line: “${code}: EBITDA ${falls ? 'cut' : 'up'} by ${usd(change(v))}. Need your OK by ${by}”`)], 'A changed number goes out together with what it does to the answer.', `“EBITDA is ${usd(v.now)}, and it was ${usd(v.was)}. At ${v.multiple} times, that makes the price ${usd(worth(v))} ${less}. I need your OK by ${ended(by).replace(/\.$/, '')}.”`),
        seconds: 50,
      };
    }
    const v = draw(rng, (r) => ({ ...news(r, falls), shares: r.step(5, 40, 5), debt: r.step(10, 60, 5) }), (x) => { const each = worth(x) / x.shares, before = (x.was * x.multiple - x.debt) / x.shares; return whole(each * 100, before * 100) && each >= 0.1 && before >= 4; });
    const each = roundTo(worth(v) / v.shares, 2), after = roundTo((v.now * v.multiple - v.debt) / v.shares, 2);
    return {
      kind: 'number', prompt: `The client of ${code} has sent new results. EBITDA is ${usd(v.now)}, and it was ${usd(v.was)}. The book takes ${v.multiple} times EBITDA, less ${usd(v.debt)} of net debt, and divides by ${v.shares} million shares. The board only looks at the price per share. What do you write?`,
      fields: [
        blank('price', `Value of the whole company ${verb} by`, worth(v), 'usdm', { decimals: 1, traps: [trap(change(v), 'That is the change in EBITDA. Multiply it.')] }),
        blank('each', `The price per share ${verb} by`, each, 'ps', { decimals: 2, traps: [trap(change(v) / v.shares, 'You divided the change in EBITDA by the shares. The multiple is missing.'), trap(Math.abs(worth(v) - v.debt) / v.shares, 'Net debt is the same before and after, so it drops out of the change.')] }),
        blank('after', 'New price per share', after, 'ps', { decimals: 2, traps: [trap((v.now * v.multiple) / v.shares, `That leaves out the ${usd(v.debt)} of net debt.`)] }),
      ],
      hints: ['Net debt hasn’t moved. The whole change goes to the shareholders.', `Multiply the change in EBITDA by ${v.multiple}, then divide by ${v.shares}.`],
      solution: solution(`The price per share ${verb} by ${ps(each)}, to ${ps(after)}.`, [
        step('What the change in EBITDA does to the whole company.', `${v.multiple} * ${usd(change(v))} = ${usd(worth(v))}`), step('Net debt is the same as before, so all of it lands on the shares.', `${usd(worth(v))} / ${v.shares}m = ${ps(each)}`),
        step('The new price, from the top.', `(${v.multiple} * ${usd(v.now)} - ${usd(v.debt)}) / ${v.shares}m = ${ps(after)}`),
      ], 'Give the change in the number that the reader uses.', `“EBITDA is ${usd(v.now)}, and it was ${usd(v.was)}. That makes the price per share ${ps(each)} ${less}, so it is now ${ps(after)}. OK to send by ${by}?”`),
      seconds: 85,
    };
  }),

  drill('desk.email/subject', 'Which subject line?', [1, 2], (rng, level) => {
    const s = rng.pick(SUBJECTS.filter((m) => m.level === level)).make(rng, companyName(rng));
    return {
      kind: 'choice', prompt: `${s.ask} Which subject line?`, options: options(s.right[0], s.right[1], s.wrong),
      hints: ['Pretend that the reader sees the subject line and nothing else.', 'What is it about, and what does the reader have to do?'],
      solution: solution(`“${ended(s.right[0])}”`, [step(s.right[1]), ...s.wrong.map(([text, why]) => step(`**“${text}”** ${why}`))], 'The news and the request go into the subject line. The text is for whoever wants more.', `“${ended(s.right[0])}” ${s.right[1]}`),
      seconds: 35,
    };
  }),

  drill('desk.email/order', 'What comes first?', [1, 2], (rng, level) => {
    if (level === 1) {
      const sold = companyName(rng), kept = rng.some(COURSE.map((_, i) => i), 6).sort((x, y) => x - y), items = kept.map((i) => COURSE[i][0](rng, sold));
      return {
        kind: 'order', prompt: `One banker, from the day you find her name to the day she remembers yours. Her firm worked on the sale of ${sold}. Put the six steps in order.`, first: 'First', last: 'Last',
        items, hints: ['Which of them are before the call, and which are after it?', 'She has to know who you are before she can offer you a time. She has to help you before you can thank her.'],
        solution: solution('Find a reason to write, write, remind her once, talk, thank her the same day, and come back with news.', kept.map((i, k) => step(`**${items[k]}** ${COURSE[i][1]}`)), 'Each step is small and has a date. None of them asks for a job.', 'I start from a deal she worked on, and ask for fifteen minutes. If I hear nothing for a week, I remind her once. On the call I ask my three questions and one name. I thank her the same evening, and two months later I tell her what I did with it.'),
        seconds: 60,
      };
    }
    const code = project(rng), v = news(rng), at = rng.int(14, 17), reason = rng.pick(REASONS), pages = pagesOf(rng, 3), by = clockTime(at * 60), printer = clockTime((at + 1) * 60);
    const items: Rich[] = [
      rng.pick([`Could you OK the new pages by ${by}?`, `OK to send the new pages at ${by}?`]),
      rng.pick([`EBITDA is ${usd(v.now)}. It was ${usd(v.was)}.`, `EBITDA goes from ${usd(v.was)} to ${usd(v.now)}, because ${reason}.`]),
      rng.pick([`At ${v.multiple} times EBITDA, that takes ${usd(worth(v))} off the price.`, `The price drops by ${usd(worth(v))}, at ${v.multiple} times EBITDA.`]),
      rng.pick([`It is on pages ${list(pages.map(String))}, attached.`, `Pages ${list(pages.map(String))} are new, and they are attached.`]),
      rng.pick([`Once you say yes, the book goes to the printer, at ${ended(printer)}`, `If it is a yes, the printer has the book at ${ended(printer)}`]),
    ];
    const WHY: Rich[] = ['What you need from her, and by when. If she reads one line, it is this one.', 'What changed, with both numbers.', 'What it does to the price. Any client would ask that next.', 'Where she can check it.', 'What happens after her yes. She can stop reading before it.'];
    return {
      kind: 'order', prompt: `The client of ${code} has changed its results, and you write to Renata. At Brandt & Cruz, a note to a VP goes like this: what you need, what changed, what that does to the price, where she can see it, and what happens next. Put the sentences in that order.`, first: 'Top', last: 'Bottom',
      items, hints: ['Look for the question first.', 'She may stop after any line. After each one she should know the most important thing you haven’t said yet.'],
      solution: solution('The request, the change, the price, the pages, and what comes next.', items.map((x, k) => step(`**${x}** ${WHY[k]}`)), 'The most important line goes on top, because it may be the only one that is read.', `“${items.join(' ')}”`),
      seconds: 60,
    };
  }),

  drill('desk.email/again', 'Do you write today?', [1, 2], (rng, level) => {
    const today = rng.int(level === 1 ? 60 : 95, 340), names = rng.some(PEOPLE, 6), on = (days: number) => dated(today - days);
    type Line = (who: string) => [text: string, bin: 'write' | 'wait' | 'stop', why: string];
    /** Written so many days ago, with a reminder so many days ago or none. */
    const mail = (who: string, wrote: number, reminder?: number): string => (reminder === undefined ? `You wrote to ${who} on ${on(wrote)}. No answer.` : `You wrote to ${who} on ${on(wrote)} and sent a reminder on ${on(reminder)}. No answer.`);
    const late: Line = (who) => { const d = rng.int(7, 11); return [mail(who, d), 'write', `That is ${d} days ago, and there has been no reminder yet. Two lines, in the same thread.`]; };
    const early: Line = (who) => { const d = rng.int(2, 5); return [mail(who, d), 'wait', `That is only ${d} days ago. The reminder is due on ${on(d - 7)}.`]; };
    const reminded: Line = (who) => { const d = rng.int(2, 5); return [mail(who, d + rng.int(7, 9), d), 'wait', `The reminder is ${d} days old. Give it until ${on(d - 7)}.`]; };
    const silent: Line = (who) => { const d = rng.int(8, 25); return [mail(who, d + rng.int(7, 9), d), 'stop', `The reminder is ${d} days old. A third email would be too many, so spend the time on a new name.`]; };
    const talked: Line = (who) => [rng.pick([`You talked to ${who} this morning, for fifteen minutes.`, `The call with ${who} was today at noon, and it went well.`]), 'write', 'Say thank you today, for one thing you heard on the call.'];
    const offers: Line = (who) => [rng.pick([`${who} wrote back an hour ago: “Sorry, crazy month. Tuesday at three?”`, `${who} wrote back at lunch: “Happy to talk. When are you free?”`]), 'write', 'Answer the same day, and don’t mention the wait.'];
    const helped: Line = (who) => { const d = rng.int(64, 85); return [`You talked to ${who} on ${on(d)}, and said thank you that evening. You have followed the advice.`, 'write', 'That is more than two months ago, and you have news. Two lines are enough.']; };
    const fresh: Line = (who) => { const d = rng.int(9, 40); return [`You talked to ${who} on ${on(d)}, and said thank you that evening.`, 'wait', `That is ${d} days ago. Write again after two months, when you can say what you did with the advice.`]; };
    const lines = rng.shuffle([late, rng.pick([talked, offers]), silent, ...(level === 1 ? [early, rng.pick([early, reminded]), silent] : [helped, fresh, reminded])]);
    const cards = lines.map((line, i) => { const [text, bin, why] = line(names[i]); return { text, bin, why }; });
    return {
      kind: 'sort', prompt: `It is ${dated(today)}. Your rule for writing to bankers: you answer them, and thank them, on the same day. If somebody doesn’t answer, you send one reminder after seven days. After seven more days without an answer, you move on to somebody else.${level === 2 ? ' Whoever has helped you hears from you again after two months.' : ''} Go through your list.`,
      bins: [{ id: 'write', label: 'Write today' }, { id: 'wait', label: 'Not yet' }, { id: 'stop', label: 'Move on' }], cards,
      hints: ['For each name, count the days since the last email.', `Seven days ago was ${dated(today - 7)}.`],
      solution: solution('Count the days since the last email, and look at whether the one reminder has gone.', cardSteps(cards), 'Write the next date beside the name when you send an email. Then you don’t have to decide it when you feel ignored.', `Seven days ago was ${dated(today - 7)}. If I wrote on that day or before and heard nothing, I send one reminder. If the reminder is that old already, I move on to somebody else. Answers and thank-yous go out the same day.`),
      seconds: 80,
    };
  }),

  drill('desk.email/before', 'What do you fix before it goes?', [1, 2], (rng, level) => {
    const code = project(rng), v = news(rng), deadline = rng.int(14, 17) * 60, pages = pagesOf(rng, rng.int(3, 4));
    const good: Mail = { greets: 'Renata', to: 'Renata Cruz', subject: '', attached: '', deadline, printer: deadline + 60 * rng.int(1, 2), was: v.was, now: v.now, said: change(v), multiple: v.multiple, price: worth(v), count: pages.length, pages, version: rng.int(5, 14) };
    good.attached = `Book, version ${good.version}`;
    const flaw = rng.pick(FLAWS.filter((f) => f.levels.includes(level))), mail = flaw.spoil(good, rng), others = rng.some(FLAWS.filter((f) => f !== flaw && (level === 1 || f.levels.includes(2))), 3);
    return {
      kind: 'choice', prompt: `You are about to send this note about ${code} to Renata. One thing in it is wrong. Which?`, show: [shown(mail, code)],
      options: options(flaw.says, flaw.bad(mail), others.map((f): [Rich, Rich] => [f.says, f.fine(mail)])),
      hints: ['Go through it line by line: names, file, times, numbers.', level === 1 ? 'Compare each thing that the text promises with what is there.' : 'Work out the two changes yourself, and count the pages.'],
      solution: solution(ended(flaw.says), [step(flaw.bad(mail)), ...others.map((f) => step(f.fine(mail)))], 'Before you hit “Send”: read the names, open the file, and check every number and every time against the others.', `${ended(flaw.says)} ${flaw.bad(mail)} So I read the “To” line, open the file and check the numbers every time. It takes a minute, and I can’t call an email back.`),
      seconds: level === 1 ? 50 : 70,
    };
  }),

  drill('desk.email/say', 'Say it in half a minute', [1, 2], (rng, level) => {
    if (level === 1) {
      const sold = companyName(rng), who = rng.pick(PEOPLE), city = rng.pick(CITIES), when = free(rng), buyer = rng.pick(['one of its suppliers', 'its biggest customer', 'a competitor from another state', 'an investment firm']), year = rng.pick(['sophomore', 'junior']), field = rng.pick(['finance', 'accounting', 'economics']);
      return {
        kind: 'recall', prompt: `You want to talk to ${who}, a banker you have never met. Say the email out loud, the way you would send it. It has to fit on a phone.`,
        show: [facts([fact('You are', `${an(year)} in ${city}`), fact('You study', field), fact(`${who}’s firm sold`, sold), fact('The buyer was', buyer), fact('You are free', when)])],
        points: [
          { id: 'who', text: 'Say who you are, in one sentence.', must: true }, { id: 'why', text: `Say why you write to ${who}: the sale of ${sold}, and what you want to know about it.`, must: true },
          { id: 'ask', text: 'Ask for one small thing, a call, and say how long it takes.', must: true }, { id: 'when', text: 'Offer times, so that one word is enough for an answer.' }, { id: 'less', text: 'Leave out the resume, your grades and any request for a job.' },
        ],
        talk: 25,
        follow: [
          { ask: `${who} writes back: “Sure, call me now.”`, answer: 'Call now. Your three questions were on paper before the email went out.' },
          { ask: 'A week goes by, and there is no answer.', answer: 'Two lines in the same thread, with no blame in them: “I know it’s a busy time, so I’m putting this back at the top.” After that, write to somebody else.' },
          { ask: 'Why don’t you attach your resume?', answer: 'It makes a first email look like an application, and nobody can say yes to that by hitting “Reply.” Some people attach it anyway. Keep it ready for the moment they ask.' },
        ],
        hints: ['Who you are, why this banker, what you want, when.', `Start with “${who}, I’m ${an(year)} studying ${field} in ${city}.”`],
        solution: solution('Who you are, why this person, one small request, and two days.', [step('Four sentences and a thank-you. Read out loud, that is about 25 seconds.'), step('The sentence about the sale matters most. It could not have gone to anybody else.')], 'Ask a stranger for fifteen minutes, never for a job.', `“${who}, I’m ${an(year)} studying ${field} in ${city}, and I’d like to do the work you do. I read about the sale of ${sold}, and I’d like to know why ${buyer} bought it. Could I ask you about that in a fifteen-minute call next week? I’m free ${when}. Thank you for reading this.”`),
        seconds: 75,
      };
    }
    const code = project(rng), v = news(rng), at = rng.int(15, 18), printer = clockTime(at * 60), by = clockTime((at - 1) * 60), reason = rng.pick(REASONS), pages = list(pagesOf(rng, 3).map(String));
    return {
      kind: 'recall', prompt: `Renata calls from the back of a car: “I saw your email about ${code}. You have thirty seconds. What happened, and what do you want from me?” Answer out loud.`,
      show: [facts([fact('EBITDA before', v.was, 'usdm', 1), fact('EBITDA now', v.now, 'usdm', 1), fact('Why', reason), fact('The book uses', `${v.multiple} times EBITDA`), fact('Pages that change', pages), fact('The printer gets the book at', printer)])],
      points: [
        { id: 'what', text: `EBITDA is ${usd(v.now)}, and it was ${usd(v.was)}.`, must: true }, { id: 'price', text: `That takes ${usd(worth(v))} off the price, at ${v.multiple} times.`, must: true },
        { id: 'ask', text: `Ask for her OK, with a time that is before ${ended(printer)}`, must: true }, { id: 'why', text: `Say why in a few words: ${reason}.` }, { id: 'pages', text: `Say which pages change: ${pages}.` },
      ],
      talk: 25,
      follow: [
        { ask: 'Are you sure about the new number?', answer: 'Say what you have checked and what you haven’t. “It matches the client’s new file, and Dana has looked at it. I haven’t seen the papers behind it.”' },
        { ask: `And if I can’t decide before ${printer}?`, answer: 'Then nothing goes to the printer, because the old book is wrong. You ask the printer for a later time, and tell whoever is waiting when they will have it.' },
        { ask: 'What do we tell the client?', answer: `Ask her how she wants to put it. To the client it is a question: “Can you confirm that EBITDA is ${usd(change(v))} lower than in your first file?”` },
      ],
      hints: ['What changed, what it does to the price, and what you need by when.', `${v.multiple} times ${usd(change(v))}.`],
      solution: solution(`EBITDA is down by ${usd(change(v))}, the price by ${usd(worth(v))}, and you need her OK by ${ended(by)}`, [
        step('The change in EBITDA.', `${usd(v.was)} - ${usd(v.now)} = ${usd(change(v))}`), step('What that does to the price.', `${v.multiple} * ${usd(change(v))} = ${usd(worth(v))}`), step(`The printer gets the book at ${ended(printer)} Ask for her answer an hour earlier, so that you can still put in what she says.`),
      ], 'Lead with the result. How you found it can wait until she asks.', `“EBITDA is ${usd(v.now)}, and it was ${usd(v.was)}, because ${reason}. At ${v.multiple} times, that takes ${usd(worth(v))} off the price. Pages ${pages} change, and you have them. Can I have your OK by ${by}?”`),
      seconds: 75,
    };
  }),
];
