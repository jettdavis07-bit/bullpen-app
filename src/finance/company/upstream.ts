/**
 * Oil and gas producers, and the owners of the minerals under the land. The price is the market’s, so the stories move with what oil and gas
 * did in that year: oil fell in 2015, 2016, 2019, 2020, 2023 and 2025 and rose in 2021, 2022 and 2026. Gas fell in 2019, 2020, 2023 and 2024
 * and rose in 2021, 2022 and 2025. What a company receives moves less than that, because it has hedges and sells a mix.
 */
import type { Plan, Trade } from './shape';

const one = (...ids: readonly string[]) => (p: Plan): boolean => ids.includes(p.business.id);
const kinds = (...ids: readonly string[]) => (p: Plan): boolean => ids.includes(p.business.kind);
const during = (...years: readonly number[]) => (y: number): boolean => years.includes(y);

const gassy = one('marcellus', 'haynesville', 'old-gas-wells');
const oily = (p: Plan): boolean => !gassy(p);
/** Runs its own wells, and so decides when to drill. */
const drills = (p: Plan): boolean => kinds('shale', 'gas')(p) && p.business.id !== 'old-gas-wells';
/** Lives off wells that were drilled long ago. */
const nurses = (p: Plan): boolean => p.business.kind === 'older' || p.business.id === 'old-gas-wells';
const permian = one('midland-basin', 'delaware-basin');

export const upstream: Trade = {
  id: 'upstream', name: 'Oil and gas producers',
  about: 'A producer takes whatever oil and gas sell for that day. It can only choose how much to drill and how cheaply to run its wells. Every well makes less each month, so standing still takes new wells. Banks lend against the value of what is still in the ground, and they work out that limit again twice a year. It is called the borrowing base.',
  season: 'Gas is worth most in the coldest weeks of winter, which is also when wells freeze. Oil sells evenly through the year.',
  gross: [0.15, 0.96], ebitda: [0.06, 0.92],
  sizes: { small: [20, 150], mid: [150, 900], large: [900, 6000] },
  borrows: 0.55, multiple: 4.8, norm: { growth: 0.045, margin: 0.6 }, pays: { growth: 2, margin: 0.9 }, beta: 0.85, putsOff: 0.45, goodwill: false,
  owners: { family: 1.4, founder: 2.4, sponsor: 5.5, employees: 0.1 }, founded: [1952, 2019],
  kinds: {
    shale: { gross: [0.66, 0.78], ebitda: [0.58, 0.71], growth: [0.02, 0.12], ppe: 1.85, dep: 0.26, lease: 0.02, days: [40, 8, 95], accrued: 0.07, perHead: [2200, 4200], goodwill: 0, swing: 0.05 },
    gas: { gross: [0.52, 0.67], ebitda: [0.45, 0.6], growth: [0, 0.09], ppe: 2.1, dep: 0.27, lease: 0.02, days: [40, 6, 85], accrued: 0.06, perHead: [2400, 4600], goodwill: 0, swing: 0.07 },
    older: { gross: [0.42, 0.56], ebitda: [0.34, 0.48], growth: [-0.03, 0.045], ppe: 1.3, dep: 0.13, lease: 0.02, days: [36, 14, 60], accrued: 0.07, perHead: [900, 1700], goodwill: 0, swing: 0.05 },
    minerals: { gross: [0.86, 0.92], ebitda: [0.74, 0.85], growth: [0, 0.1], ppe: 2.8, dep: 0.22, renews: 0.1, lease: 0.01, days: [62, 0, 30], accrued: 0.03, perHead: [6000, 13000], goodwill: 0, swing: 0.05 },
    shares: { gross: [0.7, 0.8], ebitda: [0.62, 0.74], growth: [0.03, 0.14], ppe: 1.85, dep: 0.3, lease: 0.01, days: [58, 0, 70], accrued: 0.04, perHead: [9000, 17000], goodwill: 0, swing: 0.05 },
  },
  careers: {
    chief: ['started as a petroleum engineer on a rig', 'built and sold two smaller producers before this one', 'ran a basin for a large oil company', 'was the chief financial officer first', 'started as a landman who knocked on farmhouse doors'],
    operations: ['drilled 300 wells for a larger company', 'cut the time it takes to drill a well from 20 days to 11', 'started on a pumping crew'],
    sales: ['sold crude for a refiner', 'traded gas at a bank in Houston', 'ran hedging at a larger producer'],
    own: ['Head of land', ['put together most of its leases one ranch at a time', 'spent 15 years buying leases for a larger company', 'knows most of the landowners by first name']],
  },
  leaves: ['found oil closer to its refinery', 'built its own pipeline', 'stopped buying in this basin'],
  premises: 'field office', skips: ['sold-unit', 'slow-payers', 'overstock'],
  turns: [
    {
      id: 'oil-fall', mood: 'bad', weight: 4, when: during(2015, 2016, 2019, 2020, 2023, 2025), needs: oily, does: { price: [-0.19, -0.1], growth: [[-0.04, 0], [-0.04, 0]] },
      say: ['Oil prices fell in {year}, and what it received came down by {price}. {Sales}, and {ebitda}.', 'The price it received fell by {price} in {year}. The wells cost as much to run as before, so {ebitda}.'],
    },
    {
      id: 'oil-rise', mood: 'good', weight: 5, when: during(2021, 2022, 2026), needs: oily, does: { price: [0.11, 0.22] },
      say: ['Oil went up in {year}. Hedges had fixed the price of some of its barrels, so what it received rose by {price}, less than the market did. {Sales}, and {ebitda}.', 'What it received rose by {price} in {year} when oil went up, and the wells cost little more to run. {Gross}.'],
    },
    {
      id: 'hedged-too-low', mood: 'mixed', weight: 3.2, when: during(2021, 2022, 2026), needs: (p) => oily(p) && !kinds('minerals')(p), does: { price: [0.02, 0.045] },
      say: ['Its lenders had asked it to hedge most of its oil, so when prices jumped in {year} those barrels were already sold at the old ones. What it received rose by only {price}. {Sales}.'],
    },
    {
      id: 'gas-fall', mood: 'bad', weight: 4, when: during(2019, 2020, 2023, 2024), needs: gassy, does: { price: [-0.2, -0.11], growth: [[-0.05, -0.01], [-0.03, 0.01]] },
      say: ['A warm winter left too much gas in storage in {year}, and what it received came down by {price}. {Sales}, and {ebitda}.', 'Gas was so cheap in {year} that it shut some wells and waited for a better price. {Sales}, and {ebitda}.'],
    },
    {
      id: 'gas-rise', mood: 'good', weight: 4, when: during(2021, 2022, 2025), needs: gassy, does: { price: [0.12, 0.24] },
      say: ['Gas prices recovered in {year}, with new export plants on the Gulf Coast buying more. What it received rose by {price}. {Sales}, and {ebitda}.', 'What it received for its gas rose by {price} in {year}. {Gross}, and {ebitda}.'],
    },
    {
      id: 'second-rig', mood: 'good', weight: 1.6, needs: drills, does: { builds: [[0.07, 0.12], [0.03, 0.06]], growth: [[0.02, 0.05], [0.07, 0.13]] },
      say: ['It added a second drilling rig in {year}. {Capex}. The oil and gas from those wells came some months after the money went out.', 'It put another rig to work in {year}. {Capex}.'],
    },
    {
      id: 'longer-wells', mood: 'good', weight: 1.4, needs: drills, does: { growth: [[0.035, 0.07], [0.02, 0.05]], gross: [[0.005, 0.015], [0.005, 0.015]] },
      say: ['It started drilling wells three miles long instead of two in {year}. Each foot costs less that way. {Sales}, and {ebitda}.', 'It traded land with a neighbor in {year} so that its wells could run farther. {Sales}, and {ebitda}.'],
    },
    {
      id: 'bought-wells', mood: 'mixed', weight: 2.2, does: { buys: [0.12, 0.42] },
      say: ['It bought {target}, {adds}, for {paid} in {year}. That added {brought} of revenue in the first full year.', 'In {year} it paid {paid} for {target}, {adds}. {Debt}.'],
    },
    {
      id: 'sold-wells', mood: 'mixed', weight: 1.3, needs: (p) => p.business.sheds != null && p.health !== 'strong', does: { sells: true },
      say: ['It sold its {part} for {proceeds} in {year} and used the money to pay down debt. {Debt}.', 'In {year} it sold its {part}, which had brought in {gone} of revenue, for {proceeds}. The money went to its lenders.'],
    },
    {
      id: 'poor-wells', mood: 'bad', weight: 1.8, needs: drills, does: { growth: [[-0.13, -0.075], [-0.06, -0.01]], gross: [[-0.03, -0.01]], builds: [[0.01, 0.03]] },
      say: ['It drilled new wells too close to old ones in {year}, and they took oil and gas from each other. {Sales}, after {capex} of capital spending.', 'The wells it drilled in {year} made less than its engineers had promised. Capital spending came to {capex}, and {sales}.'],
    },
    {
      id: 'lower-limit', mood: 'bad', weight: 1.5, needs: (p) => p.owner.kind !== 'public' && (p.health === 'stretched' || p.health === 'troubled') && !kinds('minerals')(p), does: { growth: [[-0.1, -0.055], [-0.05, 0]], rate: [[0.007, 0.016]] },
      say: ['Its banks valued its reserves again in {year} and lowered its borrowing base, the most it may borrow against them. It drilled less to save cash. {Sales}.', 'Its banks lowered its borrowing base in {year}, and the new loan terms cost {rate} a year instead of {rateWas}. It let a rig go. {Sales}.'],
    },
    {
      id: 'ice-storm', mood: 'bad', weight: 0.9, when: during(2021, 2024, 2026), needs: one('midland-basin', 'delaware-basin', 'eagle-ford', 'anadarko', 'haynesville', 'waterflood'), does: { growth: [[-0.085, -0.05], [0.03, 0.05]], oneOff: [0.015, 0.035] },
      say: ['A winter storm froze its wells and cut the power in {year}. {Sales}, and repairs cost {oneOff}.'],
    },
    {
      id: 'no-room', mood: 'bad', weight: 1.6, when: during(2019, 2020, 2024, 2025, 2026), needs: permian, does: { price: [-0.075, -0.04], growth: [[-0.02, 0]] },
      say: ['The gas pipelines out of West Texas were full for much of {year}, and on some days it had to pay to have its gas taken away. What it received came down by {price}. {Gross}.'],
    },
    {
      id: 'water-limits', mood: 'bad', weight: 1.3, when: (y) => y >= 2022, needs: permian, does: { gross: [[-0.065, -0.04], [-0.02, 0]] },
      say: ['Texas limited the wells that take in salty water after a run of small earthquakes. In {year} it had to pipe its water farther away. {Gross}, and {ebitda}.'],
    },
    {
      id: 'dearer-wells', mood: 'bad', weight: 1.2, when: during(2022, 2025, 2026), needs: drills, does: { builds: [[0.02, 0.04]], gross: [[-0.04, -0.02], [0, 0.01]] },
      say: ['Steel pipe, power and crews all cost more in {year}. Capital spending came to {capex}, or {capexPct} of revenue, and {gross}.'],
    },
    {
      id: 'second-frac', mood: 'good', weight: 2.5, needs: one('eagle-ford', 'bakken', 'haynesville'), does: { builds: [[0.03, 0.06]], growth: [[0.05, 0.09], [0.01, 0.03]] },
      say: ['It went back to old wells in {year} and fractured them a second time, for about half the cost of new ones. {Sales}, and {ebitda}.'],
    },
    {
      id: 'worked-over', mood: 'good', weight: 3, needs: nurses, does: { growth: [[0.04, 0.08], [0.01, 0.03]], gross: [[-0.01, 0], [0.02, 0.04]] },
      say: ['It spent {year} fixing pumps and cleaning out old wells, which is the cheapest oil and gas it can find. {Sales}, and {ebitda}.', 'It got wells going again in {year} that the last owner had given up on. {Sales}.'],
    },
    {
      id: 'broken-down', mood: 'bad', weight: 2, needs: nurses, does: { growth: [[-0.09, -0.05], [0.01, 0.03]], gross: [[-0.08, -0.045], [0.02, 0.05]] },
      say: ['Pumps, pipes and power all cost more in {year}, and wells stood still while they waited for parts. {Sales}, and {ebitda}.', 'A failed compressor took a field offline for {weeks} weeks in {year}. {Sales}, and {gross}.'],
    },
    {
      id: 'late-permits', mood: 'bad', weight: 2, needs: one('dj-basin', 'powder-river', 'delaware-basin'), does: { growth: [[-0.1, -0.06], [0.04, 0.07]] },
      say: ['Its drilling permits came late in {year}, and the rig it had hired stood idle for {weeks} weeks. {Sales}, and {ebitda}.'],
    },
    {
      id: 'two-hurricanes', mood: 'bad', weight: 3, when: during(2020, 2024), needs: one('gulf-shelf'), does: { growth: [[-0.13, -0.07], [0.05, 0.08]], oneOff: [0.03, 0.08] },
      say: ['It had to empty its platforms for hurricanes more than once in {year}. {Sales}, and repairs cost {oneOff}.'],
    },
    {
      id: 'more-drilling', mood: 'good', weight: 3, needs: kinds('minerals'), does: { growth: [[0.08, 0.15], [0.03, 0.06]] },
      say: ['Producers drilled more wells on its land in {year} than in any year before, and it paid nothing for them. {Sales}.', 'A large producer moved two rigs onto its land in {year}. {Sales}, and {ebitda}.'],
    },
    {
      id: 'rigs-left', mood: 'bad', weight: 3, needs: kinds('minerals', 'shares'), does: { growth: [[-0.15, -0.09], [-0.06, -0.02]] },
      say: ['Two producers merged in {year}, and the new company moved its rigs to other land. {Sales}, and {ebitda}.', 'The producer that drills the most of its wells took a year off to pay down debt in {year}. {Sales}.'],
    },
    {
      id: 'good-offers', mood: 'good', weight: 3, needs: kinds('shares'), does: { builds: [[0.07, 0.12]], growth: [[0.05, 0.09], [0.06, 0.12]] },
      say: ['It was offered shares in more wells than usual in {year} and took most of them. {Capex}, and {sales}.'],
    },
  ],
  businesses: [
    {
      id: 'midland-basin', kind: 'shale', sales: [25, 5200], counts: [['Producing wells', [0.9, 1.7]]],
      does: 'drills for oil in the {Midland Basin of West Texas|northern Midland Basin in West Texas}', goods: 'barrels of oil', called: ['Operating', 'Petroleum', 'Energy', 'Resources', 'Exploration'],
      parts: [['Horizontal wells', 84], ['Older vertical wells', 12, 0.65], ['Water disposal wells', 4, 0.8]],
      buyers: ['a refiner on the Gulf Coast', 'a crude oil marketer', 'a gas processor in Midland', 'a trading company in Houston', 'a pipeline company that buys oil at the well'], spread: 'few',
      edge: 'Its land has several layers of oil-bearing rock stacked on top of each other, so one location can hold a dozen wells.',
      watch: 'The best locations get drilled first. A buyer will ask how many good ones are left, and what oil price they need.',
      input: 'drilling and fracturing crews', adds: ['a private producer next door', 'Operating'], sheds: 1, fault: 'a lawsuit with landowners over royalty payments',
      founded: [1978, 2018], homes: ['Midland', 'Houston', 'Fort Worth', 'Dallas', 'San Antonio', 'Austin'],
    },
    {
      id: 'delaware-basin', kind: 'shale', sales: [25, 4800], counts: [['Producing wells', [1.6, 3]]], tune: { growth: [0.03, 0.15], dep: 0.28 },
      does: 'drills for oil and gas in the Delaware Basin of {West Texas and New Mexico|southeastern New Mexico}', goods: 'barrels of oil', called: ['Resources', 'Energy', 'Exploration', 'Oil & Gas', 'Petroleum'],
      parts: [['Horizontal wells', 88], ['Water pipelines', 7, 0.8], ['Older vertical wells', 5, 0.55]],
      buyers: ['a crude oil marketer', 'a gas processor in New Mexico', 'a refiner on the Gulf Coast', 'a trading company in Houston', 'a pipeline company that buys oil at the well'], spread: 'few',
      edge: 'Few places on land have wells this strong. At most oil prices its good ones pay back what they cost in under two years.',
      watch: 'Each barrel of oil comes up with about four barrels of salty water, and local gas has sold for less than nothing.',
      input: 'drilling crews and water disposal', adds: ['a private producer with land next to its own', 'Exploration'], sheds: 1, fault: 'cleaning up a spill of salty water',
      founded: [1988, 2019], homes: ['Midland', 'Houston', 'Fort Worth', 'Dallas', 'Austin', 'Denver'],
    },
    {
      id: 'bakken', kind: 'shale', sales: [25, 4200], counts: [['Producing wells', [0.6, 1.1]]], tune: { growth: [-0.02, 0.07], gross: [0.6, 0.72], ebitda: [0.53, 0.66] }, worth: 0.88,
      does: 'drills for oil in the Bakken shale of {North Dakota|North Dakota and Montana}', goods: 'barrels of oil', called: ['Oil & Gas', 'Petroleum', 'Resources', 'Energy'],
      parts: [['Horizontal wells', 90], ['Shares in other companies’ wells', 6, 1.05], ['Water disposal wells', 4, 0.8]],
      buyers: ['a refiner in the Midwest', 'a crude oil marketer', 'a company that ships oil by rail', 'a gas processor in North Dakota', 'a trading company in Houston'], spread: 'few',
      edge: 'The rock is much the same over a hundred miles, so its engineers know roughly what the next well will make.',
      watch: 'A barrel from North Dakota costs several dollars more to get to a refinery than one from Texas, and most of the best land has been drilled.',
      input: 'drilling crews and trucking', adds: ['a producer selling its last field in the state', 'Petroleum'], sheds: 1, fault: 'a fine for burning off gas',
      season: 'Work slows from January to May, first because of the cold and then because counties limit heavy trucks while the roads thaw.',
      founded: [1986, 2016], homes: ['Denver', 'Bismarck', 'Billings', 'Houston', 'Oklahoma City'],
    },
    {
      id: 'eagle-ford', kind: 'shale', sales: [25, 3600], counts: [['Producing wells', [0.6, 1.15]]], tune: { growth: [-0.01, 0.09] },
      does: 'drills for oil in the Eagle Ford shale {south of San Antonio|in South Texas}', goods: 'barrels of oil', called: ['Petroleum', 'Energy', 'Exploration', 'Resources', 'Operating'],
      parts: [['Oil wells', 78], ['Gas wells', 18, 0.85], ['Old wells in the chalk above', 4, 0.6]],
      buyers: ['a refiner in Corpus Christi', 'a crude oil marketer', 'a company that loads oil onto ships', 'a gas processor in South Texas', 'a trading company in Houston'], spread: 'few',
      edge: 'Its wells are close to the refineries and docks of the Gulf Coast, so it gets a better price than producers inland.',
      watch: 'Most of the land was drilled once before 2015. How well old wells do when they are fractured again is still being learned.',
      input: 'drilling and fracturing crews', adds: ['a private producer in the next county', 'Exploration'], sheds: 1, fault: 'a lawsuit with a rancher over a pipeline leak',
      founded: [1982, 2017], homes: ['Houston', 'San Antonio', 'Corpus Christi', 'Austin'],
    },
    {
      id: 'anadarko', kind: 'shale', sales: [25, 1900], counts: [['Producing wells', [0.3, 0.6]]], tune: { gross: [0.6, 0.72], ebitda: [0.52, 0.64], growth: [-0.03, 0.08], ppe: 1.6 }, worth: 0.85,
      does: 'drills for {oil and gas|gas and light oil} in the Anadarko Basin of western Oklahoma', goods: 'barrels of oil and gas', called: ['Oil & Gas', 'Exploration', 'Energy', 'Petroleum'],
      parts: [['Horizontal wells', 74], ['Older vertical wells', 20, 0.7], ['Gas gathering pipes', 6, 0.8]],
      buyers: ['a refiner in Oklahoma', 'a gas processor in Oklahoma', 'a gas marketer', 'a crude oil marketer', 'a pipeline company that buys oil at the well'], spread: 'few',
      edge: 'It bought much of its land cheaply after 2019, when larger companies had drilled wells here too close together and left.',
      watch: 'The rock changes from one mile to the next, so a good well says less than a buyer would like about the one after it.',
      input: 'drilling and fracturing crews', adds: ['the Oklahoma wells of a larger company', 'Exploration'], sheds: 1, fault: 'a lawsuit over what it takes out of royalty checks',
      founded: [1974, 2017], homes: ['Oklahoma City', 'Tulsa', 'Houston'],
    },
    {
      id: 'dj-basin', kind: 'shale', sales: [25, 2800], counts: [['Producing wells', [0.45, 0.9]]], worth: 0.85,
      does: 'drills for oil and gas in the DJ Basin {north of Denver|of northern Colorado}', goods: 'barrels of oil', called: ['Resources', 'Energy', 'Oil & Gas', 'Petroleum'],
      parts: [['Horizontal wells', 93], ['Older vertical wells', 7, 0.45]],
      buyers: ['a refiner near Denver', 'a gas processor in Colorado', 'a crude oil marketer', 'a pipeline company that buys oil at the well', 'a trading company in Houston'], spread: 'few',
      edge: 'Its wells are shallow and quick to drill, and it already holds the permits for the next three years of work.',
      watch: 'Colorado has some of the strictest drilling rules in the country, and new houses keep going up beside its land.',
      input: 'electricity and drilling crews', adds: ['a private producer with permits in hand', 'Energy'], sheds: 1, fault: 'plugging old wells before a state deadline',
      founded: [1986, 2017], homes: ['Denver'],
    },
    {
      id: 'uinta', kind: 'shale', sales: [25, 1500], counts: [['Producing wells', [1.2, 2.4]]], tune: { growth: [0.03, 0.17], gross: [0.58, 0.7], ebitda: [0.51, 0.63] },
      does: 'drills for waxy crude oil in the Uinta Basin of eastern Utah', goods: 'barrels of waxy oil', called: ['Energy', 'Petroleum', 'Resources', 'Operating'],
      parts: [['Horizontal wells', 82], ['Older vertical wells', 12, 0.6], ['Rail loading', 6, 0.5]],
      buyers: ['a refiner in Salt Lake City', 'a refiner on the Gulf Coast', 'a company that ships oil by rail', 'a crude oil marketer'], spread: 'few',
      edge: 'Its oil has little sulfur in it, refiners in Salt Lake City want it, and few other producers know how to handle it.',
      watch: 'The oil is solid at room temperature, so it has to leave in heated trucks and rail cars, which take several dollars a barrel.',
      input: 'heated trucks and rail cars', adds: ['a private producer on the other side of the river', 'Petroleum'], sheds: 1, fault: 'cleaning up after a truck rolled over',
      founded: [1990, 2018], homes: ['Salt Lake City', 'Denver', 'Houston', 'Grand Junction'],
    },
    {
      id: 'powder-river', kind: 'shale', sales: [25, 950], counts: [['Producing wells', [0.7, 1.5]]], tune: { growth: [0, 0.13], gross: [0.6, 0.72], ebitda: [0.52, 0.64] }, worth: 0.9,
      does: 'drills for oil in the Powder River Basin of {Wyoming|northeastern Wyoming}', goods: 'barrels of oil', called: ['Petroleum', 'Resources', 'Oil & Gas', 'Exploration'],
      parts: [['Horizontal wells', 78], ['Older vertical wells', 22, 0.65]],
      buyers: ['a refiner in Wyoming', 'a refiner in Montana', 'a crude oil marketer', 'a gas processor in Wyoming'], spread: 'few',
      edge: 'Its land holds several layers of oil-bearing rock, and most of it has not been drilled yet.',
      watch: 'Much of the land is federal, and nesting hawks and eagles keep rigs off parts of it from February to July.',
      input: 'drilling and fracturing crews', adds: ['a family-owned producer nearby', 'Oil Company'], sheds: 1, fault: 'cleaning up an old tank site',
      season: 'Rules that protect nesting birds push much of the drilling into the second half of the year.',
      founded: [1968, 2016], homes: ['Casper', 'Denver', 'Cheyenne', 'Billings'],
    },
    {
      id: 'marcellus', kind: 'gas', sales: [30, 4800], counts: [['Producing wells', [2, 3.6]]], worth: 1.12,
      does: 'drills for gas in the Marcellus shale of {northeastern Pennsylvania|southwestern Pennsylvania|Pennsylvania and West Virginia}', goods: 'cubic feet of gas', called: ['Natural Gas', 'Resources', 'Gas Company', 'Energy', 'Appalachian Gas'],
      parts: [['Gas', 86], ['Natural gas liquids', 10, 1.05], ['Water and gathering pipes', 4, 0.9]],
      buyers: ['a gas utility in New Jersey', 'a gas marketer', 'a company that owns power plants', 'a gas utility in Ohio', 'an export plant in Louisiana'], spread: 'few',
      edge: 'Its wells are among the cheapest sources of gas in the country, so it keeps earning when others have to stop.',
      watch: 'The pipelines out of the region are nearly full, so its gas usually sells for less than the price in the news.',
      input: 'pipeline space', adds: ['a private producer in the next county', 'Natural Gas'], sheds: 2, fault: 'repairing landowners’ water wells',
      founded: [1984, 2017], homes: ['Pittsburgh', 'Scranton', 'Erie', 'Houston'],
    },
    {
      id: 'haynesville', kind: 'gas', sales: [30, 3400], counts: [['Producing wells', [1.5, 3]]], tune: { growth: [-0.02, 0.14], ppe: 1.9, dep: 0.32 },
      does: 'drills deep gas wells in the Haynesville shale of {northwest Louisiana|East Texas and northwest Louisiana}', goods: 'cubic feet of gas', called: ['Resources', 'Gas', 'Natural Gas', 'Energy', 'Operating'],
      parts: [['Haynesville wells', 88], ['Shallower gas wells', 12, 0.65]],
      buyers: ['an export plant in Louisiana', 'a gas marketer', 'a company that owns power plants', 'a chemical company on the Gulf Coast', 'a gas utility in Texas'], spread: 'few',
      edge: 'Its wells are a short way from the export plants on the Gulf Coast, which need more gas every year.',
      watch: 'The wells are more than two miles deep and very hot. They cost more than others and make most of their gas in the first two years.',
      input: 'drilling rigs that can stand the heat', adds: ['a private gas producer in East Texas', 'Gas'], sheds: 1, fault: 'fixing a well that blew out',
      founded: [1984, 2018], homes: ['Shreveport', 'Tyler', 'Houston', 'Dallas', 'Fort Worth'],
    },
    {
      id: 'old-gas-wells', kind: 'gas', sales: [30, 1100], counts: [['Wells', [0.009, 0.015]]], worth: 0.85,
      tune: { gross: [0.47, 0.58], ebitda: [0.38, 0.5], growth: [-0.06, 0.01], ppe: 1.5, dep: 0.16, renews: 0.35, perHead: [650, 950] },
      does: 'owns {n} old gas wells in {West Virginia and Kentucky|western Pennsylvania and Ohio|Ohio and West Virginia}', goods: 'cubic feet of gas', called: ['Gas Company', 'Natural Gas', 'Production', 'Oil & Gas'],
      parts: [['Gas', 80], ['Natural gas liquids', 11, 1.05], ['Oil', 9, 1.05]],
      buyers: ['a gas utility in Ohio', 'a gas marketer', 'a city gas department', 'a factory that makes brick', 'a company that owns power plants'], spread: 'some',
      edge: 'Its wells lose only about 5% a year. It hardly needs to drill, and it can hedge its gas years ahead.',
      watch: 'Every one of those wells has to be plugged one day, and that bill may be larger than what it has set aside.',
      input: 'well tenders and trucks', adds: ['the old wells of a larger producer', 'Production'], fault: 'plugging wells ahead of a state deadline',
      founded: [1952, 2012], homes: ['Pittsburgh', 'Erie', 'Birmingham', 'Charleston, West Virginia'],
    },
    {
      id: 'waterflood', kind: 'older', sales: [20, 950], counts: [['Producing wells', [0.12, 0.28]]],
      does: 'pumps water into old oil fields in {West Texas|West Texas and southeastern New Mexico} to push out what is left', goods: 'barrels of oil', called: ['Oil Company', 'Petroleum', 'Operating', 'Production'],
      parts: [['Fields under water', 82], ['Smaller fields', 18, 0.7]],
      buyers: ['a refiner in West Texas', 'a crude oil marketer', 'a refiner on the Gulf Coast', 'a pipeline company that buys oil at the well'], spread: 'few',
      edge: 'Its fields have produced since the 1950s and lose about 8% a year. A new shale well loses more than half in its first.',
      watch: 'Lifting a barrel costs it more than twice what a shale producer pays, so a low oil price hurts here first.',
      input: 'electricity and pump repairs', adds: ['an old field that a larger company no longer wanted', 'Production'], sheds: 1, fault: 'replacing a corroded pipeline',
      founded: [1952, 2015], homes: ['Midland', 'Odessa', 'Fort Worth', 'Dallas', 'Lubbock', 'Houston'],
    },
    {
      id: 'gas-flood', kind: 'older', sales: [40, 1400], counts: [['Producing wells', [0.25, 0.55]]], tune: { gross: [0.4, 0.53], ebitda: [0.32, 0.45], ppe: 1.5, dep: 0.15 },
      does: 'pumps carbon dioxide into old oil fields in {area} to loosen what is left', goods: 'barrels of oil', called: ['Petroleum', 'Resources', 'Energy', 'Oil Company'],
      parts: [['Oil', 90], ['Carbon dioxide sold to others', 10, 0.9]],
      buyers: ['a refiner on the Gulf Coast', 'a crude oil marketer', 'a refiner in the Rocky Mountains', 'a pipeline company that buys oil at the well'], spread: 'few',
      edge: 'It owns the pipeline that brings the carbon dioxide, and it earns a tax credit for some of what stays underground.',
      watch: 'Carbon dioxide and electricity cost about the same at any oil price, so its profit swings more than its revenue.',
      input: 'electricity and carbon dioxide', adds: ['an old oil field with a pipeline nearby', 'Petroleum'], sheds: 1, fault: 'sealing old wells that leaked',
      founded: [1974, 2014], homes: ['Houston', 'Dallas', 'Midland', 'Casper', 'Denver', 'Jackson'],
    },
    {
      id: 'heavy-oil', kind: 'older', sales: [30, 1100], counts: [['Producing wells', [0.12, 0.25]]], tune: { gross: [0.4, 0.52], ebitda: [0.31, 0.43], growth: [-0.05, 0.02], ppe: 1.15 }, worth: 0.8,
      does: 'steams heavy oil out of shallow fields near {Bakersfield|Bakersfield, California}', goods: 'barrels of heavy oil', called: ['Oil Company', 'Petroleum', 'Resources', 'Operating'],
      parts: [['Heavy oil', 88], ['Electricity from its steam plants', 7, 0.6], ['Gas', 5, 0.8]],
      buyers: ['a refiner near Los Angeles', 'a refiner in Bakersfield', 'a refiner near San Francisco', 'a crude oil marketer'], spread: 'few',
      edge: 'It knows these fields better than anyone, and California refineries pay close to the world price for oil from next door.',
      watch: 'California can hold up new wells for years, and refineries in the state keep closing.',
      input: 'gas to make steam', adds: ['a lease that a larger company was leaving', 'Oil Company'], sheds: 1, fault: 'plugging idle wells that the state had on its list',
      founded: [1952, 2008], homes: ['Bakersfield', 'Ventura'],
    },
    {
      id: 'gulf-shelf', kind: 'older', sales: [40, 1200], counts: [['Producing wells', [1.8, 3.8]]], tune: { gross: [0.42, 0.57], ebitda: [0.32, 0.46], growth: [-0.05, 0.07], ppe: 1.3, dep: 0.2, perHead: [900, 1500] }, worth: 0.75,
      does: 'produces oil and gas from old platforms in the shallow Gulf {off Louisiana|off Louisiana and Texas}', goods: 'barrels of oil', called: ['Offshore', 'Energy', 'Exploration', 'Petroleum'],
      parts: [['Oil', 70], ['Gas', 24, 0.8], ['Fees for use of its pipelines', 6, 1.2]],
      buyers: ['a refiner in Louisiana', 'a crude oil marketer', 'a gas marketer', 'a trading company in Houston', 'a gas processor on the coast'], spread: 'few',
      edge: 'Larger companies wanted to be rid of these platforms, so it bought them for little and keeps finding oil they missed.',
      watch: 'Every platform has to be taken out one day, and insurers want more cash before they will guarantee that work.',
      input: 'boats, helicopters and insurance', adds: ['a group of platforms and the wells under them', 'Offshore'], sheds: 1, fault: 'removing a platform that a storm had bent',
      season: 'Hurricanes between June and November can empty the platforms for days or weeks.',
      founded: [1976, 2014], homes: ['Houston', 'Lafayette', 'New Orleans', 'Houma'],
    },
    {
      id: 'salt-domes', kind: 'older', sales: [20, 420], counts: [['Producing wells', [0.7, 1.6]]], tune: { gross: [0.5, 0.63], ebitda: [0.4, 0.53], growth: [-0.05, 0.1], ppe: 1.15, dep: 0.18 },
      does: 'drills for oil around old salt domes on the {Texas|Louisiana|Texas and Louisiana} coast', goods: 'barrels of oil', called: ['Oil Company', 'Exploration', 'Oil & Gas', 'Petroleum'],
      parts: [['Oil', 82], ['Gas', 18, 0.8]],
      buyers: ['a refiner in Houston', 'a refiner in Lake Charles', 'a crude oil marketer', 'a pipeline company that buys oil at the well'], spread: 'few',
      edge: 'It has new underground pictures of fields that others gave up on in the 1980s, and it finds pockets they missed.',
      watch: 'One dry hole can cost a quarter’s profit, and two or three wells bring in much of its oil.',
      input: 'drilling rigs and well repairs', adds: ['a family that owned old fields nearby', 'Oil Company'], sheds: 1, fault: 'plugging a well that had started to leak',
      founded: [1954, 2012], homes: ['Houston', 'Lafayette', 'Corpus Christi', 'Baton Rouge', 'Shreveport'],
    },
    {
      id: 'permian-royalties', kind: 'minerals', sales: [20, 1300], counts: [['Wells that pay it', [0.014, 0.032]]], worth: 1.4,
      does: 'owns the rights to oil and gas under land in {the Permian Basin|West Texas and New Mexico} and takes a share of what others produce', goods: 'barrels of oil', called: ['Minerals', 'Royalties', 'Royalty Partners', 'Mineral Partners'],
      parts: [['Royalties', 91], ['Payments for signing leases', 6, 1.08], ['Fees for roads and pipelines', 3, 1]],
      buyers: ['a large shale producer', 'a private producer'], through: [['Oil', 79], ['Natural gas liquids', 13], ['Natural gas', 8]],
      edge: 'It gets a share of every barrel and pays nothing for the drilling, so most of its revenue ends up as cash.',
      watch: 'It cannot make anyone drill. If producers move their rigs to other land, its checks get smaller.',
      input: 'taxes on production', adds: ['an owner of royalties in the next county', 'Minerals'], fault: 'a dispute over who owned a tract of land',
      founded: [1998, 2019], homes: ['Midland', 'Houston', 'Dallas', 'Fort Worth', 'Austin', 'Denver'],
    },
    {
      id: 'old-royalties', kind: 'minerals', sales: [20, 700], counts: [['Wells that pay it', [0.0032, 0.008]]], tune: { growth: [-0.03, 0.06], ppe: 2.4, dep: 0.2 }, worth: 1.3,
      does: 'collects royalties from oil and gas wells in {nine|11|14} states', goods: 'barrels of oil and gas', called: ['Royalty Company', 'Royalties', 'Minerals', 'Royalty Partners', 'Land & Royalty'],
      parts: [['Royalties', 93], ['Payments for signing leases', 7, 1.08]],
      buyers: ['a large shale producer', 'a private producer'], through: [['Oil', 56], ['Natural gas', 30], ['Natural gas liquids', 14]],
      edge: 'Its checks come from thousands of wells run by hundreds of companies, so no single one matters much.',
      watch: 'Old wells make less every year. It has to keep buying to stay the same size, and sellers know what royalties are worth.',
      input: 'taxes on production', adds: ['a family trust with royalties in several states', 'Royalties'], fault: 'chasing producers that had underpaid it',
      founded: [1952, 2015], homes: ['Fort Worth', 'Dallas', 'Houston', 'Oklahoma City', 'Tulsa', 'Denver'],
    },
    {
      id: 'shares-of-wells', kind: 'shares', sales: [20, 2100], counts: [['Wells it owns a part of', [0.05, 0.13]]], worth: 0.85,
      does: 'owns small shares of {shale wells|oil wells in Texas and North Dakota|shale wells in four basins} that other companies drill and run', goods: 'barrels of oil', called: ['Resources', 'Energy Partners', 'Oil & Gas', 'Petroleum Partners'],
      parts: [['Permian Basin wells', 52], ['North Dakota wells', 30, 0.95], ['Other wells', 18, 0.95]],
      buyers: ['a large shale producer', 'a private producer'], through: [['Oil', 76], ['Natural gas', 14], ['Natural gas liquids', 10]],
      edge: 'It sees offers for hundreds of wells a year, takes shares in the best ones, and needs only a small office to do it.',
      watch: 'When someone proposes a well it has about 30 days to pay its share or stay out, whatever its own cash looks like.',
      input: 'its share of drilling costs', adds: ['a fund that owned shares in the same wells', 'Energy Partners'], sheds: 2, fault: 'a dispute with an operator over well costs',
      founded: [1994, 2019], homes: ['Denver', 'Houston', 'Dallas', 'Minneapolis', 'Midland', 'Fort Worth'],
    },
  ],
};
