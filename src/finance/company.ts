/**
 * Made-up companies that hold together: a name, a business you can picture, and three to five years of statements that tie.
 * `makeCompany` gives the numbers, and everything else here tells more about the same company. All of it follows from the company's id,
 * so a company that was saved still has the same story, customers, managers, rivals and buyers.
 */
export { makeCompany, storyOf } from './company/make';
export { LAST_YEAR, type CompanyOptions } from './company/plan';
export type { Health, Owner, OwnerKind, Size } from './company/shape';
/** What it is: a paragraph, how its industry works, its segments, customers, managers, and what it counts besides money. */
export { aboutOf, countsOf, customersOf, industryOf, managementOf, segmentsOf, type Customer, type Customers, type Manager, type Segment } from './company/profile';
/** Who owns it and why they might sell. */
export { ownerOf, type Mood, type Ownership } from './company/owner';
/** What others like it trade at and sold for. */
export { peersOf, tradingOf, usualEbitda, type Listing, type PeerCompany } from './company/peers';
export { pastDealsOf, type PastDeal } from './company/deals';
/** The years ahead, as management, an analyst or a lender would have them, and the EBITDA that the seller shows next to the one that holds up. */
export { forecastOf, type Case, type Difference, type DifferenceId, type Outlook } from './company/cases';
export { earningsOf, type AddBack, type Earnings } from './company/earnings';
/** What it is worth, who would buy it, and how much each could pay. */
export { buyersOf, buyoutOf, fundPays, offerAt, worthOf, type Buyer, type Offer, type Way, type Worth } from './company/buyers';
