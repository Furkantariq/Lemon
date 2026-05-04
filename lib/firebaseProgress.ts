/**
 * Wizard progress persistence: Firestore collection `lemon_progress`, doc id = sessionId.
 * Configure with EXPO_PUBLIC_FIREBASE_* in project root `.env`.
 */

import { initializeApp, type FirebaseOptions, getApps, getApp } from "firebase/app";
import {
  doc,
  getDoc,
  getFirestore,
  setDoc,
  type Firestore,
} from "firebase/firestore";

import type { AcademicProfilePayload } from "@/lib/academicFormTypes";
import type { ProgressResponse } from "@/lib/progressTypes";

const COLLECTION = "lemon_progress";

function readFirebaseEnv(): FirebaseOptions | null {
  const apiKey = process.env.EXPO_PUBLIC_FIREBASE_API_KEY?.trim();
  const authDomain = process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim();
  const projectId = process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID?.trim();
  const appId = process.env.EXPO_PUBLIC_FIREBASE_APP_ID?.trim();

  if (!apiKey || !authDomain || !projectId || !appId) return null;

  const storageBucket = process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET?.trim();
  const messagingSenderId = process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID?.trim();

  return {
    apiKey,
    authDomain,
    projectId,
    appId,
    ...(storageBucket ? { storageBucket } : {}),
    ...(messagingSenderId ? { messagingSenderId } : {}),
  };
}

/** Firestore cannot store undefined — strip recursively. */
function jsonSerializable<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj)) as T;
}

function getFirestoreOrThrow(): Firestore {
  const opts = readFirebaseEnv();
  if (!opts) {
    throw new Error(
      "Firebase env missing — set EXPO_PUBLIC_FIREBASE_API_KEY, AUTH_DOMAIN, PROJECT_ID, APP_ID.",
    );
  }
  try {
    if (getApps().length === 0) initializeApp(opts);
    return getFirestore(getApp());
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : "Firebase init failed");
  }
}

function abortedError(): Error {
  const err = new Error("Aborted");
  err.name = "AbortError";
  return err;
}

function isAbort(e: unknown): boolean {
  return e instanceof Error && e.name === "AbortError";
}

export function isFirebaseBackendConfigured(): boolean {
  return Boolean(readFirebaseEnv());
}

async function sleepBackoff(attempt: number): Promise<void> {
  await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
}

export async function firebasePostProgress(params: {
  sessionId: string;
  payload: AcademicProfilePayload;
  stepIndex: number;
  signal?: AbortSignal;
  retries?: number;
}): Promise<ProgressResponse> {
  const { sessionId, payload, stepIndex, signal } = params;
  const retries = params.retries ?? 2;

  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    if (signal?.aborted) throw abortedError();
    try {
      const db = getFirestoreOrThrow();
      const updatedAt = new Date().toISOString();
      const row: ProgressResponse = {
        sessionId,
        payload: jsonSerializable(payload),
        stepIndex,
        updatedAt,
      };
      await setDoc(doc(db, COLLECTION, sessionId), jsonSerializable(row) as Record<string, unknown>);
      return row;
    } catch (e) {
      lastErr = e;
      if (isAbort(e)) throw e;
      if (attempt === retries) break;
      await sleepBackoff(attempt);
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error("Firebase sync failed");
}

export async function firebaseGetProgress(params: {
  sessionId: string;
  signal?: AbortSignal;
  retries?: number;
}): Promise<ProgressResponse | null> {
  const { sessionId, signal } = params;
  const retries = params.retries ?? 2;

  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    if (signal?.aborted) throw abortedError();
    try {
      const db = getFirestoreOrThrow();
      const snap = await getDoc(doc(db, COLLECTION, sessionId));
      if (!snap.exists) return null;
      const data = snap.data() as Partial<ProgressResponse>;
      const sessionOk = typeof data.sessionId === "string" ? data.sessionId : sessionId;
      if (data.payload == null || typeof data.stepIndex !== "number" || typeof data.updatedAt !== "string") {
        return null;
      }
      return {
        sessionId: sessionOk,
        payload: data.payload as AcademicProfilePayload,
        stepIndex: data.stepIndex,
        updatedAt: data.updatedAt,
      };
    } catch (e) {
      lastErr = e;
      if (isAbort(e)) throw e;
      if (attempt === retries) break;
      await sleepBackoff(attempt);
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error("Firebase load failed");
}
