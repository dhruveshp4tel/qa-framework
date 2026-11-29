import { test, expect } from '../../../fixtures/booker.fixture';
import {
  BookingIdListSchema,
  BookingSchema,
  CreateBookingResponseSchema,
} from '../../../api/schemas/booking.schema';
import { buildBooking } from '../../../test-data/restful-booker/bookings';

test.describe('Bookings: create and read', { tag: '@regression' }, () => {
  test(
    'create returns the new id and echoes the booking',
    { tag: '@smoke' },
    async ({ booker, deleteAfterTest }) => {
      const booking = buildBooking();

      const response = await booker.createBooking(booking);

      expect(response.status()).toBe(200);
      const created = CreateBookingResponseSchema.parse(await response.json());
      deleteAfterTest(created.bookingid);
      expect(created.booking).toEqual(booking);
    },
  );

  test('get by id returns exactly what was stored', async ({ booker, newBooking }) => {
    const { bookingid, booking } = await newBooking({ additionalneeds: 'Late checkout' });

    const response = await booker.getBooking(bookingid);

    expect(response.status()).toBe(200);
    expect(BookingSchema.parse(await response.json())).toEqual(booking);
  });

  test('search by name finds only the matching booking', async ({ booker, newBooking }) => {
    const { bookingid, booking } = await newBooking();

    const response = await booker.listBookings({
      firstname: booking.firstname,
      lastname: booking.lastname,
    });

    expect(response.status()).toBe(200);
    // The last name is unique per test, so on a shared server exactly one result is expected.
    expect(BookingIdListSchema.parse(await response.json())).toEqual([{ bookingid }]);
  });

  test('returns XML when XML is requested', async ({ booker, newBooking }) => {
    const { bookingid, booking } = await newBooking();

    const response = await booker.getBooking(bookingid, { Accept: 'application/xml' });

    expect(response.status()).toBe(200);
    expect(await response.text()).toContain(`<lastname>${booking.lastname}</lastname>`);
  });
});

test.describe('Bookings: update and delete', { tag: '@regression' }, () => {
  test(
    'full lifecycle: create, update, patch, delete',
    { tag: '@smoke' },
    async ({ booker, newBooking, authToken }) => {
      const { bookingid } = await newBooking();

      // PUT replaces the whole booking.
      const replacement = buildBooking({ firstname: 'Ravi', totalprice: 480, depositpaid: false });
      const putResponse = await booker.updateBooking(bookingid, replacement, authToken);
      expect(putResponse.status()).toBe(200);
      expect(BookingSchema.parse(await putResponse.json())).toEqual(replacement);

      // PATCH changes only the given fields; the rest must stay as they were.
      const patchResponse = await booker.patchBooking(
        bookingid,
        { totalprice: 520, additionalneeds: 'Airport pickup' },
        authToken,
      );
      expect(patchResponse.status()).toBe(200);
      expect(BookingSchema.parse(await patchResponse.json())).toEqual({
        ...replacement,
        totalprice: 520,
        additionalneeds: 'Airport pickup',
      });

      // The change is really stored, not just echoed back.
      const stored = await booker.getBooking(bookingid);
      expect(BookingSchema.parse(await stored.json()).totalprice).toBe(520);

      // DELETE answers 201 Created (Restful-Booker's documented behaviour), then the booking is gone.
      const deleteResponse = await booker.deleteBooking(bookingid, authToken);
      expect(deleteResponse.status()).toBe(201);
      expect((await booker.getBooking(bookingid)).status()).toBe(404);
    },
  );
});
