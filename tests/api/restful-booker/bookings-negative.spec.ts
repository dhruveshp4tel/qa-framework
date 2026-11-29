import { test, expect } from '../../../fixtures/booker.fixture';
import { BookingSchema } from '../../../api/schemas/booking.schema';
import { buildBooking } from '../../../test-data/restful-booker/bookings';

/**
 * Every status code below was confirmed with curl against the live API first.
 * Where the API differs from REST conventions, the test asserts what it actually does
 * and says so in a `quirk` annotation. Silent data corruption is treated as a bug (test.fail).
 */

/** An id far above anything the shared server has created. */
const MISSING_ID = 999_999_999;

test.describe('Auth is enforced', { tag: '@regression' }, () => {
  const writes = [
    { method: 'PUT', send: 'update' },
    { method: 'PATCH', send: 'patch' },
    { method: 'DELETE', send: 'delete' },
  ] as const;

  for (const { method, send } of writes) {
    for (const { label, token } of [
      { label: 'no token', token: undefined },
      { label: 'an invalid token', token: 'not-a-real-token' },
    ]) {
      test(`${method} with ${label} is forbidden and changes nothing`, async ({
        booker,
        newBooking,
      }) => {
        const { bookingid, booking } = await newBooking();
        const requests = {
          update: () =>
            booker.updateBooking(bookingid, buildBooking({ firstname: 'Intruder' }), token),
          patch: () => booker.patchBooking(bookingid, { firstname: 'Intruder' }, token),
          delete: () => booker.deleteBooking(bookingid, token),
        };

        const response = await requests[send]();

        expect(response.status()).toBe(403);
        const stored = await booker.getBooking(bookingid);
        expect(BookingSchema.parse(await stored.json())).toEqual(booking);
      });
    }
  }
});

test.describe('Missing bookings', { tag: '@regression' }, () => {
  test('GET an unknown id is 404', async ({ booker }) => {
    const response = await booker.getBooking(MISSING_ID);

    expect(response.status()).toBe(404);
    expect(await response.text()).toBe('Not Found');
  });

  const writes = [
    { method: 'PUT', send: 'update' },
    { method: 'PATCH', send: 'patch' },
    { method: 'DELETE', send: 'delete' },
  ] as const;
  for (const { method, send } of writes) {
    test(
      `${method} an unknown id is 405`,
      { annotation: { type: 'quirk', description: 'Writes to a missing id return 405, not 404' } },
      async ({ booker, authToken }) => {
        const requests = {
          update: () => booker.updateBooking(MISSING_ID, buildBooking(), authToken),
          patch: () => booker.patchBooking(MISSING_ID, { totalprice: 1 }, authToken),
          delete: () => booker.deleteBooking(MISSING_ID, authToken),
        };

        const response = await requests[send]();

        expect(response.status()).toBe(405);
      },
    );
  }
});

test.describe('Invalid payloads', { tag: '@regression' }, () => {
  test(
    'missing required fields are rejected',
    {
      annotation: {
        type: 'quirk',
        description: 'Rejected with 500 Internal Server Error instead of 400 Bad Request',
      },
    },
    async ({ booker }) => {
      const response = await booker.createBooking({ firstname: 'OnlyAFirstName' });

      expect(response.status()).toBe(500);
    },
  );

  test.fail(
    'BUG: a non-numeric price is accepted and stored as null',
    {
      annotation: {
        type: 'bug',
        description: 'totalprice "abc" returns 200 and saves totalprice: null; expected 400',
      },
    },
    async ({ booker, deleteAfterTest }) => {
      const response = await booker.createBooking({ ...buildBooking(), totalprice: 'abc' });
      // The API wrongly creates a booking here, so make sure it is cleaned up.
      const body = (await response.json().catch(() => ({}))) as { bookingid?: number };
      deleteAfterTest(body.bookingid);

      expect(response.status()).toBe(400);
    },
  );
});
