import { StyleSheet, Text, View } from "react-native";

import { palette } from "@/lib/appPalette";
import { getProfileDisplayRows } from "@/lib/profileDisplayFields";
import type { PersonRecord } from "@/lib/personRecords";

type Scheme = keyof typeof palette;

type Props = {
  record: PersonRecord;
  scheme: Scheme;
};

/** Read-only hand-in layout: save a person card first, then generate this from Records. */
export function GeneratedProfileDocument({ record, scheme }: Props) {
  const c = palette[scheme];
  const rows = getProfileDisplayRows(record.payload);

  return (
    <View style={[styles.sheet, { backgroundColor: c.bg, borderColor: c.border }]}>
      <View style={[styles.titleBlock, { borderBottomColor: c.border }]}>
        <Text style={[styles.kicker, { color: c.muted }]}>Generated document</Text>
        <Text style={[styles.docTitle, { color: c.text }]}>Academic profile summary</Text>
        <Text style={[styles.personLine, { color: c.text }]}>
          {record.payload.fullName.trim() || "Unnamed"}
        </Text>
        <Text style={[styles.stamp, { color: c.muted }]}>
          Saved to card · {new Date(record.savedAt).toLocaleString()}
        </Text>
      </View>
      <View style={{ gap: 10 }}>
        {rows.map((row) => (
          <View
            key={row.label}
            style={[styles.reviewCard, { borderColor: c.border, backgroundColor: c.card }]}
          >
            <View style={{ flex: 1, gap: 6, paddingVertical: 2 }}>
              <Text style={[styles.reviewLab, { color: c.muted }]}>{row.label}</Text>
              <Text style={[styles.reviewVal, { color: c.text }]} selectable>
                {row.value.trim().length > 0 ? row.value.trim() : "—"}
              </Text>
            </View>
          </View>
        ))}
      </View>
      <Text style={[styles.footer, { color: c.muted }]}>
        Mirrors your Review rows · Share exports plain text for submissions.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    marginHorizontal: 12,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 16,
    gap: 16,
    marginBottom: 12,
  },
  titleBlock: { gap: 8, paddingBottom: 14, borderBottomWidth: StyleSheet.hairlineWidth },
  kicker: { fontSize: 11, fontWeight: "700", letterSpacing: 1.4, textTransform: "uppercase" },
  docTitle: { fontSize: 24, fontWeight: "900", letterSpacing: -0.4 },
  personLine: { fontSize: 17, fontWeight: "600" },
  stamp: { fontSize: 13, lineHeight: 18 },
  reviewCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 13,
    gap: 10,
    minHeight: 64,
    justifyContent: "center",
  },
  reviewLab: { fontSize: 13, fontWeight: "600" },
  reviewVal: { fontSize: 16, fontWeight: "600", lineHeight: 23 },
  footer: { fontSize: 12, lineHeight: 17, textAlign: "center", paddingTop: 4 },
});
