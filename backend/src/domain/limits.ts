// The largest values the database columns can hold. Anything beyond them would only fail
// later as a database error (a 500), so the API rejects it up front with a clear 400.

/** PostgreSQL INTEGER, the type of Event.seatsAvailable. */
export const MAX_SEATS_PER_EVENT = 2_147_483_647;

/** Decimal(10, 2), the type of every price and total. */
export const MAX_MONEY_AMOUNT = 99_999_999.99;

/** Events returned per page when the caller does not say. */
export const DEFAULT_PAGE_SIZE = 20;

/** Upper bound on a page, so one request cannot ask for the whole table. */
export const MAX_PAGE_SIZE = 100;

/** An event with this many seats left, or fewer, counts as almost full. */
export const ALMOST_FULL_SEATS = 10;
