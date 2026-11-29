/**
 * Sauce Demo accounts, keyed by the role tests ask for.
 * All share one password, read from env (SAUCE_PASSWORD) at the moment it is needed.
 */
export const users = {
  standard: 'standard_user',
  lockedOut: 'locked_out_user',
  problem: 'problem_user',
  performanceGlitch: 'performance_glitch_user',
  error: 'error_user',
  visual: 'visual_user',
} as const;

export type Role = keyof typeof users;
