import { test as base, expect } from '@playwright/test';
import { BookerClient } from '../api/clients/BookerClient';
import {
  CreateBookingResponseSchema,
  type Booking,
  type CreateBookingResponse,
} from '../api/schemas/booking.schema';
import { env } from '../config/env';
import { buildBooking } from '../test-data/restful-booker/bookings';

interface BookerFixtures {
  booker: BookerClient;
  /** Registers a booking id to delete after the test. Ignores `undefined` (nothing was created). */
  deleteAfterTest: (id: number | undefined) => void;
  /** Creates a valid booking for this test; it is deleted afterwards, even if the test fails. */
  newBooking: (overrides?: Partial<Booking>) => Promise<CreateBookingResponse>;
}

interface BookerWorkerFixtures {
  /** One login per worker, made only when a test needs it. */
  authToken: string;
}

export const test = base.extend<BookerFixtures, BookerWorkerFixtures>({
  authToken: [
    async ({ playwright }, use, workerInfo) => {
      const { baseURL, extraHTTPHeaders } = workerInfo.project.use;
      const context = await playwright.request.newContext({ baseURL, extraHTTPHeaders });
      try {
        const token = await new BookerClient(context).getToken(
          env.bookerUsername,
          env.bookerPassword,
        );
        await use(token);
      } finally {
        await context.dispose();
      }
    },
    { scope: 'worker' },
  ],

  booker: async ({ request }, use) => use(new BookerClient(request)),

  deleteAfterTest: async ({ booker, authToken }, use) => {
    const ids: number[] = [];
    await use((id) => {
      if (id !== undefined) ids.push(id);
    });

    // Keep the shared public server clean. 201 = deleted; 405 = the test already deleted it.
    for (const id of ids) {
      const response = await booker.deleteBooking(id, authToken);
      expect([201, 405], `cleanup of booking ${id}`).toContain(response.status());
    }
  },

  newBooking: async ({ booker, deleteAfterTest }, use) => {
    await use(async (overrides = {}) => {
      const response = await booker.createBooking(buildBooking(overrides));
      expect(response.status(), 'creating test data should succeed').toBe(200);
      const created = CreateBookingResponseSchema.parse(await response.json());
      deleteAfterTest(created.bookingid);
      return created;
    });
  },
});

export { expect };
