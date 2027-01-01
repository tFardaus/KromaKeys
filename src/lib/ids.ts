import "server-only";
import { randomBytes } from "node:crypto";

/** Owner id for uploads made before a record exists ("tmp" + 20 lowercase hex chars). */
export function tempOwnerId(): string {
  return `tmp${randomBytes(10).toString("hex")}`;
}
