import { randomUUID } from 'node:crypto';
import type { Booking } from '../../api/schemas/booking.schema';

/**
 * A valid booking with a unique last name. The API is public and shared, so searching by
 * name must only ever find bookings this test created.
 */
export function buildBooking(overrides: Partial<Booking> = {}): Booking {
  return {
    firstname: 'Asha',
    lastname: `QA-${randomUUID().slice(0, 8)}`,
    totalprice: 250,
    depositpaid: true,
    bookingdates: { checkin: '2027-03-01', checkout: '2027-03-05' },
    additionalneeds: 'Breakfast',
    ...overrides,
  };
}
