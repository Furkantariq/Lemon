import type { AcademicProfilePayload } from "@/lib/academicFormTypes";

export type ProgressResponse = {
  sessionId: string;
  payload: AcademicProfilePayload;
  stepIndex: number;
  updatedAt: string;
};
