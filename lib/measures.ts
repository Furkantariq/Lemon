export type MeasurementPref = "metric" | "imperial";

/** Human-readable feet/inches helper (floors inch to nearest whole for picker alignment). */
export function cmToImperial(cm: number): { feet: number; inches: number } {
  const totalIn = Math.round(cm / 2.54);
  const feet = Math.floor(totalIn / 12);
  const inches = totalIn % 12;
  return { feet: Math.min(Math.max(feet, 0), 12), inches: Math.min(Math.max(inches, 0), 11) };
}

export function imperialToCm(feet: number, inches: number): number {
  const totalIn = feet * 12 + inches;
  return Math.round(totalIn * 2.54);
}

export function kgToLbs(kg: number): number {
  return Math.round(kg * 2.20462);
}

export function lbsToKg(lbs: number): number {
  return Math.round((lbs / 2.20462) * 10) / 10;
}

export function formatHeightDual(pref: MeasurementPref, cm: number): string {
  const { feet, inches } = cmToImperial(cm);
  const prime = "\u2032";
  const dprime = "\u2033";
  if (pref === "metric") {
    return `${cm} cm (${feet}${prime} ${inches}${dprime})`;
  }
  return `${feet}${prime} ${inches}${dprime} (~${Math.round(cm)} cm)`;
}

export function formatWeightDual(pref: MeasurementPref, kg: number): string {
  const lbs = kgToLbs(kg);
  if (pref === "metric") {
    return `${kg} kg (${lbs} lb)`;
  }
  return `${lbs} lb (~${kg} kg)`;
}

export function isHeightCmInRange(cm: number): boolean {
  return cm >= 100 && cm <= 250;
}

export function isWeightKgInRange(kg: number): boolean {
  return kg >= 30 && kg <= 250;
}

/** Loose parse for legacy payloads that only stored strings. */
export function parseLegacyHeightCm(height: unknown): number | null {
  if (typeof height !== "string" || !height.trim()) return null;
  const s = height.trim();
  const cmMatch = /^(\d{2,3})\s*cm/i.exec(s);
  if (cmMatch) {
    const n = Number.parseInt(cmMatch[1], 10);
    return Number.isFinite(n) ? n : null;
  }
  const ftIn = /^(\d)\s*['′]\s*(\d{1,2})\s*[\"″]?/i.exec(s);
  if (ftIn) {
    const f = Number.parseInt(ftIn[1], 10);
    const inch = Number.parseInt(ftIn[2], 10);
    if (Number.isFinite(f) && Number.isFinite(inch)) return imperialToCm(f, inch);
  }
  return null;
}

export function parseLegacyWeightKg(weight: unknown): number | null {
  if (typeof weight !== "string" || !weight.trim()) return null;
  const s = weight.trim();
  const kgMatch = /^(\d{2,3}(?:\.\d)?)\s*kg/i.exec(s);
  if (kgMatch) {
    const n = Number.parseFloat(kgMatch[1]);
    return Number.isFinite(n) ? n : null;
  }
  const lbMatch = /^(\d{2,3})\s*lb/i.exec(s);
  if (lbMatch) {
    const lbs = Number.parseInt(lbMatch[1], 10);
    if (Number.isFinite(lbs)) return Math.round(lbsToKg(lbs) * 10) / 10;
  }
  return null;
}
