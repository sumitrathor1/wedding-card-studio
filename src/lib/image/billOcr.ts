import Tesseract from "tesseract.js";

export interface ExtractedBillData {
  title: string;
  phone: string;
  totalAmount: number | null;
  advancePaid: number | null;
  advanceDate: string;
  details: string;
}

function parseDateToIso(raw: string): string {
  // Match DD/MM/YYYY or DD-MM-YYYY
  const dmy = raw.match(/\b(\d{1,2})[\/\-](\d{1,2})[\/\-](20\d{2}|\d{2})\b/);
  if (dmy) {
    const day = dmy[1].padStart(2, "0");
    const month = dmy[2].padStart(2, "0");
    const year = dmy[3].length === 2 ? `20${dmy[3]}` : dmy[3];
    return `${year}-${month}-${day}`;
  }
  // Match YYYY-MM-DD
  const ymd = raw.match(/\b(20\d{2})[\/\-](\d{1,2})[\/\-](\d{1,2})\b/);
  if (ymd) {
    return `${ymd[1]}-${ymd[2].padStart(2, "0")}-${ymd[3].padStart(2, "0")}`;
  }
  return "";
}

function extractAmountNearKeyword(text: string, keywords: RegExp): number | null {
  const lines = text.split(/\r?\n/);
  for (const line of lines) {
    if (keywords.test(line)) {
      const nums = line.match(/\b\d[\d,]{1,8}(?:\.\d{1,2})?\b/g);
      if (nums && nums.length > 0) {
        const cleaned = Number(nums[nums.length - 1].replace(/,/g, ""));
        if (Number.isFinite(cleaned) && cleaned > 0 && cleaned < 100000000) {
          return cleaned;
        }
      }
    }
  }
  return null;
}

export async function extractBillDetailsFromImage(
  file: File,
  onProgress?: (pct: number) => void
): Promise<ExtractedBillData> {
  const result = await Tesseract.recognize(file, "eng", {
    logger: (m) => {
      if (m.status === "recognizing text" && typeof m.progress === "number") {
        onProgress?.(Math.round(m.progress * 100));
      }
    },
  });

  const rawText = (result.data.text || "").trim();
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 1);

  // Extract 10-digit Indian mobile number
  const phoneDigits = rawText.replace(/[\s\-()]/g, "");
  const phoneMatch = phoneDigits.match(/(?:\+?91)?([6-9]\d{9})/);
  const phone = phoneMatch ? phoneMatch[1] : "";

  // Extract amounts
  let totalAmount = extractAmountNearKeyword(
    rawText,
    /(?:total|grand|net|amount|bill|package|charge|rate|rs\.?|inr|₹)/i
  );
  const advancePaid = extractAmountNearKeyword(
    rawText,
    /(?:advance|adv|booking|token|paid|deposit)/i
  );

  // Fallback: largest plausible currency number if no keyword matched
  if (totalAmount === null) {
    const allNums = (rawText.match(/\b\d[\d,]{2,7}\b/g) || [])
      .map((n) => Number(n.replace(/,/g, "")))
      .filter((n) => Number.isFinite(n) && n >= 100 && n <= 50000000 && String(n).length !== 10);
    if (allNums.length > 0) {
      totalAmount = Math.max(...allNums);
    }
  }

  // Extract date
  const advanceDate = parseDateToIso(rawText);

  // Guess title from first short meaningful line
  const titleCandidate =
    lines.find((l) => l.length >= 3 && l.length <= 50 && !/^\d+$/.test(l)) || "";

  return {
    title: titleCandidate,
    phone,
    totalAmount,
    advancePaid,
    advanceDate,
    details: rawText,
  };
}
