/**
 * Lightweight PII masking helpers so account/order views avoid exposing full
 * raw email addresses or phone numbers at a glance.
 */

export function maskEmail(email: string): string {
  const clean = email.trim();
  const at = clean.indexOf('@');
  if (at <= 0) return clean;
  const local = clean.slice(0, at);
  const domain = clean.slice(at);
  if (local.length <= 2) return `${local[0] ?? '*'}***${domain}`;
  return `${local[0]}***${local[local.length - 1]}${domain}`;
}

export function maskPhone(phone: string): string {
  const clean = phone.trim();
  const digits = clean.replace(/\D/g, '');
  if (digits.length < 4) return clean;
  const tail = digits.slice(-4);
  const prefix = clean.startsWith('+') ? clean.split(/\s+/)[0] : '';
  return prefix ? `${prefix} ••••••${tail}` : `••••••${tail}`;
}
