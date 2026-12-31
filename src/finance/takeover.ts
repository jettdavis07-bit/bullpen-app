/**
 * Buying a company on the stock market: what its share price says about the odds of a deal, what somebody earns who holds the shares until it closes,
 * and what a poison pill does to a buyer the board did not invite. Money and shares in millions, prices in dollars a share.
 */
import { need } from './tvm';

export interface Spread {
  /** What a share gets if the deal closes, what it trades at now, and what it falls back to if the deal fails. */
  offer: number;
  now: number;
  back: number;
  /** Until it closes, in years. */
  years?: number;
}
export interface SpreadRead {
  /** The chance of a deal that makes today’s price fair. The wait and the risk are left out, so the real chance is a little higher. */
  chance: number;
  /** For each share: what holding it brings if the deal closes, and what it costs if it does not. */
  gain: number;
  loss: number;
  /** The gain on today’s price, and the same at a yearly rate without compounding, which is how traders quote it. */
  earned: number;
  yearly: number;
}
/** Reads a share price between the offer and the price without a deal. */
export function readSpread({ offer, now, back, years = 1 }: Spread): SpreadRead {
  need(back > 0 && offer > back && now >= back && now <= offer, 'Today’s price has to lie between the offer and the price without a deal.');
  need(years > 0, 'It takes some time to close.');
  const gain = offer - now, loss = now - back, earned = gain / now;
  return { chance: loss / (offer - back), gain, loss, earned, yearly: earned / years };
}

/**
 * A simple poison pill. Once somebody holds `line` or more, every other holder may buy one more share for each they have, at half price.
 * `lost` is what the crossing costs whoever did it.
 */
export function pill({ shares, price, stake, line }: { shares: number; price: number; stake: number; line: number }) {
  need(shares > 0 && price > 0 && shares * price < Infinity, 'The company needs shares and a share price.');
  need(stake >= 0 && stake < 1 && line > 0 && line < 1, 'The stake and the line are parts of the company, so each is between 0% and 100%.');
  const set = stake >= line - 1e-9, bought = set ? (1 - stake) * shares : 0, all = shares + bought, each = (shares * price + (bought * price) / 2) / all;
  return { set, bought, shares: all, each, stake: (stake * shares) / all, lost: stake * shares * (price - each) };
}
