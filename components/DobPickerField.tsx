import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useColorScheme,
} from "react-native";
import DateTimePicker, { type DateTimePickerEvent } from "@react-native-community/datetimepicker";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { DropdownModalPicker } from "@/components/DropdownModalPicker";
import { palette } from "@/lib/appPalette";
import {
  clampDateInsideYear,
  dobBoundsForProfile,
  dobRangeInCalendarYear,
  formatDateOfBirthISO,
  formatDobDisplay,
  isPlausibleProfileDOB,
  parseDateOfBirthISO,
  yearPickerOptions,
} from "@/lib/dob";

type Props = {
  label: string;
  helper?: string;
  valueISO: string;
  onCommit: (iso: string) => void;
  disabled?: boolean;
};

function committedCalendarDate(isoTrim: string, minD: Date, maxD: Date): Date | null {
  const p = parseDateOfBirthISO(isoTrim);
  if (!p || !isPlausibleProfileDOB(isoTrim)) return null;
  const t = p.getTime();
  if (t < minD.getTime() || t > maxD.getTime()) return null;
  return new Date(p.getFullYear(), p.getMonth(), p.getDate());
}

/** Year string that matches `yearPickerOptions`; falls back so the dropdown never shows invalid selection. */
function listedYearForDraft(draft: Date, opts: { value: string }[], maxD: Date): string {
  const y = String(draft.getFullYear());
  if (opts.some((o) => o.value === y)) return y;
  return String(maxD.getFullYear());
}

export function DobPickerField({ label, helper, valueISO, onCommit, disabled }: Props) {
  const scheme = useColorScheme() === "dark" ? "dark" : "light";
  const c = palette[scheme];
  const insets = useSafeAreaInsets();

  const { minDate: minD, maxDate: maxD } = useMemo(() => dobBoundsForProfile(), []);

  const yearOptions = useMemo(() => yearPickerOptions(minD, maxD), [minD, maxD]);

  const display = formatDobDisplay(valueISO);

  const parsedCommitted = useMemo(
    () => committedCalendarDate(valueISO.trim(), minD, maxD),
    [valueISO, minD, maxD],
  );

  const [draft, setDraft] = useState<Date | null>(() => committedCalendarDate(valueISO.trim(), minD, maxD));
  const [webText, setWebText] = useState(valueISO.trim());
  const [androidOpen, setAndroidOpen] = useState(false);
  const [iosOpen, setIosOpen] = useState(false);
  const [webOpen, setWebOpen] = useState(false);

  const isoMin = formatDateOfBirthISO(minD);
  const isoMax = formatDateOfBirthISO(maxD);

  const calendarYear =
    draft?.getFullYear() ?? parsedCommitted?.getFullYear() ?? maxD.getFullYear();

  const calendarBounds = useMemo(
    () => dobRangeInCalendarYear(calendarYear, minD, maxD),
    [calendarYear, minD, maxD],
  );

  const yearDropdownValue = useMemo((): string | null => {
    if (parsedCommitted) {
      const y = String(parsedCommitted.getFullYear());
      return yearOptions.some((o) => o.value === y) ? y : listedYearForDraft(parsedCommitted, yearOptions, maxD);
    }
    if (draft) return listedYearForDraft(draft, yearOptions, maxD);
    return null;
  }, [parsedCommitted, draft, yearOptions, maxD]);

  const monthDayDisabled = parsedCommitted === null && draft === null;

  const prevIsoRef = useRef(valueISO);
  useEffect(() => {
    if (prevIsoRef.current === valueISO) return;
    prevIsoRef.current = valueISO;
    setDraft(committedCalendarDate(valueISO.trim(), minD, maxD));
    setWebText(valueISO.trim());
  }, [valueISO, minD, maxD]);

  const commitDate = useCallback(
    (d: Date) => {
      const iso = formatDateOfBirthISO(d);
      if (isPlausibleProfileDOB(iso)) {
        onCommit(iso);
      }
    },
    [onCommit],
  );

  const openCalendar = () => {
    const d = draft ?? parsedCommitted;
    if (d == null) return;
    setDraft(new Date(d.getFullYear(), d.getMonth(), d.getDate()));
    if (Platform.OS === "android") setAndroidOpen(true);
    else setIosOpen(true);
  };

  const openWeb = () => {
    const t = webText.trim();
    const parsed = committedCalendarDate(t, minD, maxD);
    if (parsed) {
      setWebText(formatDateOfBirthISO(parsed));
    } else {
      setWebText("");
    }
    setWebOpen(true);
  };

  const onYearChange = (vy: string) => {
    const yNum = Number.parseInt(vy, 10);
    if (!Number.isFinite(yNum)) return;
    const seed =
      draft != null && draft.getFullYear() === yNum
        ? draft
        : new Date(yNum, 5, 15);
    setDraft(clampDateInsideYear(seed, yNum, minD, maxD));
  };

  const onAndroidChange = (event: DateTimePickerEvent, picked?: Date) => {
    setAndroidOpen(false);
    if (event.type === "dismissed") return;
    if (picked == null || Number.isNaN(picked.getTime())) return;
    const bounded = clampDateInsideYear(picked, picked.getFullYear(), minD, maxD);
    setDraft(bounded);
    commitDate(bounded);
  };

  const saveIos = () => {
    if (draft == null) return;
    const bounded = clampDateInsideYear(draft, draft.getFullYear(), minD, maxD);
    setDraft(bounded);
    commitDate(bounded);
    setIosOpen(false);
  };

  const saveWeb = () => {
    const t = webText.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(t)) return;
    const parsed = parseDateOfBirthISO(t);
    if (parsed && isPlausibleProfileDOB(t)) {
      onCommit(t);
      setWebOpen(false);
    }
  };

  const onWebYearChange = (vy: string) => {
    const yNum = Number.parseInt(vy, 10);
    if (!Number.isFinite(yNum)) return;
    const p = committedCalendarDate(webText.trim(), minD, maxD);
    const base = p ?? new Date(yNum, 5, 15);
    const next = clampDateInsideYear(base, yNum, minD, maxD);
    setWebText(formatDateOfBirthISO(next));
  };

  const webParsedCommitted = useMemo(
    () => committedCalendarDate(webText.trim(), minD, maxD),
    [webText, minD, maxD],
  );
  const webYearDropdownValue = useMemo((): string | null => {
    if (!webParsedCommitted) return null;
    return listedYearForDraft(webParsedCommitted, yearOptions, maxD);
  }, [webParsedCommitted, yearOptions, maxD]);

  const monthDayRowLabel =
    parsedCommitted !== null
      ? parsedCommitted.toLocaleDateString(undefined, { day: "numeric", month: "short" })
      : monthDayDisabled
        ? "Pick a year first"
        : "Tap for month & day";

  return (
    <View style={{ gap: 6 }}>
      <Text style={[styles.lab, { color: c.muted }]}>{label}</Text>
      {helper ? <Text style={[styles.help, { color: c.muted }]}>{helper}</Text> : null}

      {Platform.OS === "web" ? (
        <Pressable
          accessibilityRole="button"
          disabled={disabled}
          accessibilityHint="Opens date editor"
          onPress={() => openWeb()}
          style={[styles.trigger, { borderColor: c.border, backgroundColor: c.bg }, disabled && { opacity: 0.5 }]}
        >
          <Text style={[styles.triggerText, { color: display ? c.text : c.muted }]} selectable>
            {display || "Tap to choose date"}
          </Text>
          <Text style={[styles.chev, { color: c.accent }]}>▾</Text>
        </Pressable>
      ) : (
        <View style={styles.dobRow}>
          <View style={styles.dobCol}>
            <Text style={[styles.lab, { color: c.muted }]}>Year</Text>
            <DropdownModalPicker
              showCaption={false}
              label={`${label} — year`}
              options={yearOptions}
              value={yearDropdownValue}
              placeholder="Choose year"
              onChange={onYearChange}
              disabled={disabled}
            />
          </View>
          <View style={styles.dobCol}>
            <Text style={[styles.lab, { color: c.muted }]}>Month & day</Text>
            <Pressable
              accessibilityRole="button"
              disabled={disabled || monthDayDisabled}
              accessibilityHint={monthDayDisabled ? "Choose a year first, then pick month and day" : "Opens calendar for month and day"}
              accessibilityLabel={`${label} month and day`}
              onPress={() => openCalendar()}
              style={[styles.trigger, { borderColor: c.border, backgroundColor: c.bg }, (disabled || monthDayDisabled) && { opacity: 0.48 }]}
            >
              <Text
                style={[styles.triggerText, { color: parsedCommitted !== null ? c.text : c.muted }]}
                selectable
                numberOfLines={1}
              >
                {monthDayRowLabel}
              </Text>
              <Text style={[styles.chev, { color: c.accent }]}>▼</Text>
            </Pressable>
          </View>
        </View>
      )}

      {androidOpen && draft != null ? (
        <DateTimePicker
          value={draft}
          mode="date"
          display="default"
          minimumDate={calendarBounds.min}
          maximumDate={calendarBounds.max}
          onChange={onAndroidChange}
          themeVariant={scheme === "dark" ? "dark" : "light"}
        />
      ) : null}

      {Platform.OS === "ios" ? (
        <Modal visible={iosOpen && draft != null} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setIosOpen(false)}>
          <View style={[styles.iosSheet, { backgroundColor: c.bg }]}>
            <View style={[styles.iosToolbar, { borderBottomColor: c.border }]}>
              <Pressable onPress={() => setIosOpen(false)} hitSlop={12}>
                <Text style={{ color: c.muted, fontWeight: "700", fontSize: 17 }}>Cancel</Text>
              </Pressable>
              <Pressable onPress={saveIos} hitSlop={12}>
                <Text style={{ color: c.accent, fontWeight: "800", fontSize: 17 }}>Save</Text>
              </Pressable>
            </View>
            {draft != null ? (
            <DateTimePicker
              value={draft}
              mode="date"
              display="inline"
              minimumDate={calendarBounds.min}
              maximumDate={calendarBounds.max}
              onChange={(_, d) => {
                if (d && !Number.isNaN(d.getTime())) setDraft(d);
              }}
              themeVariant={scheme === "dark" ? "dark" : "light"}
              accentColor={c.accent}
            />
            ) : null}
            <View style={{ height: insets.bottom }} />
          </View>
        </Modal>
      ) : null}

      {Platform.OS === "web" ? (
        <Modal visible={webOpen} animationType="fade" transparent onRequestClose={() => setWebOpen(false)}>
          <View style={[styles.webRoot, { backgroundColor: "rgba(14,17,23,0.52)" }]}>
            <Pressable style={StyleSheet.absoluteFillObject} accessibilityRole="button" onPress={() => setWebOpen(false)} />
            <View style={[styles.webCard, { borderColor: c.border, backgroundColor: c.card }]}>
              <Text style={[styles.webTitle, { color: c.text }]}>{label}</Text>
              <DropdownModalPicker
                label="Year"
                options={yearOptions}
                value={webYearDropdownValue}
                placeholder="Choose year"
                onChange={onWebYearChange}
              />
              <Text style={[styles.help, { color: c.muted }]}>
                Full date YYYY-MM-DD between {isoMin} and {isoMax}. Adjust month/day below or type the full date.
              </Text>
              <TextInput
                value={webText}
                onChangeText={setWebText}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={c.muted}
                autoCapitalize="none"
                autoCorrect={false}
                style={[styles.webInput, { color: c.text, borderColor: c.border, backgroundColor: c.bg }]}
              />
              <View style={{ flexDirection: "row", gap: 10, justifyContent: "flex-end" }}>
                <Pressable
                  accessibilityRole="button"
                  style={[styles.webBtn, { borderColor: c.border }]}
                  onPress={() => setWebOpen(false)}
                >
                  <Text style={{ color: c.text, fontWeight: "700" }}>Cancel</Text>
                </Pressable>
                <Pressable accessibilityRole="button" style={[styles.webBtnPri, { backgroundColor: c.accent }]} onPress={saveWeb}>
                  <Text style={{ color: c.onAccent, fontWeight: "800" }}>Save</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  lab: { fontSize: 13, fontWeight: "600" },
  help: { fontSize: 13, lineHeight: 18 },
  dobRow: { flexDirection: "row", gap: 10, alignItems: "stretch" },
  dobCol: { flex: 1, minWidth: 0, gap: 6 },
  trigger: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 52,
    gap: 10,
  },
  triggerText: { flex: 1, fontSize: 16 },
  chev: { fontWeight: "800", fontSize: 12 },
  iosSheet: { flex: 1, paddingTop: 8 },
  iosToolbar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  webRoot: { flex: 1, justifyContent: "center", padding: 24 },
  webCard: { borderRadius: 16, borderWidth: 1, padding: 18, gap: 12, maxWidth: 420, alignSelf: "center", width: "100%" },
  webTitle: { fontSize: 18, fontWeight: "800" },
  webInput: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16 },
  webBtn: { paddingVertical: 12, paddingHorizontal: 18, borderRadius: 12, borderWidth: 1 },
  webBtnPri: { paddingVertical: 12, paddingHorizontal: 20, borderRadius: 12 },
});
