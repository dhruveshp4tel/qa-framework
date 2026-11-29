import type { APIRequestContext, APIResponse } from '@playwright/test';
import { AuthTokenSchema, type Booking } from '../schemas/booking.schema';

export interface BookingFilter {
  firstname?: string;
  lastname?: string;
  checkin?: string;
  checkout?: string;
}

/**
 * Thin client for Restful-Booker. Methods return the raw APIResponse so tests can
 * assert status codes themselves, including the API's unusual ones (see the specs).
 * The base URL and `Accept: application/json` come from the project config.
 */
export class BookerClient {
  constructor(private readonly request: APIRequestContext) {}

  ping(): Promise<APIResponse> {
    return this.request.get('/ping');
  }

  createToken(username: string, password: string): Promise<APIResponse> {
    return this.request.post('/auth', { data: { username, password } });
  }

  /** Logs in and returns the token, failing with a clear message if login does not work. */
  async getToken(username: string, password: string): Promise<string> {
    const response = await this.createToken(username, password);
    const body: unknown = await response.json();
    const parsed = AuthTokenSchema.safeParse(body);
    if (!response.ok() || !parsed.success) {
      throw new Error(
        `Restful-Booker login failed (${response.status()}): ${JSON.stringify(body)}`,
      );
    }
    return parsed.data.token;
  }

  listBookings(filter: BookingFilter = {}): Promise<APIResponse> {
    const params = Object.fromEntries(
      Object.entries(filter).filter((entry): entry is [string, string] => entry[1] !== undefined),
    );
    return this.request.get('/booking', { params });
  }

  getBooking(id: number, headers: Record<string, string> = {}): Promise<APIResponse> {
    return this.request.get(`/booking/${id}`, { headers });
  }

  /** `unknown` on purpose: negative tests send payloads that do not match the Booking type. */
  createBooking(booking: Booking | Record<string, unknown>): Promise<APIResponse> {
    return this.request.post('/booking', { data: booking });
  }

  updateBooking(id: number, booking: Booking, token?: string): Promise<APIResponse> {
    return this.request.put(`/booking/${id}`, { data: booking, headers: authHeader(token) });
  }

  patchBooking(id: number, changes: Partial<Booking>, token?: string): Promise<APIResponse> {
    return this.request.patch(`/booking/${id}`, { data: changes, headers: authHeader(token) });
  }

  deleteBooking(id: number, token?: string): Promise<APIResponse> {
    return this.request.delete(`/booking/${id}`, { headers: authHeader(token) });
  }
}

/** Restful-Booker takes the token as a cookie. No token = no header (for 403 tests). */
function authHeader(token?: string): Record<string, string> {
  return token ? { Cookie: `token=${token}` } : {};
}
