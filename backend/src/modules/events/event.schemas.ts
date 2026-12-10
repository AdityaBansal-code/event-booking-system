import { z } from 'zod';
import { EVENT_CATEGORIES } from './event.repository';

const hasAtMostTwoDecimals = (value: number) => /^\d+(\.\d{1,2})?$/.test(String(value));

export const createEventSchema = z.object({
  eventCode: z.string().trim().min(1, 'Event code is required'),
  name: z.string().trim().min(1, 'Name is required'),
  venue: z.string().trim().min(1, 'Venue is required'),
  category: z.enum(EVENT_CATEGORIES, { error: `Category must be one of ${EVENT_CATEGORIES.join(', ')}` }),
  dateTime: z.iso
    .datetime({ offset: true, error: 'Date must be an ISO 8601 date and time' })
    .transform((value) => new Date(value)),
  ticketPrice: z
    .number()
    .min(0, 'Ticket price cannot be negative')
    .refine(hasAtMostTwoDecimals, 'Ticket price can have at most 2 decimal places'),
  seatsAvailable: z.number().int('Seats must be a whole number').min(0, 'Seats cannot be negative'),
});
