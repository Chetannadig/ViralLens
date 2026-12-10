/**
 * Authorization as one policy function.
 * v1: a user can act only on what they own.
 * When sharing arrives, this becomes a membership lookup.
 */

type Action = "read" | "write" | "delete";

interface Resource {
  ownerId: string;
}

export function can(
  userId: string,
  _action: Action,
  resource: Resource,
): boolean {
  return userId === resource.ownerId;
}
