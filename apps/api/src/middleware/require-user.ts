import type { Request, Response, NextFunction } from "express";
import { auth, fromNodeHeaders } from "@docchat/auth";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      userId?: string;
      userEmail?: string;
    }
  }
}

/**
 * Resolve the session from the cookie and put userId on the request.
 * Returns 401 if there is no valid session.
 */
export async function requireUser(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const session = await auth.api.getSession({
    headers: fromNodeHeaders(req.headers),
  });

  if (!session) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }

  req.userId = session.user.id;
  req.userEmail = session.user.email;
  next();
}
