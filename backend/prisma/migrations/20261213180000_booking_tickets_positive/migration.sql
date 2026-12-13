-- The service already refuses a booking for fewer than 1 ticket. This makes the database refuse it too,
-- as it already does for negative seats, in case a booking is ever written by another path.
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_tickets_positive" CHECK ("tickets" >= 1);
