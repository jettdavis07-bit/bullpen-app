/** What two businesses of the same kind have in common, in one sentence, so that a student can see why the price of one says something about the other. */
import type { Rich } from '~/core/exercise';
import type { Business } from './shape';

/** Kinds that hold more than one way of making money. Two businesses from different groups share an industry and no more than that. */
const GROUPS: Readonly<Record<string, readonly (readonly string[])[]>> = {
  'consumer/home': [['candles', 'cleaners'], ['cookware', 'mattresses', 'patio', 'strollers']],
  'distribution/trade': [['gloves', 'hair-color', 'pools', 'paper-towels', 'brake-parts'], ['beer']],
  'industrial/metal': [['castings', 'gears'], ['aircraft-bolts']],
  'industrial/materials': [['trusses', 'precast'], ['caps', 'boxes'], ['powder-coat']],
  'healthcare/support': [['medical-billing'], ['travel-nurses'], ['sterile-trays']],
  'services/crews': [['janitors', 'grounds', 'guards', 'heating-service'], ['refinery-cleaning'], ['call-centers']],
  'services/routes': [['uniforms', 'shredding', 'pest-control', 'sprinklers'], ['dumpsters']],
  'distribution/bulk': [['steel'], ['solvents'], ['fuel'], ['seed-feed']],
  'restaurants/quick': [['hamburger-franchisee', 'chicken-fingers', 'pizza-delivery'], ['airport-food']],
  'media/producers': [['workbooks', 'childrens-books'], ['home-shows', 'subtitles'], ['sound-stages', 'movie-theaters'], ['podcasts']],
};

/** One sentence for every kind that holds more than one business, true of each of them. A group goes by its first business. */
export const SHARED: Readonly<Record<string, Rich>> = {
  'industrial/flow': 'Both make equipment that moves liquids and gas, and both sell spare parts for it for decades.',
  'industrial/metal/castings': 'Both make heavy metal parts to order for makers of large machines, and both need a full shop to earn money.',
  'industrial/machines': 'Both build machines that a customer buys once in many years and puts off when business is slow.',
  'industrial/electrical': 'Both make electrical equipment that has to be certified before a plant may use it.',
  'industrial/materials/trusses': 'Both sell heavy pieces to builders, and nobody trucks those far, so both follow construction in their own part of the country.',
  'industrial/materials/caps': 'Both make packaging by the truckload, much of it for food, so orders are steady and the price of plastic or paper decides the margin.',
  'consumer/food': 'Both make packaged food, and both have to win a place on a crowded shelf.',
  'consumer/home/candles': 'Both make small things for the home that get used up and bought again.',
  'consumer/home/cookware': 'Both sell things for the home that last for years, so people buy them when they move, marry or have a child.',
  'consumer/outdoor': 'Both sell things for weekends outdoors, which people can put off when money is short.',
  'consumer/apparel': 'Both sell clothes and shoes for work and school, which people replace when they wear out, whatever the fashion is.',
  'consumer/personal': 'Both sell bottles that are empty after a month or two, mostly through drugstores.',
  'healthcare/clinics': 'Both run many small clinics, and each one earns more as its rooms fill up.',
  'healthcare/home': 'Both look after patients outside a hospital, and Medicare and insurers set what they are paid.',
  'healthcare/devices': 'Both make things that hospitals buy, often through groups that buy for hundreds of them at once.',
  'healthcare/labs': 'Both are paid by the test or by the study, and their costs hardly move when there is less to do.',
  'software/office': 'Both sell software that a small office runs its whole day on, so customers rarely leave.',
  'software/enterprise': 'Both sell large systems to customers that take a year to decide and then stay for ten.',
  'software/settled': 'Both sell software that a small group of specialists has used for decades, so sales are steady and grow slowly.',
  'software/security': 'Both sell protection, which customers cut last when money is short.',
  'software/payments': 'Both sell software to small organizations and also earn something on the payments that run through it.',
  'services/crews/janitors': 'Both sell the work of large crews on yearly contracts, so wages decide the margin.',
  'services/staffing': 'Both supply people by the hour and keep the difference between what the client pays and what the worker gets.',
  'services/testing': 'Both are paid for tests that rules or insurers ask for, so the work comes in good years and in bad ones.',
  'services/engineers': 'Both sell the hours of engineers, so what counts is how many of those hours are billed.',
  'services/routes/uniforms': 'Both send trucks along the same routes again and again, and one more customer on a route costs little to serve.',
  'distribution/plants': 'Both keep parts in stock that a customer needs the same day, because a missing one stops the work.',
  'distribution/building': 'Both supply contractors from local branches, so both follow construction and repairs.',
  'distribution/food': 'Both deliver food on thin margins, and both live on full trucks.',
  'distribution/trade/gloves': 'Both sell what a trade uses up every week, to thousands of customers who each buy a little.',
  'restaurants/quick/hamburger-franchisee': 'Both sell quick, cheap meals from many small places, and food and wages take most of each dollar.',
  'restaurants/fresh': 'Both sell fresh meals at a counter, for a few dollars more than fast food.',
  'restaurants/dining': 'Both run restaurants where guests sit down and are served, so wages and full tables decide what is left.',
  'restaurants/treats': 'Both sell small treats from small shops, with a high margin on each one and a lot of them to sell.',
  'restaurants/franchisor': 'Both collect a share of the sales of restaurants that other people own and pay for.',
  'media/stations': 'Both own stations and sell time on them to advertisers, with more of it in election years.',
  'media/outdoor': 'Both sell space to advertisers in places where people cannot help looking.',
  'media/printed': 'Both live on readers and on advertisers, and print brings in a little less every year.',
  'media/trade': 'Both sell news, prices or meetings to people in one trade, and the employer usually pays.',
  'media/agencies': 'Both are paid by other businesses to bring in customers, and lose the work when a client cuts its budget.',
  'media/producers/workbooks': 'Both publish books for children, which keep selling for years after they are written.',
  'media/producers/home-shows': 'Both are paid to finish shows for television and streaming, so both depend on how many are ordered.',
  'media/producers/sound-stages': 'Both own buildings that earn money only when there are films, so both had a bad year when the studios stopped.',
  'upstream/shale': 'Both drill shale wells, which give most of what they have in the first years, so both have to keep drilling.',
  'upstream/gas': 'Both sell gas and little else, so both move with its price.',
  'upstream/older': 'Both own old fields that give a little every year for a long time and cost a lot to keep running.',
  'upstream/minerals': 'Both own the rights under the land and take a share of what others produce, without paying for the wells.',
  'midstream/gathering': 'Both are paid for what they collect from wells, so both depend on how much is drilled nearby.',
  'midstream/processing': 'Both sell propane, so its price reaches their profit faster than at a company that only charges for moving it.',
  'midstream/storage': 'Both charge for the use of tanks, docks and plants that others need, mostly on long contracts.',
  'midstream/pipelines': 'Both charge for space in a pipe, mostly under contracts that are paid whether it is used or not.',
  'oilfield/drilling': 'Both rent out expensive machines with a crew by the day, and both earn nothing on the days they stand still.',
  'oilfield/field': 'Both send crews and trucks to well sites, where many small rivals keep prices low.',
  'oilfield/completions': 'Both work on new wells, so both stop when drilling stops.',
  'oilfield/rentals': 'Both rent out equipment by the day to well sites, so what counts is how much of it is out.',
  'oilfield/equipment': 'Both sell what wells need, and have fewer people in the field than a service company.',
};

export const placeOf = (trade: string, b: Business): string => { const at = `${trade}/${b.kind}`, group = GROUPS[at]?.find((g) => g.includes(b.id)); return group ? `${at}/${group[0]}` : at; };
/** The sentence for two businesses of one trade that earn their money the same way, and null for two that do not. */
export function sharedBy(trade: string, a: Business, b: Business): Rich | null {
  const at = placeOf(trade, a);
  return at === placeOf(trade, b) ? SHARED[at] ?? null : null;
}
