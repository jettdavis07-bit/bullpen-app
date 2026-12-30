/**
 * What is true about Brandt & Cruz, the made-up bank, so that everybody who works there gives the same answer.
 * Interviewers answer a candidate's questions from here, and the deal simulator reads the same facts.
 */
import { FIRM } from '~/core/cast';
import type { CastId } from '~/core/exercise';

/** The facts as numbers. Counts add up: 6 + 4 + 6 + 8 + 10 bankers, and 12 people who are not bankers. */
export const HOUSE = {
  name: FIRM,
  city: 'Houston',
  started: 1998,
  founders: ['Hollis Brandt', 'Tomas Cruz'],
  people: 46,
  bankers: 34,
  titles: { 'managing directors': 6, directors: 4, 'vice presidents': 6, associates: 8, analysts: 10 },
  dealsAYear: 15,
  /** Value of a typical deal, in millions. */
  dealSize: [50, 500],
  /** Share of the deals that are sales of private companies, and share that are in oil and gas. */
  sales: 0.67,
  energy: 0.6,
  liveDealsPerAnalyst: [2, 3],
  weekHours: [60, 70],
  busyWeekHours: 80,
  summerClass: 4,
  summerWeeks: 10,
  /** Over the last three summers. */
  cameBack: { summers: 3, came: 12, offered: 9 },
} as const;

/** The same facts in words, for a prompt. */
export const ABOUT = `${FIRM} is a made-up investment bank in Houston, started in 1998 by Hollis Brandt and Tomas Cruz. Tomas has retired; Renata Cruz is his niece. 46 people on one floor downtown, 34 of them bankers: 6 managing directors, 4 directors, 6 vice presidents, 8 associates, 10 analysts. It only gives advice: no lending, no trading, no research. About 15 deals close in a normal year, most worth $50m to $500m. Two in three are sales of private companies, many family-owned; the rest is advising buyers and raising money. About 60% is oil and gas, the rest industrial and business services. Analysts work for everyone in their first year, on two or three live deals and a pitch or two, in teams of four. A normal week is 60 to 70 hours, 80 or more when a deal is signing. Saturdays are kept free unless something is signing. Everyone is in the office five days. Four summer analysts come for ten weeks; over three summers 12 came and 9 were asked back. Training is two weeks on old deals. In 2020 only five deals closed: bonuses were cut and nobody was let go. After a superday the four interviewers decide the same evening and call within two days.`;

/** What the person asked about, and what each of the four would honestly say. */
export interface Honest { topic: string; asks: RegExp; says: Record<CastId, string> }

export const ANSWERS: readonly Honest[] = [
  {
    topic: 'hours', asks: /\bhours?\b|\bweekends?\b|\bhow late\b|work[- ]life|\bbalance\b|\bsleep\b|burn(ed|t)?[- ]?out|all[- ]?nighter|\bsaturdays?\b/i,
    says: {
      theo: 'Most weeks I’m here 60 to 70 hours. The week we signed my last deal was closer to 85. Saturdays are usually mine, and Sunday evening usually is not. What wears people down is never knowing when you’ll finish, so I tell my friends "maybe" a lot.',
      dana: 'Sixty to seventy hours in a normal week. Eighty or more when something is signing. I keep a count, because people remember the bad weeks and forget the others. If you are here at midnight for something that could have waited, tell me, because that is a mistake we made.',
      renata: 'Long. Sixty to seventy, and more when a deal is live. We protect Saturdays, and we mean it about nine weeks in ten. If you need a job that ends at six, this one will make you unhappy, and it’s better to know that now.',
      hollis: 'Long enough that you should ask yourself whether you like the work. A deal does not care what day it is. We do keep Saturdays clear when we can, because I have seen what happens to people when a firm does not.',
    },
  },
  {
    topic: 'staffing', asks: /\bstaff(ed|ing)?\b|\bassign(ed|s)?\b|\bgeneralist|\bgroups?\b|how many deals|\bteams?\b|who (would|will|do) (i|you) work (with|for)/i,
    says: {
      theo: 'There’s a meeting every Monday at 8:30 where one of the directors goes through who is on what. First-years work for everybody. I’m on two live deals and a pitch right now, which is about normal.',
      dana: 'Every deal has four people: a managing director or a director, a vice president, an associate and one analyst. One analyst means the model is yours and so are its mistakes. You would be on two or three live deals and a pitch or two.',
      renata: 'You work for everyone in your first year. After that we ask what you want, and what you want counts about as much as what we need. Teams are small, so by your third month you’ll be on calls with the client.',
      hollis: 'Small teams. One analyst on each deal, so nobody hides and nobody is wasted. I like to have the analyst in the room when we meet the family that owns the company. You cannot learn that from a spreadsheet.',
    },
  },
  {
    topic: 'training', asks: /\btrain(ing|ed)?\b|\bmentor|\blearn(ing)? curve\b|\bteach\b|\bonboard|how (do|did|would) (you|i|analysts|people) learn/i,
    says: {
      theo: 'Two weeks at the start, rebuilding models from old deals with the answers taken out. After that you learn by doing it and getting it back covered in red. Every new analyst has a second-year sitting next to them. That was a good idea, and the person next to me was very patient.',
      dana: 'Two weeks of classes, then the desk. We do not have a training department, so most of what you learn is from the comments on your pages. Read them, ask about the ones you do not understand, and do not make the same mistake twice.',
      renata: 'Two weeks, then real work. A big bank will train you for longer and more formally. Here you see the whole deal sooner. Pick the one you would rather have.',
      hollis: 'We teach you the arithmetic in two weeks. The rest you learn by sitting in on calls, so I tell the analysts to dial in even when nobody needs them to. Most of what I know, I overheard.',
    },
  },
  {
    topic: 'class', asks: /\bclass\b|\binterns?\b|\binternship\b|summer analysts?\b|\breturn offer|\bconver(t|sion)|come back|full[- ]time offer|how many (analysts|people|bankers)|how big|\bsize of\b/i,
    says: {
      theo: 'Four summer analysts, ten weeks. I was one of them. You get one live deal and one pitch. Over the last three summers twelve people came and nine were asked back, so most, and not everyone.',
      dana: 'Four in the summer class and five in each full-time class. Nine of the last twelve summer analysts got an offer to return. The three who did not were smart. They kept sending work they had not checked.',
      renata: 'Four of you for ten weeks. We take people we would be glad to hire, so there’s no quota that has to fail. Last three summers, nine of twelve were asked back.',
      hollis: 'We are 46 people on one floor, and 34 of us are bankers. Four summer analysts a year. I have lunch with each of them alone, once, and I ask them what we should change. Some of the best ideas we have had came out of that.',
    },
  },
  {
    topic: 'deals', asks: /\bdeals?\b|\btransactions?\b|sell[- ]side|buy[- ]side|\bworking on\b|worked on|\bproject\b|\bsectors?\b|\bindustr(y|ies)\b/i,
    says: {
      theo: 'Mostly we sell private companies for the people who own them. My first one was a family business that serviced pumps in West Texas. I can’t tell you what is live, but I can say that about six in ten are oil and gas and the rest are ordinary industrial and service companies.',
      dana: 'About fifteen a year close. Two in three are sales of private companies, usually worth between $50m and $500m. The numbers are often a mess when they arrive, and cleaning them up is a large part of the job. I enjoy that more than I should admit.',
      renata: 'Sales of private companies, mostly. We also advise buyers and raise money. My last one fell apart two days before signing, and we put it back together with a different buyer six weeks later. You learn more from those.',
      hollis: 'The one I think about is the first. It was a compression company outside Midland, run by two brothers who had not spoken in a year. We got them a good price, and we got them to sit at the same table. The second part was harder.',
    },
  },
  {
    topic: 'day', asks: /\btypical (day|week)\b|day[- ]to[- ]day|\bdaily\b|average (day|week)|what (would|will) i (be doing|do|work on)|responsibilit|what (do|does) (an )?(analysts?|interns?) (actually |really )?do/i,
    says: {
      theo: 'I get in around nine and answer emails about whatever we sent the night before. Afternoons are calls and changes to the model or the slides. The senior people finish their meetings around five or six and send comments, so the busiest part of my day is often seven to eleven at night.',
      dana: 'You would keep the model and the backup, draft pages, check numbers against their source, and run the list of what buyers have asked for. It is careful work. The pages that go to the client have your numbers on them, which most people find either exciting or frightening. Both are fine.',
      renata: 'Spreadsheets, slides, calls, and a list of forty small things that all have to be right. The interesting part is that you hear everything. Nobody is going to send you out of the room.',
      hollis: 'An analyst knows the facts of the company better than anyone in the building. When a buyer asks me a question I cannot answer, I look at the analyst. That is the job.',
    },
  },
  {
    topic: 'history', asks: /\bfounded\b|\bfounders?\b|\bstarted (the|this)\b|\bhistory\b|how (did|was) (the|this) (firm|bank|company)|how did you (start|begin)|\btomas\b|who is cruz|your (uncle|family)/i,
    says: {
      theo: 'Hollis and Tomas Cruz started it in 1998 with one client. Tomas is retired now. Renata is his niece, and people ask about that, so I’ll say it: she is the one I’d want on a hard deal.',
      dana: 'It started in 1998 with two people. It has grown slowly and on purpose. There are 46 of us now. We only give advice: no lending and no trading, so nobody here has a loan to sell you.',
      renata: 'My uncle started it with Hollis in 1998. He wouldn’t interview me until I had worked somewhere else, so I spent six years at a bigger bank first. He was right, and he has never let me forget it.',
      hollis: 'Tomas Cruz and I opened in the fall of 1998. That December oil averaged a little over eleven dollars a barrel, and our one client stopped returning calls. We learned what a slow year is before we learned what a good one is. I recommend the order.',
    },
  },
  {
    topic: 'why here', asks: /\bculture\b|why (did you|do you)( \w+)? (join|choose|chose|pick|come|stay|work)|(like|enjoy|love)( \w+){0,3} (most|best|about)|favou?rite (part|thing)|what (keeps|brought) you|your (path|background|story)|get into banking/i,
    says: {
      theo: 'I went to a school that no bank visited, sent about ninety emails and got eleven calls. This was the only place where the person on the phone had read what I wrote. I stayed because people here say it when you did something right, and they say it when you did not.',
      dana: 'I was an auditor for two years before this. I was tired of checking numbers after everyone had already made their decision. Here the checking happens first. I like that people will change their mind when you show them the page.',
      renata: 'I came from a bigger bank, where I knew one step of forty deals. Here I know all the steps of a few. It’s quieter than people expect and more direct than people expect. If you’re wrong, someone tells you, and then we go to lunch.',
      hollis: 'I like the people who own companies. Most of them have built one thing in their lives, and they sell it once. Being the person they trust with that is a good way to spend forty years. The firm is the size it is because that does not work at three hundred people.',
    },
  },
  {
    topic: 'hard part', asks: /\b(least|worst|hardest|toughest|difficult|dislike|challeng\w*|frustrat\w*)\b|\bsurpris(ed|ing)\b|wish you (had |'d )?known|\bdownsides?\b|don't (you )?like|what would you change/i,
    says: {
      theo: 'The waiting. You finish something at eight, and then you wait for comments until eleven. Also, my first three months I felt slow at everything. Nobody told me that was normal, so I’m telling you.',
      dana: 'Work that turns out not to matter. You will build pages that get cut an hour before the meeting. I have not found a way to stop that. I have found that checking them properly anyway is what makes people trust you with the ones that count.',
      renata: 'Deals die. You can do everything right for five months, and then the buyer changes their mind. In 2020 we closed five all year. Bonuses were cut and nobody was let go. You need to be able to do good work without knowing whether it will pay off.',
      hollis: 'Telling a man that the company he spent his life on is worth less than he thinks. It never gets easy, and I would worry about anyone who found it easy.',
    },
  },
  {
    topic: 'good analyst', asks: /\b(separates?|distinguish\w*|stands? out|successful|succeed|excel|qualit(y|ies)|look(ing)? for|traits?|skills?)\b|(good|great|best|top|strong) (analysts?|interns?)|do well/i,
    says: {
      theo: 'They write things down, and they say early when they’re stuck. The best summer analyst I’ve seen asked me one good question a day with three things already tried. It’s hard to be annoyed by that person.',
      dana: 'They check their own work before I do. It sounds small. If I find one wrong number, I have to check all of them, and that costs both of us the evening.',
      renata: 'They know what they don’t know, and they say it fast. Then they come back with an answer without being asked twice. I can teach the rest.',
      hollis: 'Curiosity about the business itself. Anyone can learn to build the model. The good ones ask why the customer pays, and who else he could call. I also notice who thanks the receptionist.',
    },
  },
  {
    topic: 'afterwards', asks: /\bexit\b|after (the )?(two|2) years|after (this|the program|banking)|private equity|\bpromot(ed|ion)|career path|where do (analysts|people) go|\bstay (on|here)\b|business school|long[- ]term/i,
    says: {
      theo: 'It’s a two-year program. Of the last ten who finished, four went to private equity or an energy company, three stayed as associates, two went to business school, and one teaches high school math and seems very happy. I haven’t decided yet.',
      dana: 'Three of the last ten analysts stayed on as associates. Four went to private equity or to a company, two to business school, one left finance. Nobody here will be offended if you ask for help with the next thing. Ask early and be straight about it.',
      renata: 'Some leave, some stay. If you spend this summer planning the exit, it will show in the work. Do the work well for two years, and I’ll make the call for you myself.',
      hollis: 'People go to private equity, to companies, to business school. Three clients of ours were once analysts here. I have never regretted treating someone well on the way out.',
    },
  },
  {
    topic: 'energy', asks: /\bener?gy\b|\boil\b|\bgas\b|\brenewables?\b|\btransition\b|\bpetroleum\b|\bhouston\b/i,
    says: {
      theo: 'About six deals in ten are oil and gas. I didn’t know what a wellhead was when I started, and nobody minded. Learn how a producer makes money and what makes a well slow down over time, and you’ll follow most conversations.',
      dana: 'Roughly 60% of what we do. The numbers have their own habits: reserves, decline, price per barrel. They are learnable in a few weeks. Anyone who tells you where the oil price will be next year is guessing, and I would mark it as a guess.',
      renata: 'It’s most of what we do, and it’s why we’re in Houston. I don’t make price calls. What I want from an analyst is what happens to this company if the price drops by a third, and whether it can still pay its lenders.',
      hollis: 'I started in 1986, the year the oil price was cut in half, so I am hard to surprise. The price goes up and down. The people who last are the ones who borrowed as if it would go down. That has been true for my whole career.',
    },
  },
  {
    topic: 'clients', asks: /\bclients?\b|\bcompet(e|ition|itors?|ing)\b|win (business|deals|mandates)|(bigger|larger|big|bulge) (bank|bracket|firm)s?|\bboutique\b|\bsmall(er)? (bank|firm)|sets? (you|this|the) (firm |bank )?apart|\bdifferent\b/i,
    says: {
      theo: 'Our clients are mostly people who own the company they run. A big bank would give them its third team. Here the person who pitched is the person who picks up the phone, and usually I’m on the line too.',
      dana: 'We do not lend, so we do not win deals by offering loans. We win them because someone we worked for told someone else. That makes one bad piece of work expensive, which is why I read every page.',
      renata: 'A larger bank has more names on the door and more products. We have fewer clients and we know them better. For a company worth $200m, we’re often the better choice. For one worth $20bn, we’re not, and I tell them so.',
      hollis: 'Mostly from people we have already helped. A man sold his company through us in 2004, and since then he has sent us three of his friends. You cannot hurry that, and you can lose it in an afternoon.',
    },
  },
  {
    topic: 'feedback', asks: /\bfeedback\b|\breviews?\b|\bevaluat|\bperformance\b|how (would|will|do) i know/i,
    says: {
      theo: 'There’s a written review twice a year. In between, you have to ask. I ask on Friday afternoons, when people are kinder, and I ask about one thing at a time.',
      dana: 'You will get it on the page, in red, usually the same day. If a page comes back with nothing on it, it was good. I am trying to remember to say so out loud as well.',
      renata: 'From me, right away. There’s also a written review twice a year, for people who like it on paper. If I stop giving you comments, come and find me, because that’s the bad sign.',
      hollis: 'We sit down twice a year and write it out properly. I tell people the one thing to work on. Nobody has ever fixed six things at once.',
    },
  },
  {
    topic: 'next steps', asks: /next steps?|\bhear (back|from)\b|\btimeline\b|\bdecision\b|what happens (next|now|after)|\bprocess from here/i,
    says: {
      theo: 'I write up my notes today and talk to Dana. If it goes forward, the next thing is a day here with four of us. Either way someone calls you within two days. It might be me.',
      dana: 'I write notes tonight. After a full day of interviews, the four of us decide the same evening and call within two days. If the answer is no, you will still get the call, and you can ask why.',
      renata: 'We decide quickly. If you’ve done the full day, it’s the same evening, and someone calls within two days. If you have another offer with a date on it, tell us. We can move.',
      hollis: 'The four of us sit down this evening and talk it through, and one of us calls you within two days. I still make some of those calls myself. You should hear it from a person.',
    },
  },
  {
    topic: 'advice', asks: /\badvice\b|\brecommend\b|\bprepare\b|\bimprove\b|do better|how did i do|\bin my (position|shoes|place)\b|should i (be )?(read|study|learn|work)|\bconcerns?\b|\bhesitations?\b/i,
    says: {
      theo: 'Say your answers out loud, to a person, before you say them to us. I practiced on my roommate until he could have done the interview. And when you don’t know something, say how you would work it out. That gets you further than you think.',
      dana: 'Learn to walk one change through the three statements without notes. If you can do that slowly and get it right, most of the rest follows. I would not tell you today how you did, because I have not written it down yet, and I would rather be right.',
      renata: 'Ask yourself "why" one more time than feels natural. You know the first answer. So does everyone. The second one is the interview.',
      hollis: 'Read about one company until you could explain it to your grandmother. Then read about a second. After ten of those, you will know more than most of the people you meet, and you will be better company.',
    },
  },
  {
    topic: 'office', asks: /\bremote(ly)?\b|\bhybrid\b|(in|from) the office|from home|\boffice\b|\bfloor\b|\bdesks?\b/i,
    says: {
      theo: 'We’re in five days a week, all on one floor downtown. If there’s work after eight or so, I usually do it from home. I sit about ten feet from Dana, so I hear about mistakes quickly.',
      dana: 'Five days in the office. You learn by hearing the person next to you handle something. If you need to be somewhere, say so and go. Nobody is counting heads.',
      renata: 'In the office, five days. I wouldn’t have learned this job through a screen, and I don’t think you would either. Late work can be done from your couch.',
      hollis: 'One floor, everyone on it. I leave my door open, which the analysts did not believe at first. Now it is hard to get anything done before lunch.',
    },
  },
  {
    topic: 'pay', asks: /\bpay\b|\bpaid\b|\bsalar(y|ies)\b|\bbonus(es)?\b|\bcompensation\b|\bmoney\b/i,
    says: {
      theo: 'That comes in writing with the offer, and it’s the same for everyone in the class. It’s a fair thing to ask, and the best time is once you have the offer in your hand.',
      dana: 'It is the same for everyone in the class and it is written in the offer letter. I would rather you had the exact number from the letter than an approximate one from me.',
      renata: 'It’s in line with what banks our size pay here, and it’s in the offer letter. Ask again when you have one, and nobody will mind.',
      hollis: 'You will be paid fairly, and you will see it in writing before you decide anything. In a bad year the bonus is smaller, and mine goes first.',
    },
  },
];

/** When nothing here covers it. Saying "I do not know" is what a good banker does too. */
export const NO_IDEA: Record<CastId, string> = {
  theo: 'I don’t know that one, and I’d rather say so than guess. Email me after and I’ll find out.',
  dana: 'I do not have a good answer to that. I will check and get back to you, and you should hold me to it.',
  renata: 'I don’t know. Send me a note tonight and I’ll find someone who does.',
  hollis: 'That is a better question than I have an answer for. Let me think about it, and ask me again the next time we meet.',
};

/** What this person would say to a question about the firm, or null when nothing here covers it. The earliest word that matches decides, so the main subject wins over a passing mention. */
export function honest(who: CastId, asked: string): { topic: string; says: string } | null {
  let best: { at: number; h: Honest } | null = null;
  for (const h of ANSWERS) { const m = h.asks.exec(asked); if (m && (!best || m.index < best.at)) best = { at: m.index, h }; }
  return best && { topic: best.h.topic, says: best.h.says[who] };
}
