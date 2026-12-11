import { z } from 'zod';

// Whole-number and minimum checks are business rules and live in BookingService.
export const bookTicketsSchema = z.object({
  tickets: z.number({ error: 'tickets must be a number' }),
});
