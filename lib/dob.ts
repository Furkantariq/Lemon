/** Parse YYYY-MM-DD as a local calendar date (avoids UTC off-by-one). */
export function parseDateOfBirthISO(iso: string): Date | null {
  const t = iso.trim();
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (!Number.isFinite(y) || !Number.isFinite(mo) || !Number.isFinite(d)) return null;
  const dt = new Date(y, mo - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return null;
  return dt;
}

export function formatDateOfBirthISO(dt: Date): string {
  const y = dt.getFullYear();
  const mo = String(dt.getMonth() + 1).padStart(2, "0");
  const d = String(dt.getDate()).padStart(2, "0");
  return `${y}-${mo}-${d}`;
}

function clampLocalDate(dt: Date, min: Date, max: Date): Date {
  const t = dt.getTime();
  if (t < min.getTime()) return new Date(min.getFullYear(), min.getMonth(), min.getDate());
  if (t > max.getTime()) return new Date(max.getFullYear(), max.getMonth(), max.getDate());
  return new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
}

/** Whole calendar years older than dob at reference (usually today). */
export function computeAgeYears(dobLocal: Date, reference: Date = new Date()): number {
  let age = reference.getFullYear() - dobLocal.getFullYear();
  const m = reference.getMonth() - dobLocal.getMonth();
  if (m < 0 || (m === 0 && reference.getDate() < dobLocal.getDate())) {
    age--;
  }
  return age;
}

export function deriveAgeYearsStringFromISO(iso: string): string {
  const d = parseDateOfBirthISO(iso);
  if (!d) return "";
  const age = computeAgeYears(d);
  if (!Number.isFinite(age) || age < 0) return "";
  return String(age);
}

export function isPlausibleProfileDOB(iso: string, reference: Date = new Date()): boolean {
  const d = parseDateOfBirthISO(iso);
  if (!d) return false;
  const age = computeAgeYears(d, reference);
  return age >= 13 && age <= 120;
}

/** Youngest allowed DOB (turned 13 today) through oldest (120 years). */
export function dobBoundsForProfile(reference: Date = new Date()): { minDate: Date; maxDate: Date } {
  const maxDate = new Date(reference.getFullYear() - 13, reference.getMonth(), reference.getDate());
  const minDate = new Date(reference.getFullYear() - 120, reference.getMonth(), reference.getDate());
  return { minDate, maxDate };
}

export function formatDobDisplay(iso: string): string {
  const d = parseDateOfBirthISO(iso);
  if (!d) return "";
  return d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

export function resolveDraftDob(valueISO: string, minDate: Date, maxDate: Date): Date {
  const p = parseDateOfBirthISO(valueISO);
  if (p) return clampLocalDate(p, minDate, maxDate);
  const guess = new Date(maxDate);
  guess.setFullYear(guess.getFullYear() - 25);
  return clampLocalDate(guess, minDate, maxDate);
}

/** Years from max (youngest) down to oldest, for DOB year dropdown. */
export function yearPickerOptions(minD: Date, maxD: Date): { value: string; label: string }[] {
  const yMin = minD.getFullYear();
  const yMax = maxD.getFullYear();
  const out: { value: string; label: string }[] = [];
  for (let y = yMax; y >= yMin; y--) {
    out.push({ value: String(y), label: String(y) });
  }
  return out;
}

function dayStamp(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

/** Allowed calendar range inside year `y` intersected with global eligible DOB `[minD, maxD]`. */
export function dobRangeInCalendarYear(y: number, minD: Date, maxD: Date): { min: Date; max: Date } {
  const yMin = minD.getFullYear();
  const yMax = maxD.getFullYear();
  const start =
    y === yMin ? new Date(minD.getFullYear(), minD.getMonth(), minD.getDate()) : new Date(y, 0, 1);
  const end =
    y === yMax ? new Date(maxD.getFullYear(), maxD.getMonth(), maxD.getDate()) : new Date(y, 11, 31);
  const tS = dayStamp(start);
  const tE = dayStamp(end);
  if (tS > tE) return { min: end, max: end };
  return { min: start, max: end };
}

/** Keep month/day when valid in year `y`, then clamp into DOB bounds for that year (handles leap years). */
export function clampDateInsideYear(candidate: Date, y: number, minD: Date, maxD: Date): Date {
  const { min, max } = dobRangeInCalendarYear(y, minD, maxD);
  const m = candidate.getMonth();
  const d = candidate.getDate();
  const dim = new Date(y, m + 1, 0).getDate();
  let next = new Date(y, m, Math.min(d, dim));
  const t = dayStamp(next);
  const tLo = dayStamp(min);
  const tHi = dayStamp(max);
  if (t < tLo) return new Date(min.getFullYear(), min.getMonth(), min.getDate());
  if (t > tHi) return new Date(max.getFullYear(), max.getMonth(), max.getDate());
  return next;
}
