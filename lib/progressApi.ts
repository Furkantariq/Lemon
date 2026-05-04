import type { AcademicProfilePayload } from "@/lib/academicFormTypes";
import {
  firebaseGetProgress,
  firebasePostProgress,
  isFirebaseBackendConfigured,
} from "@/lib/firebaseProgress";
import type { ProgressResponse } from "@/lib/progressTypes";

export type { ProgressResponse } from "@/lib/progressTypes";

function ensureFirestoreConfigured(): void {
  if (!isFirebaseBackendConfigured()) {
    throw new Error(
      "Firestore sync is disabled — set EXPO_PUBLIC_FIREBASE_API_KEY, EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN, EXPO_PUBLIC_FIREBASE_PROJECT_ID, EXPO_PUBLIC_FIREBASE_APP_ID in project root `.env`, restart Metro (`npx expo start -c`), or add the same vars in Expo dashboard for Preview and rebuild.",
    );
  }
}

export async function postProgress(params: {
  sessionId: string;
  payload: AcademicProfilePayload;
  stepIndex: number;
  signal?: AbortSignal;
  retries?: number;
}): Promise<ProgressResponse> {
  ensureFirestoreConfigured();
  return firebasePostProgress(params);
}

export async function getProgress(params: {
  sessionId: string;
  signal?: AbortSignal;
  retries?: number;
}): Promise<ProgressResponse | null> {
  ensureFirestoreConfigured();
  return firebaseGetProgress(params);
}
