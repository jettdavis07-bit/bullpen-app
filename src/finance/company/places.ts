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

/** Where a company of this size works from this place: "Ohio", "Ohio and Indiana", "nine states in the Midwest". */
export function areaFor(rng: Rng, place: Place, size: Size): string {
  const all = [place.state, ...place.near];
  if (size === 'small') return list(all.slice(0, rng.int(1, 2)));
  if (size === 'mid') return list(all.slice(0, rng.int(2, all.length)));
  return rng.pick([`${rng.pick(['six', 'seven', 'eight', 'nine'])} states across ${place.region}`, `${rng.pick(['11', '12', '14', '17', '19'])} states`, list(all)]);
}
