/**
 * Minimal structured logger that never writes customer PII or secrets (Requirement 26.8,
 * design.md "Error Handling"). Known sensitive keys are replaced, and strings that look
 * like Bangladeshi mobile numbers or emails are masked wherever they appear.
 */

const REDACT_KEYS = new Set([
  "customerphone",
  "phone",
  "shippingaddress",
  "address",
  "customername",
  "customernote",
  "email",
  "password",
  "passwordhash",
  "token",
  "confirmationtoken",
  "authorization",
  "cookie",
]);

const PHONE = /(?:\+?88)?01[3-9]\d{8}/g;
const EMAIL = /[\w.+-]+@[\w-]+\.[\w.-]+/g;

function scrubString(s: string): string {
  return s.replace(PHONE, "[phone]").replace(EMAIL, "[email]");
}

export function redact(value: unknown, depth = 0): unknown {
  if (depth > 5) return "[depth]";
  if (typeof value === "string") return scrubString(value);
  if (value instanceof Error) return { name: value.name, message: scrubString(value.message) };
  if (Array.isArray(value)) return value.map((v) => redact(v, depth + 1));
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [
        k,
        REDACT_KEYS.has(k.toLowerCase()) ? "[redacted]" : redact(v, depth + 1),
      ]),
    );
  }
  return value;
}

type Level = "info" | "warn" | "error";

function write(level: Level, message: string, data?: Record<string, unknown>) {
  const line = JSON.stringify({
    level,
    message: scrubString(message),
    ...(data ? { data: redact(data) } : {}),
  });
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.info(line);
}

export const logger = {
  info: (message: string, data?: Record<string, unknown>) => write("info", message, data),
  warn: (message: string, data?: Record<string, unknown>) => write("warn", message, data),
  error: (message: string, data?: Record<string, unknown>) => write("error", message, data),
};
