import {
  deriveAgeYearsStringFromISO,
  formatDateOfBirthISO,
  isPlausibleProfileDOB,
  parseDateOfBirthISO,
} from "@/lib/dob";
import type { MeasurementPref } from "@/lib/measures";
import {
  formatHeightDual,
  formatWeightDual,
  isHeightCmInRange,
  isWeightKgInRange,
  parseLegacyHeightCm,
  parseLegacyWeightKg,
} from "@/lib/measures";

export type SexOptionId = "female" | "male" | "others";

export type QualificationOptionId =
  | "secondary"
  | "associate"
  | "bachelor"
  | "master"
  | "doctorate"
  | "other_in_progress";

const SEX_IDS: SexOptionId[] = ["female", "male", "others"];

/** Map stored `sexId` (including legacy values) to current options. */
function normalizeSexFromStorage(raw: unknown): SexOptionId | null {
  if (typeof raw !== "string") return null;
  const v = raw.trim();
  if (SEX_IDS.includes(v as SexOptionId)) return v as SexOptionId;
  if (v === "non_binary" || v === "prefer_not_to_say" || v === "self_describe") return "others";
  return null;
}

const QUAL_IDS: QualificationOptionId[] = [
  "secondary",
  "associate",
  "bachelor",
  "master",
  "doctorate",
  "other_in_progress",
];

/** Multi-step profile payload — stored in Firestore `lemon_progress` and local AsyncStorage. */
export type AcademicProfilePayload = {
  fullName: string;
  /** YYYY-MM-DD (local calendar). `ageYears` is derived in `withDerivedMeasures`. */
  dateOfBirthISO: string;
  /** Derived age string — keep in sync via `withDerivedMeasures` only. */
  ageYears: string;
  sexId: SexOptionId | null;
  university: string;
  school: string;
  enrollmentActive: boolean | null;
  studyProgramNotes: string;
  subjectsTaken: string;
  qualificationId: QualificationOptionId | null;
  measurementUnit: MeasurementPref;
  heightCm: number | null;
  weightKg: number | null;
  /** Convenience strings synced from cm/kg — shown in summary & survives older readers. */
  height: string;
  weight: string;
};

export type AcademicStepKind =
  | "identity"
  | "education"
  | "enrollment"
  | "studyProgram"
  | "academics"
  | "measurements"
  | "summary";

export function academicStepOrder(p: AcademicProfilePayload): AcademicStepKind[] {
  const o: AcademicStepKind[] = ["identity", "measurements", "education", "academics", "enrollment"];
  if (p.enrollmentActive === true) {
    o.push("studyProgram");
  }
  o.push("summary");
  return o;
}

export const SHORT_STEP_LABELS: Record<AcademicStepKind, string> = {
  identity: "Bio",
  education: "Schools",
  enrollment: "Enroll?",
  studyProgram: "Program",
  academics: "Study",
  measurements: "Body",
  summary: "Review",
};

export const SEX_OPTIONS: { id: SexOptionId; label: string }[] = [
  { id: "male", label: "Male" },
  { id: "female", label: "Female" },
  { id: "others", label: "Others" },
];

export const QUALIFICATION_OPTIONS: { id: QualificationOptionId; label: string; description?: string }[] = [
  { id: "secondary", label: "Secondary / high school", description: "Completed or pursuing" },
  { id: "associate", label: "Associate / foundation", description: "Diploma, foundation year, vocational" },
  { id: "bachelor", label: "Bachelor’s degree", description: "Undergraduate" },
  { id: "master", label: "Master’s degree", description: "Graduate" },
  { id: "doctorate", label: "Doctorate / PhD", description: "Research doctorate" },
  { id: "other_in_progress", label: "Other / in progress", description: "Studying toward a qualification now" },
];

export function emptyAcademicPayload(): AcademicProfilePayload {
  return withDerivedMeasures({
    fullName: "",
    dateOfBirthISO: "",
    ageYears: "",
    sexId: null,
    university: "",
    school: "",
    enrollmentActive: null,
    studyProgramNotes: "",
    subjectsTaken: "",
    qualificationId: null,
    measurementUnit: "metric",
    heightCm: null,
    weightKg: null,
    height: "",
    weight: "",
  });
}

/** Keep human-readable mirrors in sync whenever canonical cm/kg/unit change. */
export function withDerivedMeasures(p: AcademicProfilePayload): AcademicProfilePayload {
  const ageYears = deriveAgeYearsStringFromISO(p.dateOfBirthISO);
  const unit: MeasurementPref = p.measurementUnit === "imperial" ? "imperial" : "metric";
  const h =
    typeof p.heightCm === "number" && isHeightCmInRange(p.heightCm) ? Math.round(p.heightCm) : null;
  const w =
    typeof p.weightKg === "number" && isWeightKgInRange(p.weightKg)
      ? Math.round(p.weightKg * 10) / 10
      : null;
  const heightLabel = h != null ? formatHeightDual(unit, h) : "";
  const weightLabel = w != null ? formatWeightDual(unit, w) : "";

  return {
    ...p,
    ageYears,
    measurementUnit: unit,
    heightCm: h,
    weightKg: w,
    height: heightLabel,
    weight: weightLabel,
  };
}

/** Coerce API / storage blobs (including older payloads) into a safe academic shape. */
export function normalizeAcademicPayload(input: unknown): AcademicProfilePayload {
  const e = emptyAcademicPayload();
  if (!input || typeof input !== "object") return e;
  const o = input as Record<string, unknown>;

  let heightCm =
    typeof o.heightCm === "number" && Number.isFinite(o.heightCm) ? Math.round(Number(o.heightCm)) : null;
  let weightKg =
    typeof o.weightKg === "number" && Number.isFinite(o.weightKg) ? Number(o.weightKg) : null;

  const legacyCm = parseLegacyHeightCm(o.height);
  const legacyKg = parseLegacyWeightKg(o.weight);

  if (heightCm == null && legacyCm != null) heightCm = legacyCm;
  if (weightKg == null && legacyKg != null) weightKg = legacyKg;

  const sexId = normalizeSexFromStorage(o.sexId);

  const qualRaw = o.qualificationId;
  const qualificationId = QUAL_IDS.includes(qualRaw as QualificationOptionId)
    ? (qualRaw as QualificationOptionId)
    : null;

  const measurementUnitRaw = o.measurementUnit;
  const measurementUnit: MeasurementPref =
    measurementUnitRaw === "imperial" || measurementUnitRaw === "metric"
      ? measurementUnitRaw
      : "metric";

  let dateOfBirthISO =
    typeof o.dateOfBirthISO === "string" && parseDateOfBirthISO(o.dateOfBirthISO.trim())
      ? o.dateOfBirthISO.trim()
      : "";

  if (!dateOfBirthISO) {
    const ayRaw = o.ageYears;
    const ay =
      typeof ayRaw === "string"
        ? Number.parseInt(ayRaw.trim(), 10)
        : typeof ayRaw === "number" && Number.isFinite(ayRaw)
          ? Math.trunc(ayRaw)
          : NaN;
    if (Number.isFinite(ay) && ay >= 13 && ay <= 120) {
      const today = new Date();
      dateOfBirthISO = formatDateOfBirthISO(
        new Date(today.getFullYear() - ay, today.getMonth(), today.getDate()),
      );
    }
  }

  const merged: AcademicProfilePayload = {
    fullName: typeof o.fullName === "string" ? o.fullName : e.fullName,
    dateOfBirthISO: dateOfBirthISO || e.dateOfBirthISO,
    ageYears: e.ageYears,
    sexId,
    university: typeof o.university === "string" ? o.university : e.university,
    school: typeof o.school === "string" ? o.school : e.school,
    enrollmentActive:
      typeof o.enrollmentActive === "boolean" ? o.enrollmentActive : e.enrollmentActive,
    studyProgramNotes: typeof o.studyProgramNotes === "string" ? o.studyProgramNotes : e.studyProgramNotes,
    subjectsTaken: typeof o.subjectsTaken === "string" ? o.subjectsTaken : e.subjectsTaken,
    qualificationId,
    measurementUnit,
    heightCm: heightCm ?? null,
    weightKg: weightKg ?? null,
    height: typeof o.height === "string" ? o.height : e.height,
    weight: typeof o.weight === "string" ? o.weight : e.weight,
  };

  return withDerivedMeasures(merged);
}

/** Used on the Form hub to decide if “Resume synced draft” should appear. */
export function academicPayloadLooksFilled(p: AcademicProfilePayload): boolean {
  const e = emptyAcademicPayload();
  if (p.fullName.trim()) return true;
  if (p.dateOfBirthISO.trim()) return true;
  if (p.sexId != null) return true;
  if (p.university.trim()) return true;
  if (p.school.trim()) return true;
  if (p.enrollmentActive != null) return true;
  if (p.studyProgramNotes.trim()) return true;
  if (p.subjectsTaken.trim()) return true;
  if (p.qualificationId != null) return true;
  if (p.measurementUnit !== e.measurementUnit) return true;
  if (typeof p.heightCm === "number" || typeof p.weightKg === "number") return true;
  return false;
}

export function labelSex(id: SexOptionId | null): string {
  if (!id) return "—";
  return SEX_OPTIONS.find((s) => s.id === id)?.label ?? id;
}

export function labelQualification(id: QualificationOptionId | null): string {
  if (!id) return "—";
  return QUALIFICATION_OPTIONS.find((q) => q.id === id)?.label ?? id;
}

export type AcademicValidation =
  | { ok: true }
  | { ok: false; message: string };

export function validateAcademicStep(
  step: Exclude<AcademicStepKind, "summary">,
  p: AcademicProfilePayload,
): AcademicValidation {
  switch (step) {
    case "identity": {
      if (!p.fullName.trim()) {
        return { ok: false, message: "Enter your full name." };
      }
      const dob = p.dateOfBirthISO.trim();
      if (!dob) {
        return { ok: false, message: "Pick your date of birth." };
      }
      if (!isPlausibleProfileDOB(dob)) {
        return {
          ok: false,
          message: "Your date of birth must mean you’re between 13 and 120 years old.",
        };
      }
      if (!p.sexId) {
        return { ok: false, message: "Select your gender." };
      }
      return { ok: true };
    }
    case "education": {
      if (!p.university.trim()) {
        return { ok: false, message: "Enter your university / college (or “N/A”)." };
      }
      if (!p.school.trim()) {
        return { ok: false, message: "Enter the school you attended (or “N/A”)." };
      }
      return { ok: true };
    }
    case "enrollment": {
      if (p.enrollmentActive === null) {
        return { ok: false, message: "Say whether you’re in an active study program right now." };
      }
      return { ok: true };
    }
    case "studyProgram": {
      if (!p.studyProgramNotes.trim()) {
        return {
          ok: false,
          message: "Describe your program, year level, or focus so the extra step is meaningful.",
        };
      }
      return { ok: true };
    }
    case "academics": {
      if (!p.subjectsTaken.trim()) {
        return { ok: false, message: "List at least one subject or course area you took." };
      }
      if (!p.qualificationId) {
        return { ok: false, message: "Pick the highest qualification you’ve completed or are pursuing." };
      }
      return { ok: true };
    }
    case "measurements": {
      if (typeof p.heightCm !== "number" || !isHeightCmInRange(p.heightCm)) {
        return { ok: false, message: "Choose a plausible height via the picker." };
      }
      if (typeof p.weightKg !== "number" || !isWeightKgInRange(p.weightKg)) {
        return { ok: false, message: "Choose a plausible weight via the picker." };
      }
      return { ok: true };
    }
    default:
      return { ok: true };
  }
}
