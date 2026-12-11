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
    // SET LOCAL does not support parameterized values in PostgreSQL.
    // We must validate the userId is a UUID to prevent injection, then use sql.raw.
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId)) {
      throw new Error("Invalid userId format");
    }
    await tx.execute(
      sql.raw(`SET LOCAL app.user_id = '${userId}'`),
    );
    return fn(tx as unknown as PostgresJsDatabase<TSchema>);
  });
}
