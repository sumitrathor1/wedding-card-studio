export function cleanPhoneDigits(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith("0")) {
    return digits.slice(1);
  }
  return digits;
}

export function isValidIndianMobile(raw: string): boolean {
  const cleaned = cleanPhoneDigits(raw);
  return /^[6-9]\d{9}$/.test(cleaned);
}

export function buildTelHref(raw: string): string {
  const cleaned = cleanPhoneDigits(raw);
  return cleaned.length === 10 ? `tel:+91${cleaned}` : `tel:${cleaned}`;
}

export function buildWhatsAppHref(raw: string): string | null {
  const cleaned = cleanPhoneDigits(raw);
  if (!/^[6-9]\d{9}$/.test(cleaned)) return null;
  return `https://wa.me/91${cleaned}`;
}

export interface ParsedContactRow {
  id: string;
  name: string;
  phone: string;
  cleanedPhone: string;
  valid: boolean;
  isDuplicate: boolean;
  error?: string;
}

/**
 * Parses bulk contacts in formats:
 * 1. "Name, Phone"
 * 2. "Name - Phone"
 * 3. "Name\tPhone" (Tab-separated)
 */
export function parseBulkContactLines(
  rawText: string,
  existingPhones: Set<string>
): ParsedContactRow[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const seenInBatch = new Set<string>();
  return lines.map((line, idx) => {
    let name = "";
    let phone = "";

    if (line.includes("\t")) {
      const parts = line.split("\t").map((p) => p.trim());
      name = parts[0] || "";
      phone = parts.slice(1).join(" ").trim();
    } else if (line.includes(",")) {
      const lastComma = line.lastIndexOf(",");
      name = line.slice(0, lastComma).trim();
      phone = line.slice(lastComma + 1).trim();
    } else if (/\s+-\s+/.test(line)) {
      const idxDash = line.lastIndexOf(" - ");
      name = line.slice(0, idxDash).trim();
      phone = line.slice(idxDash + 3).trim();
    } else {
      // Fallback: extract trailing digits if present
      const m = line.match(/^(.*?)\s+([+\d\s-]{8,16})$/);
      if (m) {
        name = m[1].trim();
        phone = m[2].trim();
      } else {
        name = line;
      }
    }

    const cleaned = cleanPhoneDigits(phone);
    const validPhone = /^[6-9]\d{9}$/.test(cleaned);
    const isDuplicate =
      validPhone && (existingPhones.has(cleaned) || seenInBatch.has(cleaned));
    if (validPhone) seenInBatch.add(cleaned);

    let error: string | undefined;
    if (!name || name.length < 2) error = "Name missing";
    else if (!validPhone) error = "Invalid 10-digit mobile";
    else if (isDuplicate) error = "Duplicate phone";

    return {
      id: `bc-${Date.now()}-${idx}`,
      name,
      phone,
      cleanedPhone: cleaned,
      valid: Boolean(name.length >= 2 && validPhone && !isDuplicate),
      isDuplicate,
      error,
    };
  });
}

export function revalidateParsedContacts(
  rows: ParsedContactRow[],
  existingPhones: Set<string>
): ParsedContactRow[] {
  const seen = new Set<string>();
  return rows.map((r) => {
    const cleaned = cleanPhoneDigits(r.phone);
    const validPhone = /^[6-9]\d{9}$/.test(cleaned);
    const isDuplicate =
      validPhone && (existingPhones.has(cleaned) || seen.has(cleaned));
    if (validPhone) seen.add(cleaned);

    let error: string | undefined;
    if (!r.name.trim() || r.name.trim().length < 2) error = "Name missing";
    else if (!validPhone) error = "Invalid 10-digit mobile";
    else if (isDuplicate) error = "Duplicate phone";

    return {
      ...r,
      cleanedPhone: cleaned,
      valid: Boolean(r.name.trim().length >= 2 && validPhone && !isDuplicate),
      isDuplicate,
      error,
    };
  });
}

export interface ExtraContactItem {
  label: string;
  phone: string;
}

export function parseExtraPhones(raw?: string | ExtraContactItem[] | null): ExtraContactItem[] {
  if (!raw) return [];
  try {
    const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) => ({
        label: String(item?.label || "").trim(),
        phone: String(item?.phone || "").trim(),
      }))
      .filter((item) => item.phone.length > 0);
  } catch {
    return [];
  }
}

export function serializeExtraPhones(raw?: string | ExtraContactItem[] | null): string {
  const cleaned = parseExtraPhones(raw);
  return JSON.stringify(cleaned);
}
