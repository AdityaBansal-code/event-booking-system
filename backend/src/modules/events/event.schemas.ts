import { z } from 'zod';
import { DEFAULT_PAGE_SIZE, MAX_MONEY_AMOUNT, MAX_PAGE_SIZE, MAX_SEATS_PER_EVENT } from '../../domain/limits';
import { EVENT_CATEGORIES } from './event.repository';

const hasAtMostTwoDecimals = (value: number) => /^\d+(\.\d{1,2})?$/.test(String(value));

const isoDateTime = z.iso
  .datetime({ offset: true, error: 'Date must be an ISO 8601 date and time' })
  .transform((value) => new Date(value));

export const pagingSchema = z.object({
  page: z.coerce
    .number({ error: 'page must be a whole number' })
    .int('page must be a whole number')
    .min(1, 'page must be at least 1')
    .default(1),
  pageSize: z.coerce
    .number({ error: 'pageSize must be a whole number' })
    .int('pageSize must be a whole number')
    .min(1, 'pageSize must be at least 1')
    .max(MAX_PAGE_SIZE, `pageSize cannot exceed ${MAX_PAGE_SIZE}`)
    .default(DEFAULT_PAGE_SIZE),
});

export const searchEventsSchema = pagingSchema.extend({
  name: z.string().trim().min(1).optional(),
  venue: z.string().trim().min(1).optional(),
  category: z.enum(EVENT_CATEGORIES, { error: `Category must be one of ${EVENT_CATEGORIES.join(', ')}` }).optional(),
  from: isoDateTime.optional(),
  to: isoDateTime.optional(),
  minPrice: z.coerce.number({ error: 'minPrice must be a number' }).min(0, 'minPrice cannot be negative').optional(),
  maxPrice: z.coerce.number({ error: 'maxPrice must be a number' }).min(0, 'maxPrice cannot be negative').optional(),
});

const createEventFields = z.object({
  eventCode: z.string().trim().min(1, 'Event code is required'),
  name: z.string().trim().min(1, 'Name is required'),
  venue: z.string().trim().min(1, 'Venue is required'),
  category: z.enum(EVENT_CATEGORIES, { error: `Category must be one of ${EVENT_CATEGORIES.join(', ')}` }),
  dateTime: isoDateTime,
  ticketPrice: z
    .number()
    .min(0, 'Ticket price cannot be negative')
    .max(MAX_MONEY_AMOUNT, `Ticket price cannot exceed ${MAX_MONEY_AMOUNT}`)
    .refine(hasAtMostTwoDecimals, 'Ticket price can have at most 2 decimal places'),
  seatsAvailable: z
    .number()
    .int('Seats must be a whole number')
    .min(0, 'Seats cannot be negative')
    .max(MAX_SEATS_PER_EVENT, `Seats cannot exceed ${MAX_SEATS_PER_EVENT}`),
});

export const createEventSchema = createEventFields;

// Whole-number and minimum checks are business rules and live in EventService.
export const addSeatsSchema = z.object({
  seats: z.number({ error: 'seats must be a number' }),
});

export const updateEventSchema = createEventFields
  .omit({ seatsAvailable: true })
  .partial()
  .extend({
    // Present only so a sent value fails with a helpful message instead of being silently dropped.
    seatsAvailable: z.never({ error: 'Seats cannot be changed here; use add-seats' }).optional(),
  })
  .refine((changes) => Object.keys(changes).length > 0, 'Provide at least one field to update');
