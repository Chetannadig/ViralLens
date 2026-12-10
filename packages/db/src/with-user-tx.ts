import { sql } from "drizzle-orm";
import type { Db } from "./client.js";

/**
 * Run `fn` inside a transaction with `app.user_id` set for RLS.
 * Every request and job MUST use this — never query without setting the user.
 */
export async function withUserTx<T>(
  db: Db,
  userId: string,
  fn: (tx: Db) => Promise<T>,
): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.execute(
      sql`SET LOCAL app.user_id = ${userId}`,
    );
    return fn(tx as unknown as Db);
  });
}
