import { useFocusEffect } from "@react-navigation/native";
import { useCallback, useState } from "react";
import {
    Alert,
    FlatList,
    Modal,
    Platform,
    Pressable,
    ScrollView,
    Share,
    StyleSheet,
    Text,
    View,
    useColorScheme,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { GeneratedProfileDocument } from "@/components/GeneratedProfileDocument";
import { PersonRecordCard } from "@/components/PersonRecordCard";
import { palette } from "@/lib/appPalette";
import { deletePersonRecord, loadPersonRecords, type PersonRecord } from "@/lib/personRecords";
import { buildProfileShareText, getProfileDisplayRows } from "@/lib/profileDisplayFields";

function DetailRow({
  label,
  value,
  muted,
  border,
  text,
}: {
  label: string;
  value: string;
  muted: string;
  border: string;
  text: string;
}) {
  return (
    <View style={[styles.dr, { borderColor: border }]}>
      <Text style={[styles.drLab, { color: muted }]}>{label}</Text>
      <Text style={[styles.drVal, { color: text }]} selectable>
        {value.length > 0 ? value : "—"}
      </Text>
    </View>
  );
}

export default function RecordsTab() {
  const scheme = useColorScheme() === "dark" ? "dark" : "light";
  const c = palette[scheme];

  const [records, setRecords] = useState<PersonRecord[]>([]);
  const [detail, setDetail] = useState<PersonRecord | null>(null);
  const [artifact, setArtifact] = useState<PersonRecord | null>(null);

  const refresh = useCallback(() => {
    void loadPersonRecords().then(setRecords);
  }, []);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  const onDelete = useCallback(() => {
    if (!detail) return;
    const name = detail.payload.fullName.trim() || "this record";
    Alert.alert("Remove record?", `Delete ${name} from your assignment cards?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: () => {
          void deletePersonRecord(detail.id).then(() => {
            setDetail(null);
            setArtifact((a) => (a?.id === detail.id ? null : a));
            refresh();
          });
        },
      },
    ]);
  }, [detail, refresh]);

  const shareArtifact = useCallback(async () => {
    if (!artifact) return;
    const message = buildProfileShareText(artifact.payload, artifact.savedAt);
    try {
      await Share.share({
        title: "Academic profile summary",
        message,
      });
    } catch {
      /* user dismissed share sheet */
    }
  }, [artifact]);

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: c.bg }]} edges={["left", "right"]}>
      <FlatList
        data={records}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[styles.list, records.length === 0 && styles.listEmpty]}
        ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
        ListHeaderComponent={
          <Text style={[styles.intro, { color: c.muted }]}>
            <Text style={{ fontWeight: "800", color: c.text }}>1.</Text> On{" "}
            <Text style={{ fontWeight: "700", color: c.text }}>Form</Text>, tap{" "}
            <Text style={{ fontWeight: "700", color: c.text }}>+</Text> → complete the wizard, then tap{" "}
            <Text style={{ fontWeight: "700", color: c.text }}>Add person to Records</Text> on Review.{"\n"}
            <Text style={{ fontWeight: "800", color: c.text }}>2.</Text> Open a card here →{" "}
            <Text style={{ fontWeight: "700", color: c.text }}>Generate document</Text> for a recap like the Review screen,
            plus Share for plain text.
          </Text>
        }
        ListEmptyComponent={
          <Text style={[styles.empty, { color: c.muted }]}>
            No cards yet — complete the wizard, save a card, then come back to generate your summary document.
          </Text>
        }
        renderItem={({ item }) => (
          <PersonRecordCard record={item} onPress={() => setDetail(item)} />
        )}
      />

      <Modal visible={detail != null} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setDetail(null)}>
        {detail ? (
          <SafeAreaView style={[styles.sheet, { backgroundColor: c.bg }]} edges={["top", "left", "right"]}>
            <View style={[styles.sheetBar, { borderBottomColor: c.border }]}>
              <Pressable onPress={() => setDetail(null)} hitSlop={12} accessibilityRole="button">
                <Text style={{ color: c.accent, fontWeight: "800", fontSize: 17 }}>Close</Text>
              </Pressable>
              <Text style={[styles.sheetTitle, { color: c.text }]} numberOfLines={1}>
                {detail.payload.fullName.trim() || "Profile"}
              </Text>
              <Pressable onPress={onDelete} hitSlop={12} accessibilityRole="button">
                <Text style={{ color: c.danger, fontWeight: "700", fontSize: 16 }}>Delete</Text>
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={styles.sheetScroll}>
              <Text style={[styles.sheetHint, { color: c.muted }]}>
                Saved {new Date(detail.savedAt).toLocaleString()}
              </Text>
              <View style={{ gap: 8 }}>
                {getProfileDisplayRows(detail.payload).map((row) => (
                  <DetailRow
                    key={row.label}
                    label={row.label}
                    value={row.value}
                    border={c.border}
                    muted={c.muted}
                    text={c.text}
                  />
                ))}
              </View>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setArtifact(detail);
                  setDetail(null);
                }}
                style={({ pressed }) => [
                  styles.genCta,
                  { borderColor: c.accent, backgroundColor: pressed ? c.accentMuted : c.card },
                ]}
              >
                <Text style={[styles.genCtaLabel, { color: c.accent }]}>Generate document</Text>
                <Text style={[styles.genCtaHint, { color: c.muted }]}>
                  Builds a Review-style recap you can screenshot or export as text (
                  <Text style={{ fontWeight: "700", color: c.text }}>next step</Text>).
                </Text>
              </Pressable>
            </ScrollView>
            <View style={{ height: Platform.OS === "ios" ? 8 : 0 }} />
          </SafeAreaView>
        ) : null}
      </Modal>

      <Modal
        visible={artifact != null}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setArtifact(null)}
      >
        {artifact ? (
          <SafeAreaView style={[styles.sheet, { backgroundColor: c.bg }]} edges={["top", "left", "right"]}>
            <View style={[styles.sheetBar, { borderBottomColor: c.border }]}>
              <Pressable onPress={() => setArtifact(null)} hitSlop={12} accessibilityRole="button">
                <Text style={{ color: c.accent, fontWeight: "800", fontSize: 17 }}>Done</Text>
              </Pressable>
              <Text style={[styles.sheetTitle, { color: c.text }]} numberOfLines={1}>
                Generated
              </Text>
              <Pressable onPress={() => void shareArtifact()} hitSlop={12} accessibilityRole="button">
                <Text style={{ color: c.accent, fontWeight: "800", fontSize: 16 }}>Share</Text>
              </Pressable>
            </View>
            <ScrollView
              contentContainerStyle={[styles.sheetScroll, { paddingTop: 8 }]}
              showsVerticalScrollIndicator={false}
            >
              <GeneratedProfileDocument record={artifact} scheme={scheme} />
            </ScrollView>
          </SafeAreaView>
        ) : null}
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  list: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 120 },
  listEmpty: { flexGrow: 1, justifyContent: "center", paddingHorizontal: 20 },
  intro: { fontSize: 14, lineHeight: 22, marginBottom: 14 },
  empty: { fontSize: 15, lineHeight: 23, textAlign: "center" },
  sheet: { flex: 1 },
  sheetBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  sheetTitle: { flex: 1, fontSize: 17, fontWeight: "800", textAlign: "center" },
  sheetScroll: { padding: 20, paddingBottom: 40, gap: 8 },
  sheetHint: { fontSize: 13, marginBottom: 12 },
  dr: { borderRadius: 12, borderWidth: 1, padding: 12, gap: 4 },
  drLab: { fontSize: 12, fontWeight: "700" },
  drVal: { fontSize: 15, lineHeight: 21 },
  genCta: {
    marginTop: 20,
    borderRadius: 16,
    borderWidth: 2,
    padding: 14,
    gap: 6,
    alignItems: "center",
  },
  genCtaLabel: { fontSize: 17, fontWeight: "800" },
  genCtaHint: { fontSize: 13, textAlign: "center", lineHeight: 18 },
});
