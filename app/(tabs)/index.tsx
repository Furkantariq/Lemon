import { useFocusEffect } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useState } from "react";
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useColorScheme,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { AcademicProfileWizard } from "@/components/AcademicProfileWizard";
import { academicPayloadLooksFilled } from "@/lib/academicFormTypes";
import { palette } from "@/lib/appPalette";
import { loadLocalAcademicState } from "@/lib/persist";
import { getOrCreateSessionId } from "@/lib/session";

const FLOW_SNAPSHOT = ["Bio", "Body", "Schools", "Study", "Enroll?", "Review"] as const;

export default function ProfileFormTab() {
  const scheme = useColorScheme() === "dark" ? "dark" : "light";
  const c = palette[scheme];
  const insets = useSafeAreaInsets();
  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardInstance, setWizardInstance] = useState(0);
  const [hydrateOnOpen, setHydrateOnOpen] = useState<"fresh" | "resume">("fresh");
  const [showResume, setShowResume] = useState(false);

  const refreshResumeEligibility = useCallback(async () => {
    try {
      const sid = await getOrCreateSessionId();
      const local = await loadLocalAcademicState();
      const hasDraft =
        local != null &&
        local.sessionId === sid &&
        (local.stepIndex > 0 || academicPayloadLooksFilled(local.payload));
      setShowResume(hasDraft);
    } catch {
      setShowResume(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void refreshResumeEligibility();
    }, [refreshResumeEligibility]),
  );

  useEffect(() => {
    if (wizardOpen) return;
    void refreshResumeEligibility();
  }, [wizardOpen, refreshResumeEligibility]);

  const launchWizard = (mode: "fresh" | "resume") => {
    setHydrateOnOpen(mode);
    setWizardInstance((x) => x + 1);
    setWizardOpen(true);
  };

  const fabBottom = Math.max(insets.bottom, 10) + 12;
  const scrollPadBottom = fabBottom + 68;

  return (
    <View style={[styles.shell, { backgroundColor: c.bg }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.scrollContent, { paddingBottom: scrollPadBottom }]}
      >
        <SafeAreaView edges={["top", "left", "right"]} style={styles.safeTop}>
          <View style={[styles.eyebrowWrap, { backgroundColor: c.accentMuted }]}>
            <Text style={[styles.eyebrow, { color: c.accent }]}>Guided academic profile</Text>
          </View>

          <View style={styles.heroBlock}>
            <View
              style={[
                styles.iconHalo,
                {
                  borderColor: scheme === "dark" ? "rgba(99,181,136,0.35)" : "rgba(47,133,90,0.2)",
                  backgroundColor: scheme === "dark" ? c.accentMuted : "#E8F5ED",
                },
              ]}
            >
              <View style={[styles.iconRing, { borderColor: c.accentMuted }]}>
                <Ionicons name="school-outline" size={44} color={c.accent} />
              </View>
            </View>
            <Text style={[styles.title, { color: c.text }]}>Start a profile</Text>
            <Text style={[styles.lead, { color: c.muted }]}>
              Answers live inside the wizard. When you finish, save a card on{" "}
              <Text style={{ fontWeight: "800", color: c.text }}>Records</Text> from Review.
            </Text>
          </View>

          <View style={[styles.flowCard, { borderColor: c.border, backgroundColor: c.card }]}>
            <Text style={[styles.flowLabel, { color: c.muted }]}>Typical flow</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.flowPillRow}
            >
              {FLOW_SNAPSHOT.map((label, i) => (
                <View key={label} style={styles.pillCluster}>
                  <View style={[styles.pill, { borderColor: c.border, backgroundColor: c.bg }]}>
                    <Text style={[styles.pillText, { color: c.text }]}>{label}</Text>
                  </View>
                  {i < FLOW_SNAPSHOT.length - 1 ? (
                    <Ionicons name="chevron-forward" size={14} color={c.muted} style={styles.pillChev} />
                  ) : null}
                </View>
              ))}
            </ScrollView>
          </View>

          {showResume ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => launchWizard("resume")}
              style={({ pressed }) => [
                styles.resumeBtn,
                {
                  borderColor: c.accent,
                  backgroundColor: pressed ? c.accentMuted : "transparent",
                },
              ]}
            >
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={[styles.resumeTitle, { color: c.text }]}>Resume synced draft</Text>
                <Text style={[styles.resumeHint, { color: c.muted }]}>Continues your last saved step on this device</Text>
              </View>
              <Ionicons name="arrow-forward-circle" size={28} color={c.accent} />
            </Pressable>
          ) : null}
        </SafeAreaView>
      </ScrollView>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Add profile — open form"
        onPress={() => launchWizard("fresh")}
        style={({ pressed }) => [
          styles.fab,
          {
            bottom: fabBottom,
            backgroundColor: c.accent,
            borderColor: scheme === "light" ? "rgba(255,255,255,0.95)" : "rgba(255,255,255,0.14)",
            opacity: pressed ? 0.92 : 1,
            ...Platform.select({
              ios: {
                shadowColor: "#000",
                shadowOpacity: 0.18,
                shadowRadius: 16,
                shadowOffset: { width: 0, height: 8 },
              },
              android: { elevation: 10 },
              default: {},
            }),
          },
        ]}
      >
        <Ionicons name="add" size={34} color={c.onAccent} />
      </Pressable>

      <Modal
        visible={wizardOpen}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={() => setWizardOpen(false)}
      >
        <AcademicProfileWizard
          key={wizardInstance}
          hydrateMode={hydrateOnOpen}
          showDismissHeader
          onDismiss={() => setWizardOpen(false)}
        />
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  shell: { flex: 1 },
  scrollContent: { flexGrow: 1, paddingHorizontal: 20 },
  safeTop: { paddingTop: 8, gap: 20 },
  eyebrowWrap: {
    alignSelf: "center",
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
  },
  eyebrow: { fontSize: 11, fontWeight: "800", letterSpacing: 1.2, textTransform: "uppercase" },
  heroBlock: { alignItems: "center", gap: 12, paddingHorizontal: 4 },
  iconHalo: {
    width: 112,
    height: 112,
    borderRadius: 56,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    ...Platform.select({
      ios: {
        shadowColor: "#2F855A",
        shadowOpacity: 0.12,
        shadowRadius: 20,
        shadowOffset: { width: 0, height: 10 },
      },
      android: { elevation: 4 },
      default: {},
    }),
  },
  iconRing: {
    width: 78,
    height: 78,
    borderRadius: 39,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "transparent",
  },
  title: { fontSize: 28, fontWeight: "800", letterSpacing: -0.4, textAlign: "center" },
  lead: { fontSize: 16, lineHeight: 24, textAlign: "center", maxWidth: 340 },
  flowCard: {
    borderRadius: 18,
    borderWidth: 1,
    paddingVertical: 14,
    paddingLeft: 16,
    paddingRight: 4,
    gap: 10,
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOpacity: 0.04,
        shadowRadius: 14,
        shadowOffset: { width: 0, height: 4 },
      },
      android: { elevation: 2 },
      default: {},
    }),
  },
  flowLabel: { fontSize: 12, fontWeight: "700", letterSpacing: 0.35, textTransform: "uppercase" },
  flowPillRow: { flexDirection: "row", alignItems: "center", paddingRight: 12 },
  pillCluster: { flexDirection: "row", alignItems: "center" },
  pill: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginRight: 2,
  },
  pillText: { fontSize: 13, fontWeight: "700" },
  pillChev: { marginHorizontal: 2 },
  resumeBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 16,
    borderWidth: 2,
    paddingVertical: 16,
    paddingHorizontal: 16,
  },
  resumeTitle: { fontSize: 17, fontWeight: "800" },
  resumeHint: { fontSize: 13, lineHeight: 18 },
  fab: {
    position: "absolute",
    right: 20,
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
  },
});
