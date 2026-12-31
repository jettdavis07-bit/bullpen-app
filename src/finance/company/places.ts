/** Cities a company can be based in, with the states next door, so that where it works fits where it is. */
import type { Rng } from '~/core/rng';
import { list } from '~/core/fmt';
import type { Place, Size } from './shape';

type Row = readonly [state: string, near: string, region: string, cities: string];
/** One row for each part of a state: its neighbours, nearest first, and the cities in it. */
const ROWS: readonly Row[] = [
  ['Maine', 'New Hampshire, Massachusetts', 'New England', 'Portland'],
  ['New Hampshire', 'Massachusetts, Vermont, Maine', 'New England', 'Manchester'],
  ['Vermont', 'New Hampshire, New York', 'New England', 'Burlington'],
  ['Massachusetts', 'Connecticut, Rhode Island, New Hampshire', 'New England', 'Worcester, Springfield'],
  ['Rhode Island', 'Massachusetts, Connecticut', 'New England', 'Providence'],
  ['Connecticut', 'Massachusetts, New York, Rhode Island', 'New England', 'Hartford'],
  ['New York', 'Pennsylvania, New Jersey, Connecticut', 'the Northeast', 'Rochester, Syracuse, Buffalo'],
  ['Pennsylvania', 'New Jersey, Maryland, Delaware', 'the Mid-Atlantic', 'Allentown, Lancaster, Scranton'],
  ['Pennsylvania', 'Ohio, West Virginia, New York', 'the Northeast', 'Pittsburgh, Erie'],
  ['Maryland', 'Virginia, Pennsylvania, Delaware', 'the Mid-Atlantic', 'Baltimore'],
  ['Virginia', 'North Carolina, Maryland, West Virginia', 'the Mid-Atlantic', 'Richmond, Roanoke'],
  ['West Virginia', 'Ohio, Kentucky, Pennsylvania', 'the Mid-Atlantic', 'Charleston'],
  ['Ohio', 'Indiana, Michigan, Kentucky', 'the Midwest', 'Akron, Dayton, Toledo, Columbus, Cincinnati, Cleveland'],
  ['Indiana', 'Ohio, Illinois, Kentucky', 'the Midwest', 'Fort Wayne, Evansville, South Bend, Indianapolis'],
  ['Michigan', 'Ohio, Indiana, Wisconsin', 'the Midwest', 'Grand Rapids, Kalamazoo'],
  ['Illinois', 'Wisconsin, Indiana, Iowa', 'the Midwest', 'Rockford, Peoria'],
  ['Wisconsin', 'Minnesota, Illinois, Michigan', 'the Midwest', 'Milwaukee, Green Bay, Appleton'],
  ['Minnesota', 'Wisconsin, Iowa, North Dakota', 'the Midwest', 'Minneapolis, Rochester'],
  ['Iowa', 'Illinois, Nebraska, Minnesota', 'the Midwest', 'Des Moines, Cedar Rapids'],
  ['Missouri', 'Illinois, Kansas, Arkansas', 'the Midwest', 'St. Louis, Springfield, Kansas City'],
  ['Nebraska', 'Iowa, Kansas, South Dakota', 'the Great Plains', 'Omaha, Lincoln'],
  ['Kansas', 'Missouri, Oklahoma, Nebraska', 'the Great Plains', 'Wichita, Topeka'],
  ['South Dakota', 'Nebraska, North Dakota, Minnesota', 'the Great Plains', 'Sioux Falls'],
  ['North Dakota', 'Minnesota, South Dakota, Montana', 'the Great Plains', 'Fargo, Bismarck'],
  ['Kentucky', 'Tennessee, Ohio, Indiana', 'the Southeast', 'Louisville, Lexington'],
  ['Tennessee', 'Kentucky, Georgia, Alabama', 'the Southeast', 'Chattanooga, Knoxville, Nashville'],
  ['Tennessee', 'Mississippi, Arkansas, Kentucky', 'the South', 'Memphis'],
  ['North Carolina', 'South Carolina, Virginia, Tennessee', 'the Southeast', 'Charlotte, Greensboro, Raleigh, Wilmington'],
  ['South Carolina', 'North Carolina, Georgia', 'the Southeast', 'Greenville, Charleston'],
  ['Georgia', 'Florida, Alabama, South Carolina', 'the Southeast', 'Atlanta, Savannah'],
  ['Florida', 'Georgia, Alabama', 'the Southeast', 'Jacksonville, Tampa, Orlando, Miami'],
  ['Alabama', 'Georgia, Tennessee, Mississippi', 'the Southeast', 'Birmingham, Huntsville, Mobile'],
  ['Mississippi', 'Alabama, Louisiana, Tennessee', 'the South', 'Jackson'],
  ['Arkansas', 'Missouri, Oklahoma, Tennessee', 'the South', 'Little Rock, Fort Smith'],
  ['Louisiana', 'Texas, Mississippi, Arkansas', 'the Gulf Coast', 'Baton Rouge, Lafayette, New Orleans, Houma, Shreveport'],
  ['Texas', 'Louisiana, Oklahoma, New Mexico', 'the Gulf Coast', 'Houston, Corpus Christi, San Antonio'],
  ['Texas', 'Oklahoma, Arkansas, Louisiana', 'the South', 'Dallas, Fort Worth, Tyler, Austin'],
  ['Texas', 'New Mexico, Oklahoma, Colorado', 'the Southwest', 'Midland, Odessa, Lubbock'],
  ['Oklahoma', 'Texas, Kansas, Arkansas', 'the Great Plains', 'Oklahoma City, Tulsa'],
  ['New Mexico', 'Texas, Arizona, Colorado', 'the Southwest', 'Albuquerque, Farmington, Santa Fe'],
  ['Arizona', 'Nevada, New Mexico, Utah', 'the Southwest', 'Phoenix, Tucson'],
  ['Nevada', 'California, Arizona, Utah', 'the West', 'Reno, Las Vegas'],
  ['Colorado', 'Wyoming, Utah, New Mexico', 'the Rockies', 'Denver, Colorado Springs, Grand Junction'],
  ['Utah', 'Idaho, Nevada, Colorado', 'the Rockies', 'Salt Lake City, Ogden'],
  ['Wyoming', 'Montana, Colorado, Utah', 'the Rockies', 'Casper, Cheyenne'],
  ['Montana', 'Wyoming, North Dakota, Idaho', 'the Rockies', 'Billings'],
  ['Idaho', 'Washington, Oregon, Utah', 'the Northwest', 'Boise'],
  ['Washington', 'Oregon, Idaho', 'the Northwest', 'Spokane, Tacoma'],
  ['Oregon', 'Washington, Idaho, California', 'the Northwest', 'Portland, Eugene'],
  ['California', 'Nevada, Oregon, Arizona', 'the West', 'Sacramento, Fresno'],
  ['California', 'Nevada, Arizona', 'the West', 'Bakersfield, San Diego, Ventura, Los Angeles'],
];

export const PLACES: readonly Place[] = ROWS.flatMap(([state, near, region, cities]) => cities.split(', ').map((city) => ({ city, state, near: near.split(', '), region })));

/** Places that only a business that asks for them is sent to: towns that live off oil and gas, and a few others. */
const ASKED = new Set(['Houma', 'Lafayette', 'Midland', 'Odessa', 'Farmington', 'Casper', 'Bakersfield', 'Grand Junction', 'Corpus Christi', 'Ventura', 'Bismarck', 'Wilmington', 'Miami', 'Santa Fe', 'Los Angeles', 'Charleston, West Virginia']);

/** A home for the company: one of the cities it has to be in, or anywhere. "Portland, Oregon" says which of two cities with the same name. */
export function placeFor(rng: Rng, homes?: readonly string[]): Place {
  return rng.pick(PLACES.filter((p) => (homes ? homes.includes(p.city) || homes.includes(`${p.city}, ${p.state}`) : !ASKED.has(p.city) && !ASKED.has(`${p.city}, ${p.state}`))));
}

/** People in each state, in millions, rounded, around 2025. */
const PEOPLE: Readonly<Record<string, number>> = { Maine: 1.4, 'New Hampshire': 1.4, Vermont: 0.6, Massachusetts: 7.1, 'Rhode Island': 1.1, Connecticut: 3.7, 'New York': 19.9, 'New Jersey': 9.5, Pennsylvania: 13.1, Delaware: 1.1, Maryland: 6.3, Virginia: 8.8, 'West Virginia': 1.8, Ohio: 11.9, Indiana: 6.9, Michigan: 10.1, Illinois: 12.7, Wisconsin: 6, Minnesota: 5.8, Iowa: 3.2, Missouri: 6.2, Nebraska: 2, Kansas: 3, 'South Dakota': 0.9, 'North Dakota': 0.8, Kentucky: 4.6, Tennessee: 7.2, 'North Carolina': 11, 'South Carolina': 5.5, Georgia: 11.2, Florida: 23.4, Alabama: 5.2, Mississippi: 2.9, Arkansas: 3.1, Louisiana: 4.6, Texas: 31.3, Oklahoma: 4.1, 'New Mexico': 2.1, Arizona: 7.6, Nevada: 3.3, Colorado: 6, Utah: 3.5, Wyoming: 0.6, Montana: 1.1, Idaho: 2, Washington: 8, Oregon: 4.3, California: 39.4 };
/** What one company can sell in a year to each person where it works, in dollars. People spend far more on eating out and on doctors than on pest control. Oil and gas companies work where the oil is, whoever lives there. */
const EACH: Readonly<Record<string, number>> = { restaurants: 40, healthcare: 40, upstream: Infinity, midstream: Infinity, oilfield: Infinity };

/** Where a company of this size works from this place: "Ohio", "Ohio and Indiana", "nine states in and around the Midwest". It takes in more states until there are enough people for its sales. */
export function areaFor(rng: Rng, place: Place, size: Size, sales: number, trade: string): string {
  const all = [place.state, ...place.near], people = sales / (EACH[trade] ?? 15), enough = (n: number): boolean => people <= all.slice(0, n).reduce((a, s) => a + PEOPLE[s], 0);
  if (size !== 'large') {
    let n = size === 'small' ? rng.int(1, 2) : rng.int(2, all.length);
    while (n < all.length && !enough(n)) n++;
    if (enough(n)) return list(all.slice(0, n));
  }
  const wide = [`${rng.pick(['six', 'seven', 'eight', 'nine'])} states in and around ${place.region}`, `${rng.pick(['11', '12', '14', '17', '19'])} states`, list(all)], k = rng.int(0, 2);
  return wide[k === 2 && !enough(all.length) ? 0 : k];
}
