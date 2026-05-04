import AsyncStorage from "@react-native-async-storage/async-storage";

import type { AcademicProfilePayload } from "@/lib/academicFormTypes";

const LOCAL_STATE_KEY = "lemon_academic_flow_v1";

export type PersistedAcademicState = {
  sessionId: string;
  payload: AcademicProfilePayload;
  stepIndex: number;
  updatedAt: string;
};

export async function loadLocalAcademicState(): Promise<PersistedAcademicState | null> {
  try {
    const raw = await AsyncStorage.getItem(LOCAL_STATE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PersistedAcademicState;
    if (
      parsed &&
      typeof parsed.sessionId === "string" &&
      typeof parsed.stepIndex === "number" &&
      parsed.payload &&
      typeof parsed.updatedAt === "string"
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export async function saveLocalAcademicState(state: PersistedAcademicState): Promise<void> {
  await AsyncStorage.setItem(LOCAL_STATE_KEY, JSON.stringify(state));
}

export async function clearLocalAcademicState(): Promise<void> {
  await AsyncStorage.removeItem(LOCAL_STATE_KEY);
}
