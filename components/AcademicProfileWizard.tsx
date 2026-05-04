import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useColorScheme,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import {
  QUALIFICATION_OPTIONS,
  SEX_OPTIONS,
  SHORT_STEP_LABELS,
  academicStepOrder,
  emptyAcademicPayload,
  labelQualification,
  labelSex,
  normalizeAcademicPayload,
  validateAcademicStep,
  withDerivedMeasures,
  type SexOptionId,
  type AcademicProfilePayload,
  type AcademicStepKind,
  type QualificationOptionId,
} from "@/lib/academicFormTypes";
import { palette } from "@/lib/appPalette";
import {
  loadLocalAcademicState,
  saveLocalAcademicState,
  type PersistedAcademicState,
} from "@/lib/persist";
import { getProgress, postProgress } from "@/lib/progressApi";
import { getOrCreateSessionId, rotateSessionId } from "@/lib/session";
import { DobPickerField } from "@/components/DobPickerField";
import { DropdownModalPicker } from "@/components/DropdownModalPicker";
import { HeightWeightPickers } from "@/components/HeightWeightPickers";
import { ProfileStepChart } from "@/components/ProfileStepChart";
import { formatDobDisplay } from "@/lib/dob";
import { appendPersonRecord } from "@/lib/personRecords";

export type WizardHydrateMode = "resume" | "fresh";

export type AcademicProfileWizardProps = {
  /** When embedded in a modal — show a top bar with Close. */
  showDismissHeader?: boolean;
  onDismiss?: () => void;
  /**
   * `resume` merges local + Firestore progress.
   * `fresh` starts an empty wizard with a **new session id** (no prior GET / POST payload reused).
   */
  hydrateMode?: WizardHydrateMode;
};

type HydrateState = "loading" | "ready" | "error";

function clampStepIndex(index: number, orderLength: number): number {
  if (orderLength <= 0) return 0;
  return Math.min(Math.max(index, 0), orderLength - 1);
}

function pickNewer(local: PersistedAcademicState | null, remote: PersistedAcademicState | null): PersistedAcademicState | null {
  if (!local && !remote) return null;
  if (!local) return remote;
  if (!remote) return local;
  return new Date(remote.updatedAt).getTime() >= new Date(local.updatedAt).getTime()
    ? remote
    : local;
}

function OptionChip({
  title,
  description,
  selected,
  scheme,
  onPress,
}: {
  title: string;
  description?: string;
  selected: boolean;
  scheme: keyof typeof palette;
  onPress: () => void;
}) {
  const c = palette[scheme];
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={[
        styles.option,
        {
          borderColor: selected ? c.accent : c.border,
          backgroundColor: selected ? c.accentMuted : c.card,
        },
      ]}
    >
      <Text style={[styles.optionTitle, { color: c.text }]}>{title}</Text>
      {description ? (
        <Text style={[styles.optionDesc, { color: c.muted }]}>{description}</Text>
      ) : null}
    </Pressable>
  );
}

export function AcademicProfileWizard({
  showDismissHeader = false,
  onDismiss,
  hydrateMode = "resume",
}: AcademicProfileWizardProps) {
  const scheme = useColorScheme() === "dark" ? "dark" : "light";
  const c = palette[scheme];
  const insets = useSafeAreaInsets();

  const safeEdges = useMemo(
    () =>
      showDismissHeader
        ? (["left", "right", "bottom"] as const)
        : (["top", "left", "right"] as const),
    [showDismissHeader],
  );

  const dismissHeader =
    showDismissHeader && onDismiss ? (
      <View
        style={[
          styles.dismissBar,
          {
            borderBottomWidth: StyleSheet.hairlineWidth,
            borderBottomColor: c.border,
            backgroundColor: c.bg,
            paddingTop: Math.max(insets.top, 10),
            paddingBottom: 10,
          },
        ]}
      >
        <Pressable onPress={onDismiss} hitSlop={12} accessibilityRole="button">
          <Text style={{ color: c.accent, fontWeight: "800", fontSize: 17 }}>Close</Text>
        </Pressable>
        <Text style={[styles.dismissTitle, { color: c.text }]} numberOfLines={1}>
          New profile
        </Text>
        <View style={{ width: 56 }} />
      </View>
    ) : null;

  const [hydrateState, setHydrateState] = useState<HydrateState>("loading");
  const [hydrateError, setHydrateError] = useState<string | null>(null);

  /** After user taps Next with invalid data, surface red helper text until fixed or step changes. */
  const [showValidationAfterAttempt, setShowValidationAfterAttempt] = useState(false);

  const [sessionId, setSessionIdState] = useState<string | null>(null);

  const [payload, setPayload] = useState<AcademicProfilePayload>(() => emptyAcademicPayload());
  const [stepIndex, setStepIndexRaw] = useState(0);

  const [syncPending, setSyncPending] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  const order = useMemo(() => academicStepOrder(payload), [payload]);

  const orderSig = order.join("|");
  useEffect(() => {
    setStepIndexRaw((idx) => clampStepIndex(idx, order.length));
  }, [orderSig, order.length]);

  const hydrate = useCallback(async () => {
    setHydrateError(null);
    setHydrateState("loading");
    try {
      if (hydrateMode === "fresh") {
        const sid = await rotateSessionId();
        setSessionIdState(sid);
        const blank = emptyAcademicPayload();
        const ts = new Date().toISOString();
        setPayload(blank);
        setStepIndexRaw(0);
        await saveLocalAcademicState({
          sessionId: sid,
          payload: blank,
          stepIndex: 0,
          updatedAt: ts,
        });
        try {
          await postProgress({
            sessionId: sid,
            payload: blank,
            stepIndex: 0,
          });
          setSyncError(null);
        } catch {
          setSyncError("New draft — offline or Firestore unreachable. Fix network and Retry.");
        }
        setHydrateState("ready");
        return;
      }

      const sid = await getOrCreateSessionId();
      setSessionIdState(sid);

      const localRaw = await loadLocalAcademicState();
      const mergedLocal = localRaw && localRaw.sessionId === sid ? localRaw : null;

      let remoteRow: PersistedAcademicState | null = null;
      let remoteFailed = false;

      try {
        const remote = await getProgress({ sessionId: sid });
        if (remote) {
          remoteRow = {
            sessionId: remote.sessionId,
            payload: normalizeAcademicPayload(remote.payload),
            stepIndex: remote.stepIndex,
            updatedAt: remote.updatedAt,
          };
        }
      } catch {
        remoteFailed = true;
      }

      if (remoteFailed && mergedLocal) {
        const p = normalizeAcademicPayload(mergedLocal.payload);
        const ord = academicStepOrder(p);
        const nextIndex = clampStepIndex(mergedLocal.stepIndex, ord.length);
        setPayload(p);
        setStepIndexRaw(nextIndex);
        await saveLocalAcademicState({ ...mergedLocal, payload: p, stepIndex: nextIndex });
        setSyncError("Could not reach Firestore. Showing data saved on this device.");
        setHydrateState("ready");
        return;
      }

      if (remoteFailed && !mergedLocal) {
        setPayload(emptyAcademicPayload());
        setStepIndexRaw(0);
        setHydrateError(null);
        setSyncError("Firestore unreachable — you can finish offline; fix network/Firebase and Retry to sync.");
        setHydrateState("ready");
        return;
      }

      const chosen = pickNewer(mergedLocal, remoteRow);
      if (!chosen) {
        setPayload(emptyAcademicPayload());
        setStepIndexRaw(0);
        setHydrateState("ready");
        setSyncError(null);
        return;
      }

      const p = normalizeAcademicPayload(chosen.payload);
      const ord = academicStepOrder(p);
      const nextIndex = clampStepIndex(chosen.stepIndex, ord.length);
      setPayload(p);
      setStepIndexRaw(nextIndex);

      await saveLocalAcademicState({
        sessionId: sid,
        payload: p,
        stepIndex: nextIndex,
        updatedAt: chosen.updatedAt,
      });
      setHydrateState("ready");
      setSyncError(null);
    } catch (e) {
      setHydrateError(e instanceof Error ? e.message : "Failed to load.");
      setHydrateState("error");
    }
  }, [hydrateMode]);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  const persistAndSync = useCallback(async (sid: string, next: PersistedAcademicState, signal?: AbortSignal) => {
    await saveLocalAcademicState(next);
    setSyncError(null);
    setSyncPending(true);
    try {
      await postProgress({
        sessionId: sid,
        payload: next.payload,
        stepIndex: next.stepIndex,
        signal,
      });
    } catch (e) {
      setSyncError(e instanceof Error ? e.message : "Could not sync to Firestore.");
    } finally {
      setSyncPending(false);
    }
  }, []);

  const bumpUpdatedAt = () => new Date().toISOString();

  const schedulePersist = useCallback(
    (payloadOverride: AcademicProfilePayload, stepIdx: number, sid?: string | null) => {
      const id = sid ?? sessionId;
      if (!id || hydrateState !== "ready") return;
      void persistAndSync(id, {
        sessionId: id,
        payload: withDerivedMeasures(payloadOverride),
        stepIndex: stepIdx,
        updatedAt: bumpUpdatedAt(),
      });
    },
    [hydrateState, persistAndSync, sessionId],
  );

  const savePersonToRecords = useCallback(async () => {
    if (!payload.fullName.trim()) {
      Alert.alert("Name required", "Add a full name on the Bio step before saving a person card.");
      return;
    }
    try {
      await appendPersonRecord(payload);
      Alert.alert(
        "Added to Records",
        `"${payload.fullName.trim()}" appears on the Records tab. Open the card → Generate document for a Review-style recap, or Share as plain text.`,
      );
    } catch (e) {
      Alert.alert("Could not save", e instanceof Error ? e.message : "Try again.");
    }
  }, [payload]);

  const sexPickerOptions = useMemo(
    () => SEX_OPTIONS.map((s) => ({ value: s.id, label: s.label } satisfies { value: SexOptionId; label: string })),
    [],
  );
  const qualPickerOptions = useMemo(
    () =>
      QUALIFICATION_OPTIONS.map((q) => ({ value: q.id, label: q.label }) satisfies {
        value: QualificationOptionId;
        label: string;
      }),
    [],
  );

  const currentKind = order[clampStepIndex(stepIndex, order.length)] ?? "identity";

  useLayoutEffect(() => {
    if (hydrateState !== "ready" || currentKind !== "measurements") return;
    setPayload((prev) => {
      if (prev.heightCm != null && prev.weightKg != null) return prev;
      return withDerivedMeasures({
        ...prev,
        heightCm: prev.heightCm ?? 171,
        weightKg: prev.weightKg ?? 69,
      });
    });
  }, [currentKind, hydrateState]);

  const validation = useMemo(() => {
    if (currentKind === "summary") return { ok: true as const };
    return validateAcademicStep(currentKind, payload);
  }, [currentKind, payload]);

  useEffect(() => {
    setShowValidationAfterAttempt(false);
  }, [currentKind]);

  const orderTitles = useMemo(() => order.map((k) => SHORT_STEP_LABELS[k]), [order]);

  const goNext = useCallback(() => {
    const v =
      currentKind === "summary" ? ({ ok: true } as const) : validateAcademicStep(currentKind, payload);
    if (!v.ok) {
      setShowValidationAfterAttempt(true);
      return;
    }
    if (currentKind === "summary") {
      void savePersonToRecords();
      return;
    }
    const nextIndex = clampStepIndex(stepIndex + 1, order.length);
    setStepIndexRaw(nextIndex);
    schedulePersist(payload, nextIndex);
  }, [currentKind, order.length, payload, savePersonToRecords, schedulePersist, stepIndex]);

  const goBack = useCallback(() => {
    if (stepIndex <= 0) return;
    const prev = clampStepIndex(stepIndex - 1, order.length);
    setStepIndexRaw(prev);
    schedulePersist(payload, prev);
  }, [order.length, payload, schedulePersist, stepIndex]);

  const goToStep = useCallback(
    (kind: AcademicStepKind) => {
      const idx = order.indexOf(kind);
      if (idx < 0) return;
      setStepIndexRaw(idx);
      schedulePersist(payload, idx);
    },
    [order, payload, schedulePersist],
  );

  const retryHydrate = useCallback(() => {
    void hydrate();
  }, [hydrate]);

  const retrySync = useCallback(() => {
    if (!sessionId) return;
    void persistAndSync(sessionId, {
      sessionId,
      payload: withDerivedMeasures(payload),
      stepIndex: clampStepIndex(stepIndex, order.length),
      updatedAt: bumpUpdatedAt(),
    });
  }, [order.length, payload, persistAndSync, sessionId, stepIndex]);

  const update = useCallback(<K extends keyof AcademicProfilePayload>(key: K, value: AcademicProfilePayload[K]) => {
    setPayload((p) => {
      let next = { ...p, [key]: value } as AcademicProfilePayload;
      if (key === "enrollmentActive" && value === false) {
        next = { ...next, studyProgramNotes: "" };
      }
      return withDerivedMeasures(next);
    });
  }, []);

  if (hydrateState === "loading") {
    return (
      <SafeAreaView style={[styles.root, { backgroundColor: c.bg }]} edges={[...safeEdges]}>
        {dismissHeader}
        <View style={[styles.center, styles.centerFill]}>
          <ActivityIndicator color={c.accent} size="large" />
          <Text style={[styles.loadingLabel, { color: c.muted }]}>Restoring profile…</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (hydrateState === "error") {
    return (
      <SafeAreaView style={[styles.root, { backgroundColor: c.bg }]} edges={[...safeEdges]}>
        {dismissHeader}
        <View style={[styles.center, styles.centerFill]}>
          <Text style={[styles.errTitle, { color: c.text }]}>Couldn’t resume</Text>
          <Text style={[styles.errBody, { color: c.muted }]}>{hydrateError}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={retryHydrate}
            style={[styles.retryBtn, { backgroundColor: c.accent }]}
          >
            <Text style={{ color: c.onAccent, fontWeight: "700" }}>Retry</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: c.bg }]} edges={[...safeEdges]}>
      {dismissHeader}
      <View style={[styles.banner, { backgroundColor: syncError ? c.accentMuted : "transparent", borderBottomColor: c.border }]}>
        {syncError ? (
          <View style={styles.bannerRow}>
            <Text style={[styles.bannerText, { color: c.text }]} accessibilityLiveRegion="polite">
              {syncError}
            </Text>
            <Pressable accessibilityRole="button" onPress={retrySync} style={[styles.bannerBtn, { borderColor: c.accent }]}>
              {syncPending ? (
                <ActivityIndicator color={c.accent} />
              ) : (
                <Text style={[styles.bannerBtnLabel, { color: c.accent }]}>Retry</Text>
              )}
            </Pressable>
          </View>
        ) : syncPending ? (
          <Text style={[styles.bannerText, { color: c.muted, paddingVertical: 4 }]}>Saving…</Text>
        ) : null}
      </View>

      <View style={styles.hero}>
        <Text style={[styles.brandTitle, { color: c.text }]}>Academic profile</Text>
        <Text style={[styles.brandLead, { color: c.muted }]}>
          One coherent form: bio → body → schooling → coursework (subjects & level) → enrollment, optional program snapshot → recap.
        </Text>
      </View>

      <View style={styles.progressOuter}>
        <ProfileStepChart
          activeIndexZeroBased={clampStepIndex(stepIndex, order.length)}
          titles={orderTitles}
          stepLabelShort={SHORT_STEP_LABELS[currentKind]}
        />
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.sheet, { borderColor: c.border, backgroundColor: c.card }]}>
          {showValidationAfterAttempt && !validation.ok ? (
            <View
              accessibilityLiveRegion="polite"
              style={[styles.validationBox, { borderColor: c.danger, backgroundColor: c.accentMuted }]}
            >
              <Text style={[styles.validationText, { color: c.danger }]}>{validation.message}</Text>
            </View>
          ) : null}

          {currentKind === "identity" ? (
            <>
              <Text style={[styles.title, { color: c.text }]}>Identity</Text>
              <Text style={[styles.subtitle, { color: c.muted }]}>
                Name, date of birth, and gender.
              </Text>
              <Text style={[styles.fieldLabel, { color: c.muted }]}>Full name</Text>
              <TextInput
                value={payload.fullName}
                onChangeText={(t) => update("fullName", t)}
                placeholder="Enter your name"
                placeholderTextColor={c.muted}
                style={[styles.input, { color: c.text, borderColor: c.border, backgroundColor: c.bg }]}
              />
              <DobPickerField
                label="Date of birth"
                helper="Choose year first, then open the calendar for month and day. Age updates automatically."
                valueISO={payload.dateOfBirthISO}
                onCommit={(iso) => update("dateOfBirthISO", iso)}
              />
              <DropdownModalPicker<SexOptionId>
                label="Gender"
                options={sexPickerOptions}
                value={payload.sexId}
                placeholder="Tap to choose"
                onChange={(v) => update("sexId", v)}
              />
            </>
          ) : null}

          {currentKind === "education" ? (
            <>
              <Text style={[styles.title, { color: c.text }]}>Schools</Text>
              <Text style={[styles.subtitle, { color: c.muted }]}>
                Enter your institutions in your own words — use “N/A” if something does not apply.
              </Text>
              <Text style={[styles.fieldLabel, { color: c.muted }]}>University / college</Text>
              <TextInput
                value={payload.university}
                onChangeText={(t) => update("university", t)}
                placeholder="Enter your university or college"
                placeholderTextColor={c.muted}
                style={[styles.input, { color: c.text, borderColor: c.border, backgroundColor: c.bg }]}
              />
              <Text style={[styles.fieldLabel, { color: c.muted }]}>School attended</Text>
              <TextInput
                value={payload.school}
                onChangeText={(t) => update("school", t)}
                placeholder="Enter your school"
                placeholderTextColor={c.muted}
                style={[styles.input, { color: c.text, borderColor: c.border, backgroundColor: c.bg }]}
              />
            </>
          ) : null}

          {currentKind === "enrollment" ? (
            <>
              <Text style={[styles.title, { color: c.text }]}>Active study program?</Text>
              <Text style={[styles.subtitle, { color: c.muted }]}>
                Are you in an active course or program right now? If yes, the next step collects a short program snapshot.
              </Text>
              <OptionChip
                scheme={scheme}
                title="Yes — I’m enrolled right now"
                description="Expect the next step about your course / year."
                selected={payload.enrollmentActive === true}
                onPress={() => update("enrollmentActive", true)}
              />
              <OptionChip
                scheme={scheme}
                title="Not currently"
                description="We skip the program detail step."
                selected={payload.enrollmentActive === false}
                onPress={() => update("enrollmentActive", false)}
              />
            </>
          ) : null}

          {currentKind === "studyProgram" ? (
            <>
              <Text style={[styles.title, { color: c.text }]}>Program snapshot</Text>
              <Text style={[styles.subtitle, { color: c.muted }]}>
                Only because you said you’re studying — helps this demo show branching logic.
              </Text>
              <Text style={[styles.fieldLabel, { color: c.muted }]}>Program, year, focus</Text>
              <TextInput
                value={payload.studyProgramNotes}
                onChangeText={(t) => update("studyProgramNotes", t)}
                placeholder="e.g. BSc Computer Science · Year 2 · AI track"
                placeholderTextColor={c.muted}
                multiline
                style={[styles.textArea, { color: c.text, borderColor: c.border, backgroundColor: c.bg }]}
              />
            </>
          ) : null}

          {currentKind === "academics" ? (
            <>
              <Text style={[styles.title, { color: c.text }]}>Subjects & level</Text>
              <Text style={[styles.subtitle, { color: c.muted }]}>What you studied and the highest tier you’ve reached.</Text>
              <Text style={[styles.fieldLabel, { color: c.muted }]}>Subjects / courses taken</Text>
              <TextInput
                value={payload.subjectsTaken}
                onChangeText={(t) => update("subjectsTaken", t)}
                placeholder="Comma or line separated"
                placeholderTextColor={c.muted}
                multiline
                style={[styles.textArea, { color: c.text, borderColor: c.border, backgroundColor: c.bg }]}
              />
              <DropdownModalPicker<QualificationOptionId>
                label="Highest qualification"
                helper="Completed or in progress — pick the closest match."
                options={qualPickerOptions}
                value={payload.qualificationId}
                placeholder="Tap to choose"
                onChange={(v) => update("qualificationId", v)}
              />
            </>
          ) : null}

          {currentKind === "measurements" ? (
            <>
              <Text style={[styles.title, { color: c.text }]}>Measurements</Text>
              <Text style={[styles.subtitle, { color: c.muted }]}>
                Height and weight use native pickers; the line under each block shows the other unit.
              </Text>
              <HeightWeightPickers
                compact
                pref={payload.measurementUnit}
                heightCm={payload.heightCm}
                weightKg={payload.weightKg}
                onPref={(m) => update("measurementUnit", m)}
                onHeightCm={(cm) => update("heightCm", cm)}
                onWeightKg={(kg) => update("weightKg", kg)}
              />
            </>
          ) : null}

          {currentKind === "summary" ? (
            <>
              <Text style={[styles.title, { color: c.text }]}>Summary</Text>
              <Text style={[styles.subtitle, { color: c.muted }]}>
                Tap Edit to revise — draft syncs to Firestore while you step through. Tap Save to add this profile to the Records tab
                (local).
              </Text>
              <SummaryRow scheme={scheme} label="Name" value={payload.fullName.trim()} onEdit={() => goToStep("identity")} />
              <SummaryRow
                scheme={scheme}
                label="Birthday"
                value={formatDobDisplay(payload.dateOfBirthISO.trim())}
                onEdit={() => goToStep("identity")}
              />
              <SummaryRow
                scheme={scheme}
                label="Age"
                value={payload.ageYears.trim() ? `${payload.ageYears.trim()} yrs` : "—"}
                onEdit={() => goToStep("identity")}
              />
              <SummaryRow
                scheme={scheme}
                label="Gender"
                value={labelSex(payload.sexId)}
                onEdit={() => goToStep("identity")}
              />
              <SummaryRow scheme={scheme} label="Height" value={payload.height.trim()} onEdit={() => goToStep("measurements")} />
              <SummaryRow scheme={scheme} label="Weight" value={payload.weight.trim()} onEdit={() => goToStep("measurements")} />
              <SummaryRow scheme={scheme} label="University" value={payload.university.trim()} onEdit={() => goToStep("education")} />
              <SummaryRow scheme={scheme} label="School" value={payload.school.trim()} onEdit={() => goToStep("education")} />
              <SummaryRow scheme={scheme} label="Subjects" value={payload.subjectsTaken.trim()} onEdit={() => goToStep("academics")} />
              <SummaryRow
                scheme={scheme}
                label="Qualification"
                value={labelQualification(payload.qualificationId)}
                onEdit={() => goToStep("academics")}
              />
              <SummaryRow
                scheme={scheme}
                label="Enrolled now"
                value={
                  payload.enrollmentActive === true ? "Yes" : payload.enrollmentActive === false ? "No" : "—"
                }
                onEdit={() => goToStep("enrollment")}
              />
              {payload.enrollmentActive === true && payload.studyProgramNotes.trim() ? (
                <SummaryRow
                  scheme={scheme}
                  label="Program"
                  value={payload.studyProgramNotes.trim()}
                  onEdit={() => goToStep("studyProgram")}
                />
              ) : null}
            </>
          ) : null}
        </View>
      </ScrollView>

      <View
        style={[
          styles.footer,
          {
            borderTopColor: c.border,
            backgroundColor: c.bg,
            paddingBottom: Platform.OS === "ios" ? 28 : 16,
            ...Platform.select({
              ios: {
                shadowColor: "#000",
                shadowOpacity: 0.06,
                shadowOffset: { width: 0, height: -2 },
                shadowRadius: 6,
              },
              android: { elevation: 8 },
              default: {},
            }),
          },
        ]}
      >
        <Pressable
          onPress={goBack}
          disabled={stepIndex <= 0}
          accessibilityRole="button"
          style={[
            styles.secondaryBtn,
            { borderColor: c.border },
            stepIndex <= 0 ? styles.btnDisabled : null,
          ]}
        >
          <Text style={[styles.secondaryLabel, { color: c.text }]}>Back</Text>
        </Pressable>
        <View style={styles.footerSpacer} />
        <Pressable
          onPress={goNext}
          accessibilityRole="button"
          accessibilityLabel={currentKind === "summary" ? "Save to Records" : "Next"}
          style={[styles.primaryBtn, { backgroundColor: c.accent }]}
        >
          <Text style={[styles.primaryLabel, { color: c.onAccent }]}>
            {currentKind === "summary" ? "Save" : "Next"}
          </Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

function SummaryRow({
  label,
  value,
  scheme,
  onEdit,
}: {
  label: string;
  value: string;
  scheme: keyof typeof palette;
  onEdit: () => void;
}) {
  const c = palette[scheme];
  const display = value.length > 0 ? value : "—";
  return (
    <View style={[styles.sumRow, { borderColor: c.border, backgroundColor: c.bg }]}>
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={[styles.sumLabel, { color: c.muted }]}>{label}</Text>
        <Text style={[styles.sumValue, { color: c.text }]} selectable>
          {display}
        </Text>
      </View>
      <Pressable onPress={onEdit} accessibilityRole="button">
        <Text style={{ color: c.accent, fontWeight: "700" }}>Edit</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  dismissBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
  },
  dismissTitle: { flex: 1, fontSize: 17, fontWeight: "800", textAlign: "center" },
  center: { justifyContent: "center", alignItems: "center", padding: 24, gap: 12 },
  centerFill: { flex: 1 },
  loadingLabel: { marginTop: 12, fontSize: 15 },
  errTitle: { fontSize: 20, fontWeight: "800" },
  errBody: { textAlign: "center", lineHeight: 22 },
  retryBtn: { marginTop: 8, paddingVertical: 12, paddingHorizontal: 24, borderRadius: 12 },
  banner: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 4, borderBottomWidth: StyleSheet.hairlineWidth },
  bannerRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  bannerText: { flex: 1, fontSize: 13 },
  bannerBtn: { borderWidth: 1, borderRadius: 10, paddingVertical: 6, paddingHorizontal: 12, minWidth: 84, alignItems: "center", justifyContent: "center", minHeight: 36 },
  bannerBtnLabel: { fontWeight: "700", fontSize: 13 },
  hero: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 4 },
  brandTitle: { fontSize: 22, fontWeight: "800" },
  brandLead: { fontSize: 14, lineHeight: 20, marginTop: 4 },
  progressOuter: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 8 },
  scroll: { paddingHorizontal: 20, paddingBottom: 148, paddingTop: 4 },
  sheet: { borderWidth: 1, borderRadius: 20, padding: 18, gap: 8 },
  validationBox: { borderWidth: 1, borderRadius: 12, padding: 12, marginBottom: 12 },
  validationText: { fontSize: 14, fontWeight: "700" },
  title: { fontSize: 24, fontWeight: "800", letterSpacing: -0.2 },
  subtitle: { fontSize: 15, lineHeight: 21, marginBottom: 12 },
  fieldLabel: { fontSize: 13, fontWeight: "600", marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
  },
  textArea: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    minHeight: 120,
    textAlignVertical: "top",
  },
  option: {
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 14,
    marginBottom: 10,
    gap: 4,
  },
  optionTitle: { fontSize: 16, fontWeight: "600" },
  optionDesc: { fontSize: 14, lineHeight: 18 },
  sumRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
  },
  sumLabel: { fontSize: 13, fontWeight: "600" },
  sumValue: { fontSize: 16, fontWeight: "600" },
  footer: {
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 20,
    paddingVertical: 14,
    alignItems: "center",
    borderTopWidth: StyleSheet.hairlineWidth,
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
  },
  secondaryBtn: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 48,
  },
  btnDisabled: { opacity: 0.35 },
  secondaryLabel: { fontWeight: "700", fontSize: 16 },
  footerSpacer: { flex: 1 },
  primaryBtn: {
    flex: 2,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 48,
  },
  primaryLabel: { fontWeight: "800", fontSize: 16 },
});