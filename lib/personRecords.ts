import AsyncStorage from "@react-native-async-storage/async-storage";

import type { AcademicProfilePayload } from "@/lib/academicFormTypes";
import { normalizeAcademicPayload, withDerivedMeasures } from "@/lib/academicFormTypes";

const STORAGE_KEY = "lemon_person_records_v1";

export type PersonRecord = {
  id: string;
  savedAt: string;
  payload: AcademicProfilePayload;
};

function makeId(): string {
  return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

function parseList(raw: string | null): PersonRecord[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const out: PersonRecord[] = [];
    for (const row of parsed) {
      if (!row || typeof row !== "object") continue;
      const r = row as Record<string, unknown>;
      const id = typeof r.id === "string" ? r.id.trim() : "";
      const savedAt = typeof r.savedAt === "string" ? r.savedAt.trim() : "";
      if (!id || !savedAt) continue;
      const payload = normalizeAcademicPayload(r.payload);
      out.push({ id, savedAt, payload: withDerivedMeasures(payload) });
    }
    return out;
  } catch {
    return [];
  }
}

export async function loadPersonRecords(): Promise<PersonRecord[]> {
  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  return parseList(raw);
}

async function writeAll(records: PersonRecord[]): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(records));
}

/** Snapshots the current wizard payload as a new record (assignment “person card”). */
export async function appendPersonRecord(payload: AcademicProfilePayload): Promise<PersonRecord> {
  const normalized = withDerivedMeasures(normalizeAcademicPayload(payload));
  const record: PersonRecord = {
    id: makeId(),
    savedAt: new Date().toISOString(),
    payload: normalized,
  };
  const existing = await loadPersonRecords();
  await writeAll([record, ...existing]);
  return record;
}

export async function deletePersonRecord(id: string): Promise<void> {
  const existing = await loadPersonRecords();
  await writeAll(existing.filter((r) => r.id !== id));
}
