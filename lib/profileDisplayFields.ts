import { formatDobDisplay } from "@/lib/dob";

import type { AcademicProfilePayload } from "./academicFormTypes";
import { labelQualification, labelSex } from "./academicFormTypes";

/** Single source for Records detail rows, Share text, and generated document UI. */
export function getProfileDisplayRows(p: AcademicProfilePayload): { label: string; value: string }[] {
  const enrolled =
    p.enrollmentActive === true ? "Yes" : p.enrollmentActive === false ? "No" : "";
  const gender = labelSex(p.sexId);
  const qual = labelQualification(p.qualificationId);
  return [
    { label: "Name", value: p.fullName.trim() },
    { label: "Birthday", value: formatDobDisplay(p.dateOfBirthISO.trim()) },
    { label: "Age", value: p.ageYears.trim() ? `${p.ageYears.trim()} yrs` : "" },
    { label: "Gender", value: gender === "—" ? "" : gender },
    { label: "Height", value: p.height.trim() },
    { label: "Weight", value: p.weight.trim() },
    { label: "University", value: p.university.trim() },
    { label: "School", value: p.school.trim() },
    { label: "Subjects", value: p.subjectsTaken.trim() },
    { label: "Qualification", value: qual === "—" ? "" : qual },
    { label: "Enrolled now", value: enrolled },
    { label: "Program", value: p.studyProgramNotes.trim() },
  ];
}

export function buildProfileShareText(payload: AcademicProfilePayload, savedAtISO: string): string {
  const title = "ACADEMIC PROFILE SUMMARY";
  const stamped = `Card recorded: ${new Date(savedAtISO).toLocaleString()}`;
  const rows = getProfileDisplayRows(payload);
  const block = rows.map((r) => `${r.label}: ${r.value.trim() || "—"}`).join("\n");
  return `${title}\n${stamped}\n\n${block}`;
}
