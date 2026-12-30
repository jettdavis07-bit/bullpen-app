/** Dates the way a page of past deals prints them. */
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** "2026-01-19" is "January 2026". */
export const dateOf = (day: string): string => `${MONTHS[+day.slice(5, 7) - 1]} ${day.slice(0, 4)}`;
