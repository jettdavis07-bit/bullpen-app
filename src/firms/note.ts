/** A thank-you note to copy. It says one thing the other person said, because that is the line people remember. */
import { daysBetween, longDay, weekday, type Day } from '~/core/time';
import type { Meeting } from './ask';

export interface NoteParts { to: string; from: string; /** The day they talked. */ day: Day; today: Day; meeting: Meeting; /** Finishes "What you said about ...". */ said: string; /** Finishes "I am going to ...". */ will: string; /** Which of the versions. */ way: number }

export const WAYS = 3;
const BLANK = '[one thing they said]';
const tidy = (s: string): string => s.replace(/\s+/g, ' ').trim().replace(/[.!,;:\s]+$/, '');
const whenSaid = (day: Day, today: Day): string => { const n = daysBetween(day, today); return n <= 0 ? 'today' : n === 1 ? 'yesterday' : n < 7 ? `on ${weekday(day)}` : `on ${longDay(day).split(', ')[1]}`; };

export function thanks(p: NoteParts): string {
  const first = p.to.trim().split(/\s+/)[0] || '[name]', when = whenSaid(p.day, p.today), said = tidy(p.said).replace(/^(about|what you said about) /i, '') || BLANK, will = tidy(p.will).replace(/^(i am|i['’]m) going to /i, '').replace(/^(i will|i['’]ll|to) /i, ''), way = ((p.way % WAYS) + WAYS) % WAYS;
  const open = [`Thank you for taking the time to talk with me ${when}.`, `It was good to talk with you ${when}. Thank you for the time.`, `Thank you for the conversation ${when}, and for answering my questions so openly.`][way];
  const middle = [`What you said about ${said} stayed with me.`, `I keep coming back to what you said about ${said}.`, `I wrote down what you said about ${said}, because nobody had put it to me that way.`][way];
  const close = p.meeting === 'interview'
    ? ['I left more interested in the job than I was when I arrived. If there is anything else I can send you, please let me know.', 'The conversation made me want to do this work with your team. If anything else would help, I am easy to reach.', 'I would be glad to work with you and the team. Please let me know if there is anything else you need from me.'][way]
    : ['I would like to stay in touch, and I will let you know how my applications go.', 'If it is all right with you, I will write again when I have news.', 'I hope we can talk again. If there is ever something I can help with, please ask.'][way];
  return `Hi ${first},\n\n${open} ${middle}${will ? ` I am going to ${will}.` : ''}\n\n${close}\n\nBest,\n${p.from.trim() || '[your name]'}`;
}
/** What is still in brackets, to point out before it is copied. */
export const blanks = (note: string): string[] => note.match(/\[[^\]]+\]/g) ?? [];
