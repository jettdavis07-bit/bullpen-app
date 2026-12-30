/** The car washes of Houston: a question nobody can answer, taken apart, with a reason for each guess, a second way to count, and one guess that gives way when somebody argues. Sources are in docs/reports/l6b.md. */
import { ask, dial, keep, n, out, play, scale, scene, solution, step, text, type Lesson, type Rng } from './_kit';

/** People in the area, cars for ten people, washes a year for each car, cars a day at one site, and the hours it is open. The first is looked up. The others are guesses, and are called that. */
const PEOPLE = 8e6, PER_TEN = 7, WASHES = 12, SITE = 100, HOURS = 10;
/** Dana’s home town, and what it says about a place a hundred times as big. */
const TOWN = { people: 80_000, count: 15 }, DANA = (PEOPLE / TOWN.people) * TOWN.count;
/** Looked up: people in the area in 2025 and vehicles registered at the end of 2024, and for 2020 the car washes of all kinds in the US and the people who lived there. */
const AREA = { people: 7.9e6, cars: 5.77e6 }, US = { washes: 62_750, people: 331.4e6 };

const cars = (people: number): number => (people * PER_TEN) / 10;
/** Cars washed in a day in the whole area. Thirty days a month is close enough. */
const daily = (people: number, washes = WASHES): number => (cars(people) * washes) / 12 / 30;
/** Two digits are all that a guess deserves: 1,867 is about 1,900. */
const about = (x: number): number => { const k = 10 ** (Math.floor(Math.log10(x)) - 1); return Math.round(x / k) * k; };
const m = (x: number): string => `${n(x / 1e6)} million`;

export const lesson: Lesson = {
  id: 'math.est',
  title: 'How many car washes are there in Houston?',
  blurb: 'Nobody in the room knows. Take it apart, give each guess a reason, and count a second way.',
  minutes: 6,
  steps: [
    text(`Renata closes her folder. “Last one. How many car washes are there in Houston? Take the whole area, about ${n(PEOPLE / 1e6)} million people.”\n\nYou have no idea. She has none either.`),
    ask({
      kind: 'choice', fixed: true, seconds: 25,
      prompt: 'Just the size, from the gut. How many would you say?',
      options: scale([150, 1_500, 15_000, 150_000].map((x) => `About ${n(x)}`), 1, [
        `Even if each car is washed only once a month, each place would have to do about ${n(about(daily(PEOPLE) / 150))} cars a day. That is two a minute for ten hours.`,
        `At one wash a month for each car, that is about ${n(about(daily(PEOPLE) / 1500))} cars a day at each place. You can picture that.`,
        `It is a big city. But at one wash a month for each car, each place would get about ${n(daily(PEOPLE) / 15_000, 0)} cars a day. That would not pay the rent.`,
        `That is one for every ${n(PEOPLE / 150_000, 0)} people. There would be more of them than gas stations and restaurants put together.`,
      ]),
      solution: solution('About 1,500 is the right size.', [
        step('Turn a big number into something you can picture. Here that is one car wash on one day.'),
        step('If you had the size right, good. It is worth very little so far, because Renata cannot tell a good guess from a lucky one.'),
      ]),
    }),
    scene(
      ['renata', 'And how did you get that?'],
      ['theo', 'It felt right.'],
      ['renata', 'Then I still know nothing about you, and next time I’ll ask about elevators. Take it apart, so that I can follow.'],
    ),
    ask({
      kind: 'choice', many: true, seconds: 30,
      prompt: `You have ${n(PEOPLE / 1e6)} million people. Which three numbers take you from there to a count of car washes?`,
      options: [
        { text: 'How many cars they have', correct: true, why: 'It turns people into cars.' },
        { text: 'How often a car is washed', correct: true, why: 'It turns cars into washes.' },
        { text: 'How many cars one site washes in a day', correct: true, why: 'It turns washes into sites, and she asked for sites.' },
        { text: 'What a wash costs', why: 'It gets you to dollars, and she asked for a count. Keep it for her next question.' },
        { text: 'How many square miles the city covers', why: 'It tells you how far people drive to a car wash. How many they need depends on the cars.' },
        { text: 'How many new cars are sold in a year', why: 'Old cars get washed too, so you need every car on the road.' },
      ],
      solution: solution('The cars, how often each is washed, and what one site can do.', [
        step('People to cars, cars to washes, washes to sites. Say these steps before you say any number, so that she can stop you if she would do it another way.'),
      ]),
    }),
    ask({
      kind: 'estimate', seconds: 45,
      prompt: 'Now each number gets a guess, and each guess gets a reason. Take these three. Work it through in your head, say each step out loud, and round as you go. How many car washes is that?',
      show: [{ type: 'table', head: ['The guess', 'Why you can say it'], rows: [[`${PER_TEN} cars for every ten people`, 'Many homes have two. Children have none.'], ['Each is washed once a month', 'Some go every week, and some never do.'], [`${SITE} cars a day at one site`, `One every ${60 * HOURS / SITE} minutes, for ten hours.`]] }],
      label: 'Car washes', unit: 'int', answer: about(daily(PEOPLE) / SITE), factor: 1.25,
      hints: [`Leave the zeros for later. What is ${PER_TEN} tenths of ${n(PEOPLE / 1e6)}?`, `That is ${m(cars(PEOPLE))} cars, so ${m(cars(PEOPLE))} washes a month. How many is that in a day?`],
      solution: solution(`About ${n(about(daily(PEOPLE) / SITE))}.`, [
        step('People to cars.', `${m(PEOPLE)} * ${PER_TEN / 10} = ${m(cars(PEOPLE))}`),
        step('Cars to washes. Once a month each, over 30 days, is a bit under 190,000 a day.', `(${m(cars(PEOPLE))}) / 30 = ${n(Math.round(daily(PEOPLE) / 1e3) * 1e3)}`),
        step('Washes to sites. For 100 a day, take off two zeros.', `${n(Math.round(daily(PEOPLE) / 1e3) * 1e3)} / ${SITE} = ${n(Math.round(daily(PEOPLE) / 1e3) * 1e3 / SITE)}`),
      ]),
    }),
    scene(
      ['renata', `About ${n(about(daily(PEOPLE) / SITE))}. How would you notice if you were ten times off?`],
      ['dana', `Count a second way. I’m from a town of ${n(TOWN.people)} people, and last night I counted the car washes I remember. I got to ${TOWN.count}. Houston is a hundred times as big, so that makes ${n(DANA)}.`],
      ['theo', `One way says ${n(about(daily(PEOPLE) / SITE))} and the other says ${n(DANA)}. For a guess, that is the same number. Now I believe it.`],
    ),
    play({
      title: 'Renata does not believe you',
      text: '“Once a month? I wash mine four times a year.” Put her number in, and watch.',
      dials: [dial('washes', 'Washes a year for each car', 'int', WASHES, [1, 24, 1]), dial('site', 'Cars a day at one site', 'int', SITE, [10, 300, 10])],
      work: ({ washes, site }) => {
        const all = daily(PEOPLE, washes), sites = about(all / site), off = sites / DANA;
        return {
          out: [out('Cars washed a day, in all', about(all), { unit: 'int' }), out('Minutes for each car', (60 * HOURS) / site, { unit: 'num' }), out('Car washes', sites, { unit: 'int', strong: true })],
          say: `Dana’s town says ${n(DANA)}. ${off > 1.5 ? `Your guesses make ${n(off)} times as many.` : off < 1 / 1.5 ? `That is ${n(1 / off)} times as many as your guesses make.` : 'For a guess, that is the same number.'}`,
          chart: { kind: 'bar', title: 'Car washes in Houston', unit: 'int', labels: ['Your guesses', 'Dana’s town'], values: [sites, DANA], highlight: 0 },
        };
      },
      goal: {
        text: `Keep her four washes a year, and get back to about ${n(DANA)}. What must one site be like?`,
        done: ({ washes, site }) => washes === 4 && Math.abs(about(daily(PEOPLE, washes) / site) / DANA - 1) < 0.1,
        hint: 'There are fewer washes to share out, and just as many sites. So each site has fewer cars.',
        after: 'With a third of the washes, the answer was a third too. One guess changed, and you did not have to start again. To get back to about 1,500, one site can only have 40 cars a day, or one every 15 minutes. For a machine next to a gas station you can believe that.',
      },
    }),
    scene(
      ['theo', `I looked things up afterwards. The area had ${m(AREA.people)} people in 2025, and about ${m(AREA.cars)} registered vehicles of all kinds at the end of 2024. That is ${n((10 * AREA.cars) / AREA.people, 0)} for every ten people, so our guess was close.`],
      ['dana', `And a study for the car wash trade group came to about ${n(Math.round(US.washes / 1e3) * 1e3)} in the whole country in 2020. That is one for every ${n(about(US.people / US.washes))} people, so about ${n(about(PEOPLE / (US.people / US.washes)))} here, if Houston is like the rest.`],
      ['renata', `I never needed the real number. I need yours, with a range and your weakest guess. “About ${n(about(daily(PEOPLE) / SITE))}. Half of that or double would not surprise me. I’d look up the ${SITE} cars a day first.” Then stop.`],
    ),
    ask((rng: Rng) => {
      const [place, people, census] = rng.pick([['Phoenix', 5e6, 5.23e6], ['Denver', 3e6, 3.09e6], ['Atlanta', 6.5e6, 6.48e6]] as const), sites = about(daily(people) / SITE), per = about(people / (daily(people) / SITE));
      return {
        kind: 'recall', talk: 45, seconds: 80,
        prompt: `“Good,” says Renata. “Now ${place}, with about ${m(people)} people. How many car washes? From the top, out loud.”`,
        points: [
          { id: 'steps', must: true, text: 'Says the steps first: people, cars, how often each is washed, and how many cars one site does in a day.' },
          { id: 'why', must: true, text: `Gives a reason for a guess, such as one car every ${60 * HOURS / SITE} minutes for ten hours.` },
          { id: 'land', must: true, text: `Lands on a number and a range. With the same guesses it is about ${n(sites)}, and half to double is fair.` },
          { id: 'weak', text: 'Names the guess to look up first, such as the cars a day at one site.' },
          { id: 'second', text: `Checks it a second way: one for every ${n(per)} people or so, held against a town they know.` },
        ],
        solution: solution(`I’d go from people to cars, from cars to washes, and from washes to sites. Say 7 cars for every ten people, because many homes have two and children have none. That’s about ${m(cars(people))} cars. Some are washed every week and some never, so I’ll take once a month. That’s about ${n(about(daily(people)))} a day. One site does a car every six minutes for ten hours, so 100 a day. That makes about ${n(sites)} car washes. Half of that or double wouldn’t surprise me. The 100 a day is the guess I’d look up first.`, [step('Say the steps, give each guess a reason, and land on a number, a range and the weakest guess.'), step(`The people are looked up: ${n(census / 1e6, 2)} million in the ${place} area in July 2025, by the Census Bureau’s estimate.`)]),
        follow: [
          { ask: 'The census counted about 17,600 car washes in the whole country in 2020. So are you far too high?', answer: `It depends on what counts. The census has only the ones with staff on the payroll, and a gas station with a machine is down as a gas station. With those, and with the bays where you do it yourself, a trade study came to about ${n(Math.round(US.washes / 1e3) * 1e3)} that year. I should have asked you what counts before I started.` },
          { ask: 'How would you find the real number?', answer: 'I’d open a map, count them in three neighborhoods that are nothing alike, and scale up by people. That takes an hour. Then I’d call a company that sells soap to car washes, because it knows where its customers are.' },
          { ask: 'And how many tires do those cars go through in a year?', answer: `About one each. Say a set of four lasts four years, so that’s one tire a year for each car. With ${m(cars(people))} cars, that’s about ${m(cars(people))} tires.` },
        ],
      };
    }),
    keep('Houston has something like 1,500 car washes, and nobody wanted the number. Say the steps, give each guess a reason, and check it a second way.'),
  ],
};
