import { Platform, StyleSheet, Text, View, useColorScheme } from "react-native";

import { palette } from "@/lib/appPalette";

type Props = {
  activeIndexZeroBased: number;
  titles: readonly string[];
  stepLabelShort: string;
};

export function ProfileStepChart({ activeIndexZeroBased, titles, stepLabelShort }: Props) {
  const scheme = useColorScheme() === "dark" ? "dark" : "light";
  const c = palette[scheme];
  const total = Math.max(titles.length, 1);
  const active = clamp(activeIndexZeroBased + 1, 1, total);
  const pct = active / total;

  return (
    <View style={[styles.card, { borderColor: c.border, backgroundColor: c.card }]}>
      <View style={styles.topRow}>
        <View style={{ gap: 2 }}>
          <Text style={[styles.caption, { color: c.muted }]}>Flow progress</Text>
          <Text style={[styles.bold, { color: c.text }]}>{stepLabelShort}</Text>
        </View>
        <Text style={[styles.fraction, { color: c.accent }]}>
          Step {active} / {total}
        </Text>
      </View>
      <View style={[styles.track, { backgroundColor: c.border }]}>
        <View style={[styles.fill, { width: `${pct * 100}%`, backgroundColor: c.accent }]} />
      </View>
      <View style={styles.dotRow}>
        {titles.map((t, idx) => {
          const hit = idx <= activeIndexZeroBased;
          return (
            <View key={`${idx}-${t}`} style={{ flex: 1, alignItems: "center", gap: 6 }}>
              <View
                style={[
                  styles.dot,
                  {
                    borderColor: hit ? c.accent : c.border,
                    backgroundColor: hit ? c.accentMuted : "transparent",
                    transform: [{ scale: hit ? 1.06 : 0.94 }],
                  },
                ]}
              />
              <Text numberOfLines={1} style={[styles.mini, { color: hit ? c.text : c.muted }]}>
                {t}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

function clamp(v: number, lo: number, hi: number) {
  return Math.min(Math.max(v, lo), hi);
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOpacity: 0.07,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 5 },
      },
      android: { elevation: 3 },
      default: {},
    }),
  },
  topRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  caption: { fontSize: 12, fontWeight: "600", letterSpacing: 0.3, textTransform: "uppercase" },
  bold: { fontSize: 16, fontWeight: "800" },
  fraction: { fontSize: 13, fontWeight: "900" },
  track: { height: 10, borderRadius: 999, overflow: "hidden" },
  fill: { height: "100%", borderRadius: 999 },
  dotRow: { flexDirection: "row", gap: 4 },
  dot: {
    width: 12,
    height: 12,
    borderRadius: 999,
    borderWidth: 2,
  },
  mini: { fontSize: 10, fontWeight: "600", width: "100%", textAlign: "center" },
});
