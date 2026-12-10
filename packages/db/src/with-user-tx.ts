import { sql } from "drizzle-orm";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";

/**
 * Run `fn` inside a transaction with `app.user_id` set for RLS.
 * Every request and job MUST use this — never query without setting the user.
 */
export async function withUserTx<TSchema extends Record<string, unknown>, T>(
  db: PostgresJsDatabase<TSchema>,
  userId: string,
  fn: (tx: PostgresJsDatabase<TSchema>) => Promise<T>,
): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.execute(
      sql`SET LOCAL app.user_id = ${userId}`,
    );
    return fn(tx as unknown as PostgresJsDatabase<TSchema>);
  });
}
