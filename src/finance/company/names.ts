/**
 * Invented names: companies, tickers, funds and people. The words were picked to stay clear of well-known companies and brands,
 * and a test compares what comes out with a list of them. Family names fit the part of the country, because that is what makes a name believable.
 */
import type { Rng } from '~/core/rng';
import type { Industry } from '../types';
import type { OwnerKind, Place } from './shape';

const words = (s: string): readonly string[] => s.split(' ');

const FAMILIES = words('Abernathy Alcott Aldridge Ansley Averill Bascom Beckett Birdsall Blaisdell Brackett Bramwell Cantrell Cawley Colburn Corrigan Crandall Crowell Dabney Darrow Denholm Dorsey Drummond Dunning Eckert Ellery Farrow Fielding Forsythe Garrity Gifford Griswold Haddon Halstead Hargrove Harlan Hartwell Haskell Hendry Holcomb Jessup Kendrick Kettering Langford Lathrop Lowry Mabry Maddox Marlow Merritt Middleton Ormond Osgood Penrose Pickett Quimby Ridley Rowland Seward Sibley Stratton Thayer Tilden Trask Tuttle Upton Wainwright Whitaker Whitcomb Wickham Wolcott Yancey');
/** Family names that turn up more in one part of the country, by state. */
const LOCAL: readonly (readonly [states: string, names: readonly string[]])[] = [
  ['Louisiana Mississippi', words('Arceneaux Broussard Dugas Fontenot Guidry Landreneau Robichaux Thibodeaux Trahan')],
  ['Texas New-Mexico Arizona', words('Armijo Burleson Cantu Delgado Escobedo Luckett McCrary Montoya Stallings Trevino Villarreal')],
  ['Minnesota Wisconsin North-Dakota South-Dakota Iowa Nebraska', words('Dietrich Halvorsen Haugen Krueger Lindgren Nygaard Schroeder Steffen Vandermeer')],
  ['Ohio Michigan Illinois Indiana Pennsylvania', words('Haupt Kaczmarek Kowalski Novak Oberlin Schroeder Steffen Vandermeer Zielinski')],
  ['New-York Massachusetts Connecticut Rhode-Island New-Hampshire Maine Vermont Maryland', words('Cavanaugh Donnelly Ferrante Gagnon Moretti Ouellette Pellegrini Santoro')],
  ['Tennessee Kentucky Alabama Georgia Arkansas Missouri Oklahoma Kansas South-Carolina North-Carolina Virginia Florida', words('Culpepper Gentry Harkness Ledbetter Mayhew Satterfield Tisdale Tolliver')],
  ['California Washington Oregon Utah Idaho Nevada Colorado Wyoming Montana', words('Avila Christensen Esparza Ishikawa Jorgensen Medeiros Nakagawa Olmstead Sandhu Vartanian')],
];
const localNames = (state: string): readonly string[] => LOCAL.find(([states]) => states.split(' ').includes(state.replace(' ', '-')))?.[1] ?? [];

const LAND = words('Alder Bramble Briar Cedar Copper Cottonwood Dogwood Elk Fern Flint Hawthorn Heron Hickory Kestrel Lantern Larch Laurel Linden Marsh Osprey Otter Pecan Plover Quail Quarry Sable Slate Spruce Sycamore Tamarack Thistle Timber Walnut Willow Wren');
const FEATURE = words('Bend Bluff Branch Brook Crossing Ferry Fork Gap Harbor Hollow Junction Landing Meadow Point Prairie Ridge Run Spring Station');
const TOWNS = words('Ashmont Bexhill Brantwood Dunmere Eastbrook Fairhaven Glenrock Harrowgate Kelmscott Kingsmere Larkmoor Longmeadow Marbury Ravenna Rushford Selwood Thornbury Tolland Underhill Westmere Wexcombe Winterbourne Woodmere Yarrow');
const COINED = words('Backstay Brasstack Cairnwell Datavane Docketry Evenrow Everbolt Fairgrid Fernbase Fieldpost Gridwell Halfpage Hingepoint Jobtrail Keelson Kilnwork Lanternly Ledgerwell Loomgate Loopstone Marlbeck Mortise Nightdesk Northbench Oakledger Paywright Plainsheet Planwright Portolan Quillgate Quorumly Rackside Rosterfield Sandglass Slatebox Tabkeeper Tallyhouse Trellisway Understory Vantry Windrow Yardarm');
/** Words that are already the name of something well known when they stand together. */
const TAKEN = new Set(['Cedar Point', 'Elk Fork', 'Marsh Harbor', 'Timber Ridge', 'Spruce Point', 'Slate Run', 'Laurel Ridge', 'Copper Ridge']);

/** How often names start with a family, a place on the map, a town, or a made-up word. */
const STYLE: Record<Industry, readonly [family: number, land: number, town: number, coined: number]> = {
  industrial: [5, 2, 2, 0], consumer: [4, 4, 2, 0], healthcare: [1, 5, 4, 0], software: [0, 0, 1, 6], services: [4, 3, 2, 0], distribution: [6, 2, 2, 0],
  restaurants: [4, 4, 1, 0], media: [3, 3, 3, 0], upstream: [3, 6, 1, 0], midstream: [1, 6, 3, 0], oilfield: [6, 3, 1, 0],
};

export interface Named { name: string; /** The words that make it different from other companies. */ first: string; /** The family in the name, when there is one. */ family: string | null }

/** A name for a company. `avoid` holds first words that are taken, so that two companies on one page are easy to tell apart. */
export function nameFor(rng: Rng, o: { industry: Industry; called: readonly string[]; place: Place; owner: OwnerKind; large?: boolean }, avoid: ReadonlySet<string> = new Set()): Named {
  const [family, land, town, coined] = STYLE[o.industry], local = localNames(o.place.state), ending = rng.pick(o.called);
  for (let tries = 0; ; tries++) {
    const style = o.owner === 'family' ? 0 : rng.weighted([0, 1, 2, 3], (i) => [family, land, town, coined][i]);
    const surname = local.length && rng.chance(0.45) ? rng.pick(local) : rng.pick(FAMILIES);
    const first = style === 0 ? surname : style === 1 ? `${rng.pick(LAND)} ${rng.pick(FEATURE)}` : rng.pick(style === 2 ? TOWNS : COINED);
    const clash = first.split(' ').some((w) => avoid.has(w) || ending.split(' ').includes(w));
    if ((clash || TAKEN.has(first)) && tries < 60) continue;
    const pair = style === 0 && rng.chance(0.12) ? ` ${rng.pick(['Brothers', '& Sons', `& ${rng.pick(FAMILIES.filter((f) => f !== first))}`])}` : '';
    const group = o.large && !/s$/.test(ending) && rng.chance(0.35) ? ' Group' : '';
    return { name: `${first}${pair} ${ending}${group}`, first, family: style === 0 ? surname : null };
  }
}

/** Tickers of large companies, so that none of ours is one of them. */
const REAL = new Set(words(
  'AAPL ABBV ABNB ABT ACGL ACN ADBE ADI ADM ADP ADSK AEE AEP AES AFL AIG AIZ AJG AKAM ALB ALGN ALL ALLE AMAT AMCR AMD AME AMGN AMP AMT AMZN ANET ANSS AON AOS APA APD APH APO APTV ARE ATO AVB AVGO AVY AWK AXON AXP AZO BAC BALL BAX BBWI BBY BDX BEN BIIB BIO BKNG BKR BLDR BLK BMY BRO BSX BWA BXP CAG CAH CARR CAT CBOE CBRE CCI CCL CDNS CDW CEG CFG CHD CHRW CHTR CINF CLX CMCSA CME CMG CMI CMS CNC CNP COF COO COP COR COST CPAY CPB CPRT CPT CRL CRM CRWD CSCO CSGP CSX CTAS CTRA CTSH CTVA CVS CVX CZR DAL DAY DECK DELL DFS DGX DHI DHR DIS DLR DLTR DOC DOV DOW DPZ DRI DTE DUK DVA DVN DXCM EBAY ECL EFX EIX ELV EMN EMR ENPH EOG EPAM EQIX EQR EQT ERIE ESS ETN ETR EVRG EXC EXE EXPD EXPE EXR FANG FAST FCX FDS FDX FFIV FICO FIS FITB FMC FOX FOXA FRT FSLR FTNT FTV GDDY GEHC GEN GEV GILD GIS GLW GNRC GOOG GOOGL GPC GPN GRMN GWW HAL HAS HBAN HCA HES HIG HII HLT HOLX HON HPE HPQ HRL HSIC HST HSY HUBB HUM HWM IBM ICE IDXX IEX IFF INCY INTC INTU INVH IPG IQV IRM ISRG ITW IVZ JBHT JBL JCI JKHY JNJ JNPR JPM KDP KEY KEYS KHC KIM KKR KLAC KMB KMI KMX KVUE LDOS LEN LHX LII LIN LKQ LLY LMT LNT LOW LRCX LULU LUV LVS LYB LYV MAA MAR MAS MCD MCHP MCK MCO MDLZ MDT MET META MGM MHK MKC MKTX MLM MMC MMM MNST MOH MOS MPC MPWR MRK MRNA MSCI MSFT MSI MTB MTCH MTD NCLH NDAQ NDSN NEE NEM NFLX NKE NOC NOW NRG NSC NTAP NTRS NUE NVDA NVR NWS NWSA NXPI ODFL OKE OMC ORCL ORLY OTIS OXY PANW PARA PAYC PAYX PCAR PCG PEG PEP PFE PFG PGR PHM PKG PLD PLTR PNC PNR PNW PODD POOL PPG PPL PRU PSA PSX PTC PWR PYPL QCOM RCL REG REGN RJF RMD ROK ROL ROP ROST RSG RTX RVTY SBAC SBUX SCHW SHW SJM SLB SMCI SNA SNPS SOLV SPG SPGI SRE STE STLD STT STX STZ SWK SWKS SYF SYK SYY TAP TDG TDY TECH TEL TER TFC TGT TJX TKO TMO TMUS TPL TPR TRGP TRMB TROW TRV TSCO TSLA TSN TTD TTWO TXN TXT TYL UAL UBER UDR UHS ULTA UNH UNP UPS URI USB VICI VLO VLTO VMC VRSK VRSN VRTX VST VTR VTRS WAB WAT WBA WBD WDAY WDC WEC WELL WFC WMB WMT WRB WSM WST WTW WYNN XEL XOM XYL YUM ZBH ZBRA ZTS ' +
  'AAL AAP ACI ACM AGCO AGNC ALK ALLY ALNY APP ARMK ASH ATI ATR AVT AXTA AYI BAH BBIO BERY BFAM BILL BMRN BOX BRK BRKR BRX BURL BYD CACI CAR CART CASY CAVA CBSH CELH CFR CGNX CHDN CHE CHH CHK CHRD CHWY CIEN CIVI CLF CLH CNA CNH CNM CNX COHR COIN COLB COLM COTY CPNG CRC CRI CROX CRS CUBE CVNA CWST DAR DBX DCI DDOG DINO DKNG DKS DNB DOCS DOCU DOX DRS DTM DUOL EAT EHC ELAN ELF ELS EME ENTG EPR EQH ESTC ETSY EVR EXAS EXEL EXP FAF FBIN FCN FFIN FIVE FIVN FIX FLEX FLO FLR FLS FNB FND FNF FRPT FTI FYBR GAP GATX GGG GLPI GME GMED GNTX GPK GPS GTES GTLS GTM GWRE HALO HASI HEI HGV HLI HLNE HOG HOOD HQY HRB HRI HUBS HUN HXL IBKR IDA ILMN INGR INSM IONQ IOT IPGP IRDM ITT JAZZ JEF JLL JWN KBH KBR KEX KNSL KNTK KNX KRG KSS LAD LAMR LCII LEA LECO LFUS LNG LOPE LPLA LPX LSCC LSTR MANH MASI MAT MEDP MIDD MKSI MORN MOD MPW MRO MSA MSGS MSM MSTR MTDR MTG MTN MTSI MTZ MUR MUSA NBIX NEU NFG NLY NNN NOV NTNX NTRA NVST NVT NWL NXST NYT OGE OGN OHI OKTA OLED OLLI OLN ONTO OPCH ORI OSK OVV OWL PAA PAG PATH PBF PCTY PCVX PEGA PEN PFGC PII PINS PLNT PNFP POR POST PRGO PRI PSN PSTG PVH QLYS QRVO RBA RBLX RDDT REXR RGA RGEN RGLD RIVN RKT RLI RNR ROIV ROKU RPM RRC RVMD RYAN SAIA SAIC SAM SCCO SCI SEE SEIC SFM SITE SKX SLGN SLM SMAR SMG SNAP SNDR SNOW SNX SOFI SON SPOT SPXC SRPT SSB SSD SSNC STAG STRL SWN SWX TEAM TEX TFX THC THO TKR TNET TOL TOST TPX TREX TRU TTC TTEK TWLO TXRH UAA UGI UHAL ULS UMBF UNM USFD UTHR UWMC VAL VEEV VFC VIRT VKTX VMI VNO VNOM VNT VOYA VVV WAL WBS WCC WEN WEX WFRD WHR WING WLK WMG WMS WPC WSC WSO WTFC WTRG WTS WWD XPO XRAY YETI YUMC ZION ' +
  'ASML TSM NVO SAP SHEL TTE HMC SONY RIO BHP BABA PDD BIDU NTES MELI SHOP BMO BNS ENB TRP CNQ CVE IMO CNI HSBC UBS BCS LYG NWG ING SAN BBVA ITUB VALE PBR ABEV INFY WIT HDB IBN STLA RACE GSK AZN SNY NVS NOK ERIC ARM ' +
  'AROC BKV BTU CLB CLR COG CPE CRGY CRK DEN DKL ENLC EPD ERF ESTE ETRN FET GEL GLNG GPOR GPRE HEP HESM HLX HPK KGS KOS KRP LBRT LPI MGY MNRL MPLX NBR NEX NEXT NGL NINE NOG NRT OAS OII OIS PARR PBA PDCE PDS PTEN PUMP PVAC PXD REI RES RIG ROCC SBOW SDRL SMLP SOI STNG SUN TALO TDW TELL TGS TTI USAC VET VTLE WES WHD WKC WLL WTI WTTR XEC XPRO',
));
const UNFIT = /^(ASS|TIT|CUM|FAG|JEW|GUN|DIE|FAT|GAY|HAG|HOE|PIG|PEE|POO|SEX|KKK|WTF|BUM|SAD|BAD|ILL|SIN)|DEAD|HELL|DAMN|CRAP|SHIT|FUCK|TITS|COCK|DICK|CUNT|SLUT|PISS|ARSE|NAZI|RAPE|KILL|HATE|HOMO|ANUS|ANAL|BUTT|BOOB|TURD|SCAM|FAIL|DUMB|WEED|DRUG|BOMB/;

/** Three or four letters out of the name, the way an exchange would allow. */
export function tickerFor(rng: Rng, name: string, avoid: ReadonlySet<string> = new Set()): string {
  const w = name.replace(/&/g, '').split(/\s+/).filter(Boolean).map((x) => x.toUpperCase().replace(/[^A-Z]/g, '')), a = w[0], b = w[1] ?? 'X', c = w[2] ?? '';
  const bones = (x: string): string => x[0] + x.slice(1).replace(/[AEIOUY]/g, '');
  const tries = rng.shuffle([bones(a).slice(0, 4), a.slice(0, 4), a.slice(0, 3) + b[0], a.slice(0, 2) + b[0] + (c[0] ?? b[1] ?? 'X'), a[0] + bones(b).slice(0, 3), bones(a).slice(0, 3) + b[0], bones(a).slice(0, 2) + bones(b).slice(0, 2), a[0] + b[0] + (c[0] ?? bones(b)[1] ?? 'X')]);
  const fine = (t: string): boolean => /^[A-Z]{3,4}$/.test(t) && !REAL.has(t) && !UNFIT.test(t) && !avoid.has(t);
  // With eight ways to cut a name this is almost never needed.
  return tries.find(fine) ?? [...'QZXJKV'].map((x) => a.slice(0, 2) + b[0] + x).find(fine) ?? `${a[0]}QZX`;
}

const FUNDS = ['Larch Street Capital', 'Ferry Landing Partners', 'Wren Hollow Partners', 'Harrow Gate Capital', 'Kestrel Lane Capital', 'Orchard Wharf Partners', 'Tollhouse Equity Partners', 'Millrace Capital', 'Sextant Hill Partners', 'Lantern Rock Capital', 'Plumb Line Partners', 'Tannery Row Capital', 'Quarry Street Equity', 'Whitethorn Partners', 'Cobbler Hill Capital', 'Marsh Island Partners', 'Ninth Meridian Partners', 'Old Cannery Capital', 'Ropewalk Equity Partners', 'Signal House Partners', 'Weir Street Capital', 'Slipway Partners'];
const ENERGY_FUNDS = ['Mesquite Flat Energy Partners', 'Salt Dome Capital', 'Blue Norther Energy Capital', 'Caprock Draw Partners', 'Dogwood Bayou Capital', 'Turning Bit Partners', 'Long Lateral Capital', 'Cypress Slough Energy Partners', 'Kelly Bushing Capital', 'Windmill Tank Partners'];
/** A private equity fund. Oil and gas has its own. */
export const fundFor = (rng: Rng, industry: Industry): string => rng.pick(/stream|oilfield/.test(industry) ? ENERGY_FUNDS : FUNDS);

const GIVEN = words('Aaron Adriana Alan Alicia Amara Andre Angela Anita Arjun Beth Brian Camille Carla Carlos Cheryl Claire Craig Curtis Darnell Deborah Denise Diego Donna Doug Elena Eric Esther Farah Felix Frances Gail Gary Glenn Gloria Grant Hannah Hector Helen Ian Imani Irene Jared Jill Joanne Joel Judith Karen Keith Kenji Kiran Laila Leonard Linda Lorraine Luis Marcus Marian Marta Maureen Miguel Mina Monique Nadia Neil Noel Olivia Omar Pamela Patrice Priya Ramon Raymond Rekha Roland Rosa Russell Samir Sandra Simone Stella Terrence Theresa Tomas Valerie Vernon Vivian Walter Wendy Yolanda');
const SURNAMES = words('Achebe Adair Alvarado Amin Banerjee Barrios Baskin Bautista Bjornstad Blum Bosworth Cardenas Carmody Castellano Chaudhry Coleridge Dang Dempsey Desai Dufresne Eastwick Engstrom Escamilla Farouk Feldman Figueroa Fitch Gallegos Gaffney Ghosh Gutierrez Hadad Hammond Hinojosa Holt Huang Ingersoll Iyer Jankowski Kapoor Keating Kimura Kirsch Lachance Laird Lampert Lofton Lozano Mahoney Malhotra McBride Meeks Mendez Mikkelsen Mwangi Nakamura Nguyen Nolan Obi Odom Orozco Osei Pacheco Parrish Pfeiffer Pham Pierson Quintero Rafferty Rahman Reddy Renner Rios Rosales Rutherford Salcedo Sandoval Sauer Shah Sharpe Sloan Sorensen Stovall Subramanian Swann Tate Tran Tsang Underwood Varga Vasquez Vega Voss Waddell Weiss Whitlock Wojcik Yates Yoon Zamora');

/** A person. `used` keeps two people at one company from sharing a first name. */
export function personFor(rng: Rng, used: Set<string>, family?: string | null): string {
  let given = rng.pick(GIVEN), surname = family ?? rng.pick(SURNAMES);
  for (let i = 0; i < 40 && (used.has(given) || (!family && used.has(surname))); i++) { given = rng.pick(GIVEN); surname = family ?? rng.pick(SURNAMES); }
  used.add(given).add(surname);
  return `${given} ${surname}`;
}
