import { Pressable, StyleSheet, Text, View, useColorScheme } from "react-native";

import { labelQualification, labelSex } from "@/lib/academicFormTypes";
import { palette } from "@/lib/appPalette";
import type { PersonRecord } from "@/lib/personRecords";

type Props = {
  record: PersonRecord;
  onPress?: () => void;
};

function initials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
}

export function PersonRecordCard({ record, onPress }: Props) {
  const scheme = useColorScheme() === "dark" ? "dark" : "light";
  const c = palette[scheme];
  const p = record.payload;
  const name = p.fullName.trim() || "Unnamed profile";
  const age = p.ageYears.trim();
  const gender = labelSex(p.sexId);
  const qual = labelQualification(p.qualificationId);
  const univ = p.university.trim();

  const inner = (
    <>
      <View style={[styles.avatar, { backgroundColor: c.accentMuted }]}>
        <Text style={[styles.avatarText, { color: c.accent }]}>{initials(name)}</Text>
      </View>
      <View style={styles.body}>
        <Text style={[styles.name, { color: c.text }]} numberOfLines={1}>
          {name}
        </Text>
        <Text style={[styles.meta, { color: c.muted }]} numberOfLines={2}>
          {[age ? `${age} yrs` : null, gender !== "—" ? gender : null, qual !== "—" ? qual : null].filter(Boolean).join(" · ")}
        </Text>
        {univ.length > 0 ? (
          <Text style={[styles.sub, { color: c.muted }]} numberOfLines={2}>
            {univ}
          </Text>
        ) : null}
        <Text style={[styles.saved, { color: c.muted }]}>
          Saved {new Date(record.savedAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}
        </Text>
      </View>
    </>
  );

  if (onPress) {
    return (
      <Pressable
        accessibilityRole="button"
        style={({ pressed }) => [{ opacity: pressed ? 0.92 : 1 }]}
        onPress={onPress}
      >
        <View style={[styles.card, { borderColor: c.border, backgroundColor: c.card }]}>{inner}</View>
      </Pressable>
    );
  }

  return <View style={[styles.card, { borderColor: c.border, backgroundColor: c.card }]}>{inner}</View>;
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 14,
    alignItems: "flex-start",
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 18, fontWeight: "800", letterSpacing: 0.5 },
  body: { flex: 1, gap: 4, minWidth: 0 },
  name: { fontSize: 18, fontWeight: "800" },
  meta: { fontSize: 14, lineHeight: 20, fontWeight: "600" },
  sub: { fontSize: 13, lineHeight: 18, marginTop: 2 },
  saved: { fontSize: 12, marginTop: 4 },
});
