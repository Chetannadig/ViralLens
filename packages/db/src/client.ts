import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema.js";

const DATABASE_URL =
  process.env.DATABASE_URL ??
  "postgresql://docchat_app:docchat_app_local@localhost:5432/docchat";

const queryClient = postgres(DATABASE_URL);

export const db = drizzle(queryClient, { schema });

export type Db = typeof db;
