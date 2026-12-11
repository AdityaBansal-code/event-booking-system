// The largest values the database columns can hold. Anything beyond them would only fail
// later as a database error (a 500), so the API rejects it up front with a clear 400.

/** PostgreSQL INTEGER, the type of Event.seatsAvailable. */
export const MAX_SEATS_PER_EVENT = 2_147_483_647;

/** Decimal(10, 2), the type of every price and total. */
export const MAX_MONEY_AMOUNT = 99_999_999.99;
