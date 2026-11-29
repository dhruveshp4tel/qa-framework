import { test, expect } from '../../../fixtures/booker.fixture';
import { AuthFailureSchema, AuthTokenSchema } from '../../../api/schemas/booking.schema';
import { env } from '../../../config/env';

test('health check responds', { tag: ['@smoke', '@regression'] }, async ({ booker }) => {
  const response = await booker.ping();

  // Restful-Booker answers its health check with 201 Created (documented, if unusual).
  expect(response.status()).toBe(201);
});

test.describe('Auth', { tag: '@regression' }, () => {
  test('valid credentials return a token', { tag: '@smoke' }, async ({ booker }) => {
    const response = await booker.createToken(env.bookerUsername, env.bookerPassword);

    expect(response.status()).toBe(200);
    // parse() throws with a precise message if the body does not match the contract.
    const { token } = AuthTokenSchema.parse(await response.json());
    expect(token).toMatch(/^[a-z0-9]+$/i);
  });

  test(
    'wrong password returns a reason, not a token',
    { annotation: { type: 'quirk', description: 'Failed login is 200 with a body, not 401' } },
    async ({ booker }) => {
      const response = await booker.createToken(env.bookerUsername, 'not-the-password');

      expect(response.status()).toBe(200);
      expect(AuthFailureSchema.parse(await response.json())).toEqual({ reason: 'Bad credentials' });
    },
  );
});
