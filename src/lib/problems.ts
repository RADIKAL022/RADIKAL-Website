/**
 * Failures the team should see. Each is counted in D1 and listed on /team-inbox. Only the fixed
 * codes below are stored, never an address, a code or anything a visitor typed.
 */
import type { CustomerDatabase } from '@/lib/customer/runtime';

export const PROBLEMS = {
  email_not_set: 'Email is not set up, so nobody can receive a sign-in code.',
  sign_in_email: 'A customer sign-in code email could not be sent.',
  editor_email: 'An editor sign-in code email could not be sent.',
  order_email: 'An order confirmation email could not be sent.',
  account_failed: 'A sign-in or account request failed.',
  order_failed: 'An order could not be loaded or saved.',
  payment_failed: 'A PayPal payment step failed. Check the order in the PayPal account.',
  payment_amount: 'PayPal reported an amount that does not match the order. Check it in PayPal.',
} as const;

export type ProblemCode = keyof typeof PROBLEMS;

/** Never throws: reporting a failure must not cause another one. */
export async function recordProblem(db: CustomerDatabase, code: ProblemCode): Promise<void> {
  console.error(`[problem] ${code}: ${PROBLEMS[code]}`);
  try {
    await db.batch([
      db
        .prepare(
          "INSERT INTO system_problems (code) VALUES (?) ON CONFLICT(code) DO UPDATE SET occurrences = occurrences + 1, last_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')",
        )
        .bind(code),
    ]);
  } catch {
    console.error('[problem] It could not be saved.');
  }
}
