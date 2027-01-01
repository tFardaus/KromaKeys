import { site } from "@/lib/site";

const dateTime = new Intl.DateTimeFormat("en-GB", {
  timeZone: site.timeZone,
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: true,
});

const dateOnly = new Intl.DateTimeFormat("en-GB", {
  timeZone: site.timeZone,
  day: "numeric",
  month: "short",
  year: "numeric",
});

/** "1 Jan 2027, 03:45 pm" in Asia/Dhaka. */
export const formatDateTime = (d: Date) => dateTime.format(d);
/** "1 Jan 2027" in Asia/Dhaka. */
export const formatDate = (d: Date) => dateOnly.format(d);

/** Calendar year in Asia/Dhaka, used for Order Numbers (Requirement 9.7). */
export function dhakaYear(d = new Date()): number {
  return Number(new Intl.DateTimeFormat("en", { timeZone: site.timeZone, year: "numeric" }).format(d));
}
