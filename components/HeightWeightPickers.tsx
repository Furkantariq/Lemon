import { Pressable, StyleSheet, Text, View, useColorScheme } from "react-native";
import { Picker } from "@react-native-picker/picker";

import type { MeasurementPref } from "@/lib/measures";
import {
  cmToImperial,
  imperialToCm,
  isHeightCmInRange,
  isWeightKgInRange,
  kgToLbs,
  lbsToKg,
} from "@/lib/measures";
import { palette } from "@/lib/appPalette";

const CM_MIN = 120;
const CM_MAX = 218;
const KG_MIN_INT = 35;
const KG_MAX_INT = 180;

function cmSteps(): number[] {
  const a: number[] = [];
  for (let cm = CM_MIN; cm <= CM_MAX; cm += 1) a.push(cm);
  return a;
}

function kgSteps(): number[] {
  const a: number[] = [];
  for (let kg = KG_MIN_INT; kg <= KG_MAX_INT; kg += 1) a.push(kg);
  return a;
}

/** Whole pounds coarse enough for a demo picker — maps cleanly from kg picker. */
function lbsSteps(): number[] {
  const a: number[] = [];
  for (let lbs = 88; lbs <= 360; lbs += 1) a.push(lbs);
  return a;
}

export type HeightWeightPickersProps = {
  pref: MeasurementPref;
  heightCm: number | null;
  weightKg: number | null;
  onPref: (pref: MeasurementPref) => void;
  onHeightCm: (cm: number) => void;
  onWeightKg: (kg: number) => void;
  /** When embedded in another screen that already shows a section title */
  compact?: boolean;
};

export function HeightWeightPickers({
  pref,
  heightCm,
  weightKg,
  onPref,
  onHeightCm,
  onWeightKg,
  compact,
}: HeightWeightPickersProps) {
  const scheme = useColorScheme() === "dark" ? "dark" : "light";
  const c = palette[scheme];

  const hc =
    typeof heightCm === "number" && isHeightCmInRange(heightCm)
      ? Math.round(heightCm)
      : Math.round((CM_MIN + CM_MAX) / 2);
  const kgSel =
    typeof weightKg === "number" && isWeightKgInRange(weightKg)
      ? Math.round(weightKg)
      : Math.round((KG_MIN_INT + KG_MAX_INT) / 2);

  const imp = cmToImperial(hc);
  const feetNum = Math.min(7, Math.max(4, imp.feet));
  const inchNum = Math.min(11, Math.max(0, imp.inches));

  const altHeight =
    pref === "metric"
      ? `≈ ${feetNum} ft ${inchNum} in`
      : `≈ ${Math.round(imperialToCm(feetNum, inchNum))} cm`;
  const lbsVal = kgToLbs(kgSel);
  const altWeight =
    pref === "metric" ? `≈ ${lbsVal} lb` : `≈ ${Math.round(lbsToKg(lbsVal) * 10) / 10} kg`;

  return (
    <View style={{ gap: 14 }}>
      {compact ? null : (
        <>
          <Text style={[styles.h1, { color: c.text }]}>Measurements</Text>
          <Text style={[styles.intro, { color: c.muted }]}>
            Pickers keep values consistent — the other unit updates live as a converter line.
          </Text>
        </>
      )}

      <Text style={[styles.label, { color: c.text }]}>Preferred display</Text>
      <View style={[styles.segment, { borderColor: c.border, backgroundColor: c.card }]}>
        <Pressable
          accessibilityRole="button"
          onPress={() => onPref("metric")}
          style={[
            styles.segBtn,
            pref === "metric" && { backgroundColor: c.accentMuted, borderRadius: 10 },
          ]}
        >
          <Text style={[styles.segTxt, { color: pref === "metric" ? c.accent : c.muted, fontWeight: "800" }]}>
            Metric
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => onPref("imperial")}
          style={[
            styles.segBtn,
            pref === "imperial" && { backgroundColor: c.accentMuted, borderRadius: 10 },
          ]}
        >
          <Text style={[styles.segTxt, { color: pref === "imperial" ? c.accent : c.muted, fontWeight: "800" }]}>
            Imperial
          </Text>
        </Pressable>
      </View>

      <Text style={[styles.h2, { color: c.text }]}>Height</Text>
      {pref === "metric" ? (
        <View style={[styles.pickerWrap, { borderColor: c.border, backgroundColor: c.bg }]}>
          <Picker
            selectedValue={String(hc)}
            onValueChange={(v) => onHeightCm(Number.parseInt(String(v), 10))}
            dropdownIconColor={c.accent}
            style={{ color: c.text }}
          >
            {cmSteps().map((cm) => (
              <Picker.Item key={`cm-${cm}`} label={`${cm} cm`} value={String(cm)} />
            ))}
          </Picker>
        </View>
      ) : (
        <View style={styles.impRow}>
          <View style={[styles.pickerFlex, { borderColor: c.border, backgroundColor: c.bg }]}>
            <Picker
              selectedValue={String(feetNum)}
              onValueChange={(v) => {
                const ft = Number.parseInt(String(v), 10);
                const rebuilt = imperialToCm(ft, inchNum);
                onHeightCm(rebuilt);
              }}
              dropdownIconColor={c.accent}
              style={{ color: c.text }}
            >
              {[4, 5, 6, 7].map((ft) => (
                <Picker.Item key={`ft-${ft}`} label={`${ft} ft`} value={String(ft)} />
              ))}
            </Picker>
          </View>
          <View style={[styles.pickerFlex, { borderColor: c.border, backgroundColor: c.bg }]}>
            <Picker
              selectedValue={String(inchNum)}
              onValueChange={(v) => {
                const inch = Number.parseInt(String(v), 10);
                onHeightCm(imperialToCm(feetNum, inch));
              }}
              dropdownIconColor={c.accent}
              style={{ color: c.text }}
            >
              {Array.from({ length: 12 }, (_, inch) => (
                <Picker.Item key={`in-${inch}`} label={`${inch} in`} value={String(inch)} />
              ))}
            </Picker>
          </View>
        </View>
      )}
      <Text style={[styles.convert, { color: c.muted }]}>{altHeight}</Text>

      <Text style={[styles.h2, { color: c.text }]}>Weight</Text>
      {pref === "metric" ? (
        <View style={[styles.pickerWrap, { borderColor: c.border, backgroundColor: c.bg }]}>
          <Picker
            selectedValue={String(kgSel)}
            onValueChange={(v) => onWeightKg(Number.parseInt(String(v), 10))}
            dropdownIconColor={c.accent}
            style={{ color: c.text }}
          >
            {kgSteps().map((kg) => (
              <Picker.Item key={`kg-${kg}`} label={`${kg} kg`} value={String(kg)} />
            ))}
          </Picker>
        </View>
      ) : (
        <View style={[styles.pickerWrap, { borderColor: c.border, backgroundColor: c.bg }]}>
          <Picker
            selectedValue={String(lbsVal)}
            onValueChange={(v) => {
              const lbs = Number.parseInt(String(v), 10);
              onWeightKg(lbsToKg(lbs));
            }}
            dropdownIconColor={c.accent}
            style={{ color: c.text }}
          >
            {lbsSteps().map((lbs) => (
              <Picker.Item key={`lb-${lbs}`} label={`${lbs} lb`} value={String(lbs)} />
            ))}
          </Picker>
        </View>
      )}
      <Text style={[styles.convert, { color: c.muted }]}>{altWeight}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  h1: { fontSize: 20, fontWeight: "900" },
  intro: { fontSize: 14, lineHeight: 20 },
  label: { fontSize: 15, fontWeight: "700", marginBottom: -4 },
  h2: { fontSize: 15, fontWeight: "700" },
  segment: { flexDirection: "row", borderRadius: 14, padding: 4, borderWidth: 1 },
  segBtn: { flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 11 },
  segTxt: { fontSize: 15 },
  pickerWrap: { borderWidth: 1, borderRadius: 14, overflow: "hidden" },
  pickerFlex: { flex: 1, borderWidth: 1, borderRadius: 14, overflow: "hidden" },
  impRow: { flexDirection: "row", gap: 10 },
  convert: { fontSize: 14, fontWeight: "600" },
});
