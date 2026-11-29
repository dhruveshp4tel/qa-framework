import { z } from 'zod';

/**
 * Response contracts for Restful-Booker, checked at runtime on every response.
 * Objects are strict: an unexpected extra field fails too, so contract changes are noticed.
 */
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'expected a YYYY-MM-DD date');

export const BookingSchema = z.strictObject({
  firstname: z.string(),
  lastname: z.string(),
  totalprice: z.number(),
  depositpaid: z.boolean(),
  bookingdates: z.strictObject({
    checkin: isoDate,
    checkout: isoDate,
  }),
  additionalneeds: z.string().optional(),
});

export const CreateBookingResponseSchema = z.strictObject({
  bookingid: z.number().int().positive(),
  booking: BookingSchema,
});

export const BookingIdListSchema = z.array(z.strictObject({ bookingid: z.number().int() }));

export const AuthTokenSchema = z.strictObject({ token: z.string().min(1) });

/** What the API returns for wrong credentials (with status 200, not 401). */
export const AuthFailureSchema = z.strictObject({ reason: z.literal('Bad credentials') });

export type Booking = z.infer<typeof BookingSchema>;
export type CreateBookingResponse = z.infer<typeof CreateBookingResponseSchema>;
