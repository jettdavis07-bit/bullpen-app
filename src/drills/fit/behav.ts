/** “Tell me about a time”: which part a story lacks, who did what, which of two answers is stronger, how many words each part gets, and a minute out loud. */
import { drill, fact, facts, options, pct, scale, solution, step, trap, type Drill, type Rich } from '~/drills/kit';
import { PACE, blank, cardSteps, deal, draw, notes, secondsFor, student, students, wordsIn, type Card } from './_kit';

/** Twelve true-sounding stories, each in the four parts that every one of these questions wants. */
interface Tale { asks: string; scene: string; did: string; end: string; now: string; notes: { scene: string; did: string; end: string; now: string; stray: string }; next: { ask: string; answer: string } }
const TALES: Tale[] = [
  {
    asks: 'Tell me about a mistake you made.',
    scene: 'I ordered 500 shirts for a charity run, and two days before the race I saw that the date on them was wrong. I had approved the drawing myself.',
    did: 'I told the organizer within the hour, and I told her that it was my doing. Then I called printers until one of them could sew a patch over the date. He was the sixth. I drove the boxes there that night, and I spent both evenings in his shop, putting the shirts back into bags by size.',
    end: 'All 500 were ready at seven on race day, and the patches cost us $380.', now: 'Since then two people read every drawing out loud before it goes to the printer.',
    notes: { scene: '500 shirts for a charity run, wrong date, two days to go', did: 'Told the organizer within the hour, then called six printers', end: 'All 500 ready on race day, $380 for the patches', now: 'two people read every drawing out loud', stray: 'The first printer was rude on the phone' },
    next: { ask: 'Why tell her before you had a fix?', answer: 'Because it was her race. She might have wanted to run it without shirts, and with two days left she still had that choice. A day later she wouldn’t have.' },
  },
  {
    asks: 'Tell me about a time you made something work better.',
    scene: 'On Saturdays I help at a food pantry. Families waited 50 minutes, most of them out in the parking lot.',
    did: 'I stood at the door with a watch for two Saturdays and wrote down where the time went. Most of it went at one table, where every family was asked the same eight questions each week. I asked the director if we could keep the answers on a card. She said yes if somebody wrote the cards, so I stayed late and wrote the first 90.',
    end: 'The wait went down to 20 minutes, and it has stayed there since October.', now: 'Now I find out where the time goes before I suggest anything.',
    notes: { scene: 'Food pantry on Saturdays, families waited 50 minutes', did: 'Two Saturdays with a watch, then 90 cards written by hand', end: 'Down to 20 minutes since October', now: 'find out where the time goes first', stray: 'The director should have seen it years ago' },
    next: { ask: 'What did you get wrong at first?', answer: 'I was sure that it was the shelves. I’d have moved them around for a whole weekend, and it would have saved about two minutes. The watch showed me that the shelves were fine.' },
  },
  {
    asks: 'Tell me about a time you caught something nobody else had noticed.',
    scene: 'I was folding 800 programs for a hospital fundraiser. For no good reason I called the number that was printed for donations, and a pizza place answered.',
    did: 'I looked up the right number, and two digits were swapped. I told the organizer at once. There was no time to print them again, so I found a shop that makes rubber stamps while you wait. It cost $26. Then I stamped every program by hand, and I asked two people to check each stack behind me.',
    end: 'The phones took 140 pledges that night, and none of them went to the pizza place.', now: 'I still call every number and open every link before something goes out.',
    notes: { scene: '800 programs for a hospital fundraiser, the number for donations rang at a pizza place', did: 'Found the swapped digits, had a stamp made, stamped all 800', end: '140 pledges that night', now: 'call every number before something goes out', stray: 'The volunteer who typed it is always careless' },
    next: { ask: 'What if you hadn’t called it?', answer: 'The pizza place would have had a long night. We’d have found out in the morning, with 800 people already home. I think about that when I’m told that something has already been checked.' },
  },
  {
    asks: 'Tell me about a time you changed someone’s mind.',
    scene: 'I worked at a bike shop, and the owner wanted to close on Sundays. Sales were low that day, and he was tired.',
    did: 'I asked him if I could look at the receipts before he decided. I went through three weeks of them and marked every repair that had been dropped off on a Sunday. He was right about the sales. But a third of the week’s repairs came in that day, from people who ride on weekends. I laid the marked ones on the counter and let him count.',
    end: 'He kept Sundays for repairs only, from ten to one, and I worked them so that he could stay home.', now: 'Now I look at the receipts before I have an opinion.',
    notes: { scene: 'Bike shop, the owner wanted to close on Sundays', did: 'Went through three weeks of receipts, and let him count the marked ones', end: 'Open from ten to one for repairs, and the owner stays home', now: 'look at the receipts before having an opinion', stray: 'The owner is bad with numbers' },
    next: { ask: 'What if the receipts had shown nothing?', answer: 'Then he’d have been right, and I’d have told him so. I wanted to keep my Sunday shift, so I was careful to count the weeks that didn’t help me as well.' },
  },
  {
    asks: 'Tell me about a time you failed.',
    scene: 'I started a free tutoring hour for statistics. Twelve students came in the first week, and after a month there was one.',
    did: 'I had set it for Sunday mornings, because that suited me. I never asked anyone. So I called the eleven who had stopped, and seven of them told me the same thing: their homework was due on Thursdays. I moved the hour to Wednesday night, I dropped my slides, and I asked everybody to bring the one problem they were stuck on.',
    end: 'By the end of the year there were fourteen of them every week.', now: 'Now I ask people when they need something before I set a time.',
    notes: { scene: 'Free tutoring hour for statistics, from twelve students to one in a month', did: 'Had picked Sunday mornings without asking, then called the eleven who left', end: 'Fourteen every week by the end of the year', now: 'ask when people need it, then set a time', stray: 'Most of the students were lazy anyway' },
    next: { ask: 'Why did it take you a month?', answer: 'I told myself that people were busy. I didn’t want to hear that it was me. Now, when a number falls two weeks in a row, I pick up the phone.' },
  },
  {
    asks: 'Tell me about working with someone who wasn’t doing their share.',
    scene: 'Two of us had a report due on a Monday, and by Thursday my partner hadn’t opened the file.',
    did: 'I asked him about it after class, just the two of us. He told me that he didn’t understand the second half and hadn’t wanted to say so. So I offered a trade. I took the second half, and he took the charts and the first draft of the summary. We wrote a day next to each part, and I called him on Saturday to hear how it was going.',
    end: 'We handed it in on Sunday night and got a B plus. His charts were better than mine would have been.', now: 'Now I ask on the second day, when there is still time to trade.',
    notes: { scene: 'Report due on Monday, partner hadn’t opened the file by Thursday', did: 'Asked him alone, then traded: my part was the second half, his the charts', end: 'Handed in on Sunday night, B plus', now: 'ask on the second day', stray: 'He had been out until four the night before' },
    next: { ask: 'What if he had still done nothing?', answer: 'I’d have told him on Saturday that I was going to talk to the professor on Monday, and I’d have done it. He should hear that from me first. And I’d have started on the charts that night.' },
  },
  {
    asks: 'Tell me about a time you were under real pressure.',
    scene: 'Two weeks before the end of the semester I saw that two papers and an eight-hour shift all fell on the same Friday.',
    did: 'I wrote down how long each of them would take. It came to 31 hours, and I had about 20 free. So something had to move. I went to the history professor ten days ahead, with half of the paper in my hand, and asked for three more days. I traded the shift for two Sundays. Then I did the finance paper first, because that one couldn’t move.',
    end: 'Everything was in when I had said it would be. The history paper got a B, and it earned one.', now: 'Now I add up the hours every Sunday, before I say yes to anything new.',
    notes: { scene: 'Two papers and an eight-hour shift, all on one Friday', did: 'Added up the hours, 31 against 20, and asked for three more days on one paper', end: 'Everything in when promised, a B in history', now: 'add up the hours every Sunday', stray: 'The history professor is known to be unfair' },
    next: { ask: 'And if the professor had said no?', answer: 'Then the history paper would have been shorter and worse, and I’d have known that ten days ahead. I had already picked the part that I would leave out.' },
  },
  {
    asks: 'Tell me about some feedback that was hard to hear.',
    scene: 'After a debate that we lost, our coach told me: “You were writing your answer while she was still talking.”',
    did: 'I didn’t like it, so I watched the recording that night to prove her wrong. She was right. I had missed the best point the other side made. For the next month I kept my pen down until the other person had finished. Then I said their point back to them before I answered it, and in practice my partner stopped me whenever I forgot.',
    end: 'At the next tournament we won four of six, and one judge wrote “listens well” on my sheet.', now: 'I still put the pen down, in class too.',
    notes: { scene: 'Coach after a lost debate: “You were writing your answer while she was still talking”', did: 'Watched the recording, then a month with the pen down', end: 'Won four of six, and a judge wrote “listens well”', now: 'the pen still goes down', stray: 'The other team had the easier side' },
    next: { ask: 'When did you last forget?', answer: 'Last week, on the phone with my brother. He was telling me about his car, and I had the answer ready before he got to the problem. It was the wrong answer.' },
  },
  {
    asks: 'Tell me about something you taught yourself.',
    scene: 'Four of us were about to sign the lease for a house, and nobody had read past the rent.',
    did: 'I took it home and looked up every word I didn’t know. That took three evenings. On page nine it said that the landlord would keep the whole deposit if one of us left early. I wrote him a short letter and asked for one change: whoever leaves may bring in somebody new. I also marked four lines for the others, and we read them together before we signed.',
    end: 'He agreed, and when one of us moved out in March we still got all $2,400 back.', now: 'Now I read the last pages of a contract first.',
    notes: { scene: 'Lease for a house with four people, nobody had read past the rent', did: 'Three evenings with every word, found page nine, asked for one change', end: 'One moved out in March, all $2,400 came back', now: 'the last pages of a contract first', stray: 'My roommates never read anything' },
    next: { ask: 'What was the hardest word?', answer: 'It was three of them: jointly and severally. If one of us doesn’t pay, the landlord can ask any of the others for all of it. I explained that twice, and then everybody wanted to read the rest.' },
  },
  {
    asks: 'Has anyone ever asked you to do something you thought was wrong?',
    scene: 'A friend texted me ten minutes into a class and asked me to sign him in, because attendance was a tenth of the grade.',
    did: 'I wrote back that I wouldn’t, and that he could have my notes. He was annoyed for a day. Then I asked him why he kept missing it, and his shift at work ran late every Tuesday. I told him that I’d go to the office with him if he wanted to tell the professor. He did, and I waited outside while he explained it.',
    end: 'She let him make up two of the days with a short paper.', now: 'Now when I say no, I say in the same sentence what I can do.',
    notes: { scene: 'A friend asked me to sign him in for a class he wasn’t in', did: 'Said no, offered the notes, later went with him to the professor’s office', end: 'He made up two days with a short paper', now: 'say what I can do in the same sentence as the no', stray: 'His name, and what he was really doing that night' },
    next: { ask: 'What if he had asked your roommate instead?', answer: 'I’d have told my roommate what I told him. I wouldn’t have gone to the professor behind his back. I’d have told him that he should go before somebody else does.' },
  },
  {
    asks: 'Tell me about a time you worked on a team.',
    scene: 'Six of us built a lemonade stand for a street fair, and three days before it nobody had thought about electricity.',
    did: 'I called the city, and a permit for a generator takes five days. So I walked over to the bakery behind our spot and asked if we could run a cable from its kitchen. The owner said yes, if we sold her cookies next to our lemonade. I measured the distance, bought 80 feet of cable and taped it to the ground. The others made room for the cookies.',
    end: 'We sold 310 cups, and she ran out of cookies by three.', now: 'Now I ask on the first day what we need from people outside the group.',
    notes: { scene: 'Six people, a lemonade stand for a street fair, no electricity three days before', did: 'Called the city, asked the bakery, ran 80 feet of cable', end: '310 cups, and the bakery sold out by three', now: 'ask on the first day what we need from others', stray: 'One of the six did nothing all week' },
    next: { ask: 'What did the others do?', answer: 'Two of them built the stand, and it stood up to a storm the night before. One made every price a round dollar, so we never ran out of change. I only did the part that was missing.' },
  },
  {
    asks: 'Tell me about a time you led something.',
    scene: 'Our choir’s bus broke down in a parking lot, 40 miles from the concert and two hours before it. There were 38 of us, and our director was on the phone with the repair shop.',
    did: 'I stood on a bench and asked who had family nearby with a van. Six hands went up. I asked those six to call, and I wrote a list of who rides with whom, with the soloists first. Then I called the hall and asked them to let the other choir start. I took the last van, because I had the list.',
    end: 'The first van got there ten minutes before we were on, and the last one during the second song.', now: 'When something breaks, I first ask who knows somebody nearby.',
    notes: { scene: 'Choir bus broke down 40 miles away, 38 people, two hours to go', did: 'Asked who had family with a van, wrote the list, called the hall', end: 'First van ten minutes early, last one during the second song', now: 'ask first who knows somebody nearby', stray: 'The director lost her temper on the phone' },
    next: { ask: 'Who made you the leader?', answer: 'Nobody. Our director was busy with the bus, and somebody had to work on the concert. When she hung up I showed her the list. She moved two names and told us to go.' },
  },
];

type Part = 'scene' | 'did' | 'end' | 'now';
const PARTS: Part[] = ['scene', 'did', 'end', 'now'];
/** What each part is called on the page. */
const PART_NAME: Record<Part, string> = { scene: 'What was going on', did: 'What they did themselves', end: 'How it ended', now: 'What they do differently now' };
/** What to say about a part that is not there, and about one that is there in name only. */
const PART_GONE: Record<Part, string> = {
  scene: 'It starts in the middle. Say in one or two sentences where it was and what was wrong.', did: 'It goes from the problem to the end. What they did is the half that people want to hear.',
  end: 'Nobody hears how it came out. One sentence with a number would do.', now: 'It stops at the result. One more sentence about a habit shows that something was learned.',
};
const PART_EMPTY: Record<Part, string> = {
  scene: 'Say where it was and what was wrong, so that a stranger can see it.', did: 'Say what you did first, and what after that. It is the half that people want to hear.',
  end: 'Something that can be counted or checked would do.', now: 'Name one thing that you do now and did not do before.',
};
const HOLLOW: Record<Part, string[]> = {
  scene: ['There was a difficult situation in a group I was part of.', 'It was a really challenging time, and there was a lot going on.', 'I was once in a situation where things didn’t go as planned.'],
  did: ['So we all pulled together and got through it as a team.', 'We stayed calm, communicated well and found a solution.', 'It took a lot of hard work, but we didn’t give up.'],
  end: ['In the end it all worked out.', 'It was a great success.', 'Everybody was happy with how it went.'],
  now: ['It taught me a lot about communication.', 'I learned how important it is to work hard.', 'It really helped me grow as a person.'],
};
const firstSentence = (s: string): string => (/^.*?[.?!]”?(?= |$)/.exec(s)?.[0] ?? s);

const DID: Card[] = [
  ['I called printers until one of them could do it by Friday', 'own', 'You can see somebody on the phone. That is what they want to know.'],
  ['I stood at the door with a watch for two Saturdays', 'own', 'Nobody has to guess who did it, or how.'],
  ['I asked him about it after class, just the two of us', 'own', 'One person, one act, and it took some courage.'],
  ['I wrote the first 90 cards myself', 'own', 'It is small, and nobody can doubt it.'],
  ['I went through three weeks of receipts before I said anything', 'own', 'It says what you did, and that you did it first.'],
  ['I called the eleven people who had stopped coming', 'own', 'That is an uncomfortable afternoon, and you had it.'],
  ['I told the organizer within the hour', 'own', 'Who, whom and how fast, in seven words.'],
  ['I went to the professor ten days early, with half of the paper in my hand', 'own', 'They can picture you at the door.'],
  ['I measured the distance and bought 80 feet of cable', 'own', 'Two things that you did, and a number.'],
  ['I put the list on the wall and crossed out what was done', 'own', 'A small job, and it was yours.'],
];
const OPEN: Card[] = [
  ['A solution was found within a few hours', 'open', 'Who found it? If it was you, say “I”.'],
  ['It was decided that the date had to move', 'open', 'Somebody decided. The sentence hides who.'],
  ['The team really came together', 'open', 'What did you do while it came together?'],
  ['There was a lot of good communication', 'open', 'Who called whom, and what did they say?'],
  ['Everybody was very committed from the start', 'open', 'That is about everybody. They asked about you.'],
  ['Mistakes were made, and they were corrected', 'open', 'By whom? It sounds as if you don’t want to say.'],
  ['The numbers were checked again', 'open', 'If you checked them, that is your best sentence. Put yourself in it.'],
  ['The process was improved a lot', 'open', 'What was changed, by whom, and by how much?'],
  ['It took a lot of effort to get it done', 'open', 'Whose effort? Tell them about one evening of it.'],
  ['Things were handled professionally', 'open', 'It says that you think it went well. It does not say what happened.'],
];
const GROUP: Card[] = [
  ['We raised $3,400 in one weekend', 'we', 'It is a good way to say how it ended. What was your part?'],
  ['We moved the whole event indoors in an hour', 'we', 'Good. Which piece of it did you carry?'],
  ['We finished two days early', 'we', '“We” is right for the result. Before it they need a sentence with “I”.'],
  ['We called every restaurant in town', 'we', 'How many of them did you call?'],
  ['We decided to start again from the beginning', 'we', 'Who said it first?'],
  ['We sold 310 cups by three o’clock', 'we', 'It is a result with a number, and it belongs to all of you.'],
  ['We asked 150 people what they thought', 'we', 'Where did you stand, and how many did you ask?'],
];
const TITLES: Card[] = [
  ['I was responsible for a team of volunteers', 'title', 'It says what you were given. What did you do with it?'],
  ['I served as vice president of the club', 'title', 'Two people in the same club could say it. What was your hardest week?'],
  ['My role was head of logistics', 'title', 'What had to be moved, and what went wrong?'],
  ['I was one of two captains', 'title', 'What did you say to the team after the worst game?'],
  ['I was the main contact for all our sponsors', 'title', 'Tell them about one sponsor who said no at first.'],
  ['I was in charge of the budget', 'title', 'What did you cut, and who was unhappy about it?'],
  ['I was chosen as project manager', 'title', 'That is how it started. They want the week when it got hard.'],
];

/** Two answers to one question. `s` is the student with the stronger one, `w` the other. Every reason is a claim about these two answers and no others. */
type Say = (s: string, w: string) => string;
interface Duel { asks: string; strong: string; weak: string; right: [Say, Say]; wrong: [Say, Say][] }
const DUELS: Duel[] = [
  {
    asks: 'Tell me about a mistake you made.', strong: 'I ordered 500 shirts with the wrong date on them. I told the organizer within the hour, and then I started calling printers.', weak: 'I once got a price wrong on a flyer, but I fixed it before anyone saw it, so there was no harm done.',
    right: [(s) => `${s}’s. Somebody was told, and quickly`, (s) => `A mistake that stays hidden is what they are afraid of. ${s} shows that they would hear about it.`],
    wrong: [
      [(_, w) => `${w}’s. Nothing bad came of it`, (_, w) => `What they hear is that ${w} keeps mistakes quiet. The same number may be on ten other pages.`],
      [(_, w) => `${w}’s. It was fixed without bothering anybody`, () => 'On a deal somebody has to be bothered, and at once. Other people are already using the number.'],
      [(s) => `${s}’s. The larger the mistake, the better the story`, () => 'A small mistake would do as well. What counts is who heard of it, and how soon.'],
    ],
  },
  {
    asks: 'Tell me about a time you failed.', strong: 'I started a tutoring hour, and after a month one student was left. I had put it on Sunday mornings, because that suited me.', weak: 'Our group project went badly last year. Two people stopped answering messages, and we got a C.',
    right: [(s) => `${s}’s. It says plainly what ${s} did wrong`, () => 'They want to hear “that was me”, and what it cost.'],
    wrong: [
      [(_, w) => `${w}’s. A C is a clear failure, with a grade to prove it`, (_, w) => `The result is clear. ${w}’s own part in it is missing.`],
      [(_, w) => `${w}’s. It shows how hard group work can be`, () => 'They know that. In this answer the fault lies with the two others.'],
      [(s) => `${s}’s. Starting something always counts in your favor`, () => 'Starting it is not the point here. The reason why it failed is.'],
    ],
  },
  {
    asks: 'Tell me about working with someone who wasn’t doing their share.', strong: 'By Thursday my partner hadn’t opened the file. I asked him about it after class, just the two of us.', weak: 'By Thursday my partner hadn’t opened the file, so I did his half that night. The grade mattered to me.',
    right: [(s) => `${s}’s. The first step was to talk to the person`, () => 'They want to know if you can start an awkward conversation. This one does, in private.'],
    wrong: [
      [(_, w) => `${w}’s. The work got done`, () => 'It got done once. The partner has learned that somebody else will do it.'],
      [(_, w) => `${w}’s. Nobody was embarrassed`, () => 'Nobody was asked either. The next report will start the same way.'],
      [(s) => `${s}’s. It makes clear whose fault it was`, (s) => `Both answers do that. ${s}’s is stronger because of what happened next.`],
    ],
  },
  {
    asks: 'Are you good with details?', strong: 'I called the number printed on 800 programs, and a pizza place answered. Two digits were swapped.', weak: 'Yes, I’m very detail-oriented. My friends ask me to read their papers before they hand them in.',
    right: [(s) => `${s}’s. It shows one thing that was found, and how`, () => 'They believe what you found sooner than what you call yourself.'],
    wrong: [
      [(_, w) => `${w}’s. It says at once what they want to hear`, () => 'Anybody can say that word. It proves nothing.'],
      [(_, w) => `${w}’s. That friends ask is proof enough`, (_, w) => `It would be, with one thing that ${w} found in one of those papers.`],
      [(s) => `${s}’s. A mistake in print is worse than one in a paper`, (s) => `How bad it was is not the point. They want to see how ${s} came across it.`],
    ],
  },
  {
    asks: 'Tell me about some feedback that was hard to hear.', strong: 'Our coach told me, “You were writing your answer while she was still talking.” I watched the recording that night, and it was true.', weak: 'I’ve been told that I care too much about getting things right. I’m working on it.',
    right: [(s) => `${s}’s. You hear what was said, and that ${s} went to check`, () => 'The words are the coach’s own, and they sting. That makes the rest easy to believe.'],
    wrong: [
      [(_, w) => `${w}’s. It turns a criticism into something good`, () => 'That is why nobody believes it. They asked for something that was hard to hear.'],
      [(_, w) => `${w}’s. It shows somebody who keeps improving`, () => 'At what? Nothing in it says what has changed.'],
      [(s) => `${s}’s. A coach’s opinion counts for more than a friend’s`, (s) => `Who said it matters less than what ${s} did the same night.`],
    ],
  },
  {
    asks: 'Tell me about a time you were under pressure.', strong: 'Two papers and a shift fell on one Friday. I added up the hours, 31 against 20, and asked for more time on one paper ten days ahead.', weak: 'Finals week was brutal. I slept four hours a night and still handed everything in.',
    right: [(s) => `${s}’s. It shows how ${s} decided what had to move`, () => 'In a busy week they need somebody who counts first and speaks up early.'],
    wrong: [
      [(_, w) => `${w}’s. It proves that ${w} can take the hours`, (_, w) => `It proves that ${w} was tired. How did ${w} choose what came first?`],
      [(_, w) => `${w}’s. Everything was handed in`, () => 'That is a good end. The middle is missing: what was done first, and why?'],
      [(s) => `${s}’s. Asking for more time is always right`, (s) => `Some dates cannot move. ${s}’s answer works because of the sum and the ten days.`],
    ],
  },
  {
    asks: 'Tell me about a time you changed someone’s mind.', strong: 'The owner wanted to close on Sundays. I asked for his receipts first, and a third of the repairs had come in on that day.', weak: 'The owner wanted to close on Sundays, and I kept telling him that it was a mistake. In the end he gave in.',
    right: [(s) => `${s}’s. The owner got something that he could check`, () => 'He changed his mind because of his own receipts. That lasts.'],
    wrong: [
      [(_, w) => `${w}’s. It shows somebody who stands up for an opinion`, () => 'It does. But an owner who gives in is not convinced, and he may listen less the next time.'],
      [(_, w) => `${w}’s. He gave in, so it worked`, () => 'He got tired. They picture you saying the same thing to a client.'],
      [(s) => `${s}’s. A third is a large part`, (s) => `Whatever it had been, it would have settled the question. What counts is that ${s} looked before talking.`],
    ],
  },
  {
    asks: 'Has anyone ever asked you to do something you thought was wrong?', strong: 'A friend asked me to sign him in for a class he was missing. I wrote back that I wouldn’t, and that he could have my notes.', weak: 'No, nobody has ever asked me for anything like that. I choose my friends carefully.',
    right: [(s) => `${s}’s. You hear what was asked, and what ${s} said`, () => 'A small case with the real words in it is worth more than a clean record.'],
    wrong: [
      [(_, w) => `${w}’s. If nothing happened, there is nothing to explain`, () => 'If it is true, it is fine to say so. Then tell them what you would do. This answer stops at no.'],
      [(_, w) => `${w}’s. It shows good judgment about people`, () => 'The question is what you do when somebody you like asks for something wrong.'],
      [(s) => `${s}’s. It shows that ${s} would report a friend`, (s) => `${s} reported nobody. The answer is a no, together with an offer to help.`],
    ],
  },
  {
    asks: 'What are you proud of?', strong: 'I taught my grandmother to read her bank statement. Last month she found a fee that didn’t belong there, and she called the bank herself.', weak: 'My GPA. I’ve worked very hard for it, and it shows that I don’t give up.',
    right: [(s) => `${s}’s. It tells them something that the resume can’t`, () => 'It is small, it is over in two sentences, and it ends with something that happened.'],
    wrong: [
      [(_, w) => `${w}’s. A GPA can be checked`, () => 'It can, on the page in their hand. They asked for something that they cannot read there.'],
      [(_, w) => `${w}’s. It shows hard work`, (_, w) => `It says the words. What did one week of that work look like for ${w}?`],
      [(s) => `${s}’s. A story about the family always works`, () => 'Some do and some don’t. This one works because the grandmother called the bank herself.'],
    ],
  },
  {
    asks: 'Tell me about a time you had to learn something fast.', strong: 'Our club’s treasurer left a week before the budget was due, and I had never kept books. I called her, and we went through last year’s sheet, line by line.', weak: 'I’m a very fast learner. In every job I’ve had, people were surprised at how quickly I picked things up.',
    right: [(s) => `${s}’s. You can see how ${s} goes about it`, (s) => `One call, one sheet, line by line. They can picture ${s} doing the same with a model.`],
    wrong: [
      [(_, w) => `${w}’s. It covers every job that ${w} has had`, () => 'It covers all of them and shows none.'],
      [(_, w) => `${w}’s. Other people noticed it`, () => 'Who was surprised, and at what? With that in it, this would be a good answer.'],
      [(s) => `${s}’s. A budget has to do with finance`, () => 'That is a pleasant extra. It would work as well with a recipe.'],
    ],
  },
  {
    asks: 'Tell me about a time you disagreed with your boss.', strong: 'My manager wanted to drop the early shift. I asked her for ten minutes, showed her who came in before eight, and said that I’d do it her way if she still wanted to.', weak: 'My manager wanted to drop the early shift, and everybody knew that it was wrong. I said so in front of the whole team, because somebody had to.',
    right: [(s) => `${s}’s. ${s} brought something to look at, and left the decision with her`, () => 'You will disagree with somebody here as well. This is a way of doing it that they can live with.'],
    wrong: [
      [(_, w) => `${w}’s. It takes courage to say it in front of everybody`, () => 'It does. It also makes it hard for her to change her mind.'],
      [(_, w) => `${w}’s. The whole team thought so too`, () => 'That may be true. She hears a crowd, and she doesn’t hear a reason.'],
      [(s) => `${s}’s. In the end ${s} did what the boss wanted`, (s) => `You don’t know yet how it ended. What counts is what ${s} did with the ten minutes.`],
    ],
  },
  {
    asks: 'Tell me about a time you couldn’t do two things at once.', strong: 'My sister’s graduation and our club’s biggest event fell on one day. I went to the graduation. Two weeks before, I had handed my part of the event to a friend, with a list.', weak: 'That doesn’t really happen to me, because I plan ahead. There’s time for everything if you’re organized.',
    right: [(s) => `${s}’s. Something was given up, and the others knew it early`, (s) => `They will need you to choose as well. Now they know how ${s} does it.`],
    wrong: [
      [(_, w) => `${w}’s. It shows good planning`, () => 'It says so. When two things fall on one day, a plan alone doesn’t help.'],
      [(_, w) => `${w}’s. Nothing had to be dropped`, () => 'They asked about a time when something had to be. The question is still open.'],
      [(s) => `${s}’s. Family always comes first`, () => 'Somebody else might have chosen the event, and that would be a fine answer too. What counts is the two weeks and the list.'],
    ],
  },
  {
    asks: 'Tell me about a time you led something.', strong: 'Our bus broke down two hours before a concert. I asked who had family nearby with a van, and I wrote down who rides with whom.', weak: 'As vice president of our club I was responsible for events, sponsors and a team of six.',
    right: [(s) => `${s}’s. You see ${s} do something, and others join in`, () => 'That is what leading looks like from the outside. A title is not needed for it.'],
    wrong: [
      [(_, w) => `${w}’s. A title shows that people trusted ${w}`, (_, w) => `It does, and then it stops. What was the hardest week, and what did ${w} do in it?`],
      [(_, w) => `${w}’s. It covers more: events, sponsors and people`, () => 'It is a list of duties. Nothing happens in it.'],
      [(s) => `${s}’s. You need an emergency to answer this question`, () => 'A quiet project would do as well, as long as you see somebody get it moving.'],
    ],
  },
];

export const drills: Drill[] = [
  drill('fit.behav/missing', 'Which part does the story lack?', [1, 2], (rng, level) => {
    const t = rng.pick(TALES), name = student(rng), gone = rng.pick(PARTS), told = PARTS.map((p) => (p !== gone ? t[p] : level === 1 ? '' : rng.pick(HOLLOW[p]))), text = told.filter(Boolean).join(' ');
    const fix = (p: Part): string => (level === 1 ? PART_GONE[p] : `“${told[PARTS.indexOf(p)]}” would fit into any story. ${PART_EMPTY[p]}`);
    const why = (p: Part): Rich => (p !== gone ? `It is there: “${firstSentence(t[p])}”` : fix(p));
    return {
      kind: 'choice', prompt: `“${t.asks}” ${name} says: “${text}” ${level === 1 ? 'A story like this has four parts. Which one is missing?' : 'All four parts are there, but one of them is empty words. Which one?'}`,
      options: scale(PARTS.map((p) => PART_NAME[p]), PARTS.indexOf(gone), PARTS.map(why)), fixed: true,
      hints: ['Go through it with four questions: What was wrong? What did this person do? How did it come out? What is different now?', level === 1 ? 'Three of the questions get an answer.' : 'Look for the sentence that would fit into anybody’s story.'],
      solution: solution(`${PART_NAME[gone]}. ${fix(gone)}`, PARTS.map((p) => step(`**${PART_NAME[p]}.** ${why(p)}`)), 'What was going on, what you did, how it ended with a number, and what you do differently now.', `I check my stories for four things. What was wrong, what did I do, how did it come out, and what do I do now? It’s easy to stop after the third.`),
      seconds: 60,
    };
  }),

  drill('fit.behav/whose', 'Who did it?', [1, 2], (rng, level) => {
    const name = student(rng), n = rng.int(4, 9), cards = deal(rng, level === 1 ? [...DID, ...OPEN] : [...DID, ...GROUP, ...TITLES], level === 1 ? { own: 3, open: 3 } : { own: 2, we: 3, title: 2 });
    return {
      kind: 'sort', prompt: level === 1
        ? `${name} has written down six sentences for a story about a project with ${n} people. After which of them does a listener know what ${name} did?`
        : `${name} tells the story of a project with ${n} people. What does each sentence tell a listener: what ${name} did, what the group did, or only which title ${name} had?`,
      bins: level === 1 ? [{ id: 'own', label: 'You know it' }, { id: 'open', label: 'You don’t' }] : [{ id: 'own', label: 'Their work' }, { id: 'we', label: 'The group' }, { id: 'title', label: 'A title' }], cards,
      hints: [level === 1 ? `Try to picture ${name} doing it. If you can, the sentence works.` : 'Look at the first word. “We” is the group. After “I was”, ask what the person did all day.', 'They are going to hire one person out of that group.'],
      solution: solution(level === 1 ? 'Start with “I” and a verb that somebody could film.' : '“I” for what you did, “we” for how it ended. A title can stay on the resume.', cardSteps(cards), 'Use “I” for what you did and “we” for the result. If a sentence has neither, find out who did it and say so.', `If I say “we” all the way through, they still don’t know what I did. So I say “I” for my own part and “we” for how it came out. It isn’t bragging if it’s true and the others would tell it the same way.`),
      seconds: level === 1 ? 45 : 60,
    };
  }),

  drill('fit.behav/better', 'Which answer is stronger?', [2], (rng) => {
    const d = rng.pick(DUELS), [s, w] = students(rng, 2), first = rng.chance(0.5), said = [`${s} says: “${d.strong}”`, `${w} says: “${d.weak}”`];
    return {
      kind: 'choice', prompt: `“${d.asks}” ${(first ? said : said.reverse()).join(' ')} Whose start is stronger, and why?`,
      options: options(d.right[0](s, w), d.right[1](s, w), d.wrong.map(([text, why]): [Rich, Rich] => [text(s, w), why(s, w)])),
      hints: ['What does the person asking want to find out? Which of the two tells them?', 'Take one more look at the reason. A good answer can be good for another reason than the one given.'],
      solution: solution(`${d.right[0](s, w)}.`, [step(`**What ${s} shows.** ${d.right[1](s, w)}`), ...d.wrong.slice(0, 2).map(([text, why]) => step(`**“${text(s, w)}.”** ${why(s, w)}`))], 'Ask what they want to find out. The stronger answer lets them see it.', `I listen to my own answers like that. If somebody else could give the same one, or if it only says how good I am, I look for the moment behind it and tell them that.`),
      seconds: 60,
    };
  }),

  drill('fit.behav/weight', 'How many words for each part?', [1, 2], (rng, level) => {
    const name = student(rng), t = rng.pick(TALES);
    if (level === 1) {
      const { seconds, now, end } = draw(rng, (r) => ({ seconds: r.pick([56, 60, 64, 68, 72, 76, 80]), now: r.step(15, 30, 5), end: r.step(15, 35, 5) }), (x) => { const start = wordsIn(x.seconds) / 2 - x.now - x.end; return start >= 25 && start <= 45; }), all = wordsIn(seconds), half = all / 2, start = half - now - end;
      return {
        kind: 'number', prompt: `“${t.asks}” ${name} wants to talk for ${seconds} seconds, at ${PACE} words a minute. Half of the words are for what ${name} did. ${name} has written ${start} words about what was going on and ${end} about how it ended. How many words are there in all, how many for what ${name} did, and how many are left for the last part, what is different now?`,
        fields: [
          blank('all', 'Words in all', all, 'int', { traps: [trap(seconds * 2, 'That is two words a second. 150 a minute are two and a half.')] }),
          blank('did', `Words for what ${name} did`, half, 'int', { traps: [trap(all - start - end, 'That is what is left after the start and the end. Take half of all the words.')] }),
          blank('now', 'Words left for the last part', now, 'int', { traps: [trap(all - start - end, `That still has the words for what ${name} did in it.`), trap(half - start, 'Take off the words about how it ended as well.')] }),
        ],
        hints: [`${PACE} words a minute are two and a half a second.`, 'The other half has to hold three parts: what was going on, how it ended, and what is different now.'],
        solution: solution(`${all} words in all, ${half} for what ${name} did, and ${now} for the last part.`, [
          step('All the words.', `${seconds} * 2.5 = ${all}`), step(`Half of them for what ${name} did.`, `${all} // 2 = ${half}`), step('The rest of the other half.', `${half} - ${start} - ${end} = ${now}`),
        ], 'Half of a story is what you did. The start, the end and what you learned share the other half.', `For ${seconds} seconds I have ${all} words, and ${half} of them are for what I did. For what was going on there are only ${start}. That is two or three sentences, so I can’t explain the whole project.`),
        seconds: 90,
      };
    }
    const now = rng.step(10, 20, 5), end = rng.step(15, 30, 5), left = rng.step(20, 40, 5), did = now + end + left, cut = rng.step(40, 90, 10), start = left + cut, all = start + did + end + now, long = secondsFor(all);
    return {
      kind: 'number', prompt: `“${t.asks}” ${name} has written an answer and counted the words in each part. How long does it run at ${PACE} words a minute, and what part of it is about what ${name} did? How many words have to go from the first part so that this becomes half?`,
      show: [facts([fact('What was going on', `${start} words`), fact(`What ${name} did`, `${did} words`), fact('How it ended', `${end} words`), fact('What is different now', `${now} words`)])],
      fields: [
        blank('long', 'Length now, in seconds', long, 'num', { decimals: 0, traps: [trap(all / 2, 'That is two words a second. 150 a minute are two and a half.'), trap(all, 'That is the number of words.')] }),
        blank('part', `Part that is about what ${name} did`, did / all, 'pct', { decimals: 1, traps: [trap(did / (all - did), 'Divide by all the words, and not by the others only.')] }),
        blank('cut', 'Words to cut from the first part', cut, 'int', { traps: [trap(start - did, 'Then the first part would be as long as what they did. The end and the last part count as well.'), trap(all / 2 - did, `Cutting makes the whole answer shorter too, so half of it changes. The other three parts together may have ${did} words.`)] }),
      ],
      hints: [`There are ${all} words in all. ${PACE} words a minute are two and a half a second.`, `If what ${name} did is half, then the other three parts together have as many words as that: ${did}.`],
      solution: solution(`It runs ${long} seconds, and ${pct(did / all)} of it is about what ${name} did. ${cut} words have to go from the first part.`, [
        step('All the words, in seconds.', `${all} // 2.5 = ${long}`), step(`The part about what ${name} did.`, `${did} // ${all} = ${pct(did / all)}`), step(`For half, the other three parts may have ${did} words together. The end and the last part take ${end + now}.`, `${did} - ${end} - ${now} = ${left}`), step(`So the first part goes from ${start} words to ${left}.`, `${start} - ${left} = ${cut}`),
      ], 'When a story is too long, cut the start. It is easy to explain too much before anything happens.', `I counted once, and only ${pct(did / all, 0)} of my answer was about what I did. The rest explained the project. Now I say what was wrong in ${left <= 25 ? 'a sentence or two' : 'two sentences'}, and I get to my part before they start to wonder.`),
      seconds: 120,
    };
  }),

  drill('fit.behav/say', 'Say it: tell me about a time', [2], (rng) => {
    const t = rng.pick(TALES), name = student(rng);
    return {
      kind: 'recall', prompt: `“${t.asks}” These are ${name}’s notes. Pretend that it happened to you, and tell it out loud in about 60 seconds. One of the notes does not belong in an interview.`,
      show: [notes(rng.shuffle([t.notes.scene, t.notes.did, t.notes.end, `Now: ${t.notes.now}`, t.notes.stray]))],
      points: [
        { id: 'scene', text: `Says in one or two sentences what was going on. In the notes: “${t.notes.scene}.”` },
        { id: 'did', text: `Says what they did, step by step and with “I”. In the notes: “${t.notes.did}.”`, must: true },
        { id: 'end', text: `Says how it ended, with something that can be checked: “${t.notes.end}.”`, must: true },
        { id: 'now', text: `Ends with what they do differently now. In the notes: “Now: ${t.notes.now}.”` },
        { id: 'stray', text: `Runs nobody down and gives away nothing private. Leaves out “${t.notes.stray}”.` },
      ],
      talk: 60, follow: [t.next],
      hints: ['What was going on, what you did, how it ended, what you do now. About half of the time is for the second part.', `Begin with the trouble: “${firstSentence(t.scene)}”`],
      solution: solution(`${t.scene} ${t.did} ${t.end} ${t.now}`, [step('**What was going on.** Two sentences at most, and the trouble is in them.'), step('**What you did.** About half of the time, in the order in which you did it.'), step('**How it ended.** Something that can be counted or checked, good or bad.'), step('**What you do now.** One sentence about a habit.')], 'Two sentences of trouble, half a minute of what you did, one number, one habit.'),
      seconds: 110,
    };
  }),
];
