import { betterAuth } from "better-auth";

export const auth = betterAuth({
  database: {
    type: "postgres",
    url:
      process.env.DATABASE_URL ??
      "postgresql://docchat_admin:docchat_local@localhost:5432/docchat",
  },
  emailAndPassword: {
    enabled: true,
  },
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID ?? "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
      scope: ["openid", "email", "profile"],
    },
  },
  session: {
    expiresIn: 7 * 24 * 60 * 60, // 7 days in seconds
    cookieCache: {
      enabled: true,
      maxAge: 5 * 60, // 5 minutes
    },
  },
  advanced: {
    cookiePrefix: "docchat",
    generateId: false, // let Postgres generate UUIDs
  },
  basePath: "/api/auth",
  trustedOrigins: [process.env.WEB_ORIGIN ?? "http://localhost:3000"],
});

export type Auth = typeof auth;
