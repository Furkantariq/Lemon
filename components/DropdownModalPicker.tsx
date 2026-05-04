import { useMemo, useState } from "react";
import {
  Dimensions,
  FlatList,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  useColorScheme,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { palette } from "@/lib/appPalette";

type Opt<T extends string> = { value: T; label: string };

type Props<T extends string> = {
  label: string;
  helper?: string;
  options: Opt<T>[];
  value: T | null;
  placeholder: string;
  onChange: (v: T) => void;
  disabled?: boolean;
  /** When false, omit label/help above trigger (caller supplies captions). Accessibility uses `label`. */
  showCaption?: boolean;
};

/** Match `Picker` behavior: only treat as chosen if `value` exists in `options`. */
function resolveListedValue<T extends string>(value: T | null, options: Opt<T>[]): string | null {
  if (value == null) return null;
  const vs = typeof value === "string" ? value.trim() : String(value);
  if (!vs) return null;
  const ok = (options ?? []).some((o) => String(o.value) === vs);
  return ok ? vs : null;
}

const windowH = Dimensions.get("window").height;

export function DropdownModalPicker<T extends string>(props: Props<T>) {
  const scheme = useColorScheme() === "dark" ? "dark" : "light";
  const c = palette[scheme];
  const insets = useSafeAreaInsets();
  const { label, helper, options, value, placeholder, onChange, disabled, showCaption = true } = props;
  const [open, setOpen] = useState(false);

  const display = useMemo(() => {
    if (value == null || (typeof value === "string" && !value.trim())) return "";
    const vs = String(value).trim();
    return options.find((o) => String(o.value) === vs)?.label ?? "";
  }, [options, value]);

  const matchedValue = useMemo(() => resolveListedValue(value, options), [options, value]);

  const listMaxHeight = Math.min(windowH * 0.5, 400);

  const pick = (v: T) => {
    onChange(v);
    setOpen(false);
  };

  const renderOpt = ({ item }: { item: Opt<T> }) => {
    const selected = matchedValue !== null && String(item.value) === matchedValue;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected }}
        onPress={() => pick(item.value)}
        style={({ pressed }) => [
          styles.optionRow,
          {
            borderColor: selected ? c.accent : c.border,
            backgroundColor: selected ? c.accentMuted : c.bg,
            opacity: pressed ? 0.92 : 1,
          },
        ]}
      >
        <Text
          style={[styles.optionTitle, { color: selected ? c.accent : c.text }]}
          numberOfLines={2}
        >
          {item.label}
        </Text>
        {selected ? (
          <Text style={[styles.optionCheck, { color: c.accent }]} accessibilityLabel="Selected">
            ✓
          </Text>
        ) : (
          <View style={{ width: 22 }} />
        )}
      </Pressable>
    );
  };

  return (
    <View style={{ gap: showCaption ? 6 : 0 }}>
      {showCaption ? (
        <>
          <Text style={[styles.fieldLabel, { color: c.muted }]}>{label}</Text>
          {helper ? <Text style={[styles.helper, { color: c.muted }]}>{helper}</Text> : null}
        </>
      ) : null}

      <Pressable
        accessibilityRole="button"
        disabled={disabled}
        accessibilityHint="Opens a list to choose"
        accessibilityLabel={!showCaption ? label : undefined}
        onPress={() => setOpen(true)}
        style={[
          styles.trigger,
          { borderColor: c.border, backgroundColor: c.bg },
          disabled ? styles.triggerDisabled : null,
        ]}
      >
        <Text style={[styles.triggerText, { color: display ? c.text : c.muted }]}>
          {display || placeholder}
        </Text>
        <Text style={[styles.chev, { color: c.accent }]}>{open ? "▲" : "▼"}</Text>
      </Pressable>

      <Modal
        visible={open}
        animationType="slide"
        transparent
        presentationStyle="overFullScreen"
        onRequestClose={() => setOpen(false)}
      >
        <View style={[styles.sheetRoot, { paddingBottom: insets.bottom }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close list"
            style={[StyleSheet.absoluteFillObject, styles.dim]}
            onPress={() => setOpen(false)}
          />
          <View
            style={[
              styles.sheetCard,
              {
                backgroundColor: c.card,
                borderColor: c.border,
                ...Platform.select({
                  ios: {
                    shadowColor: "#000",
                    shadowOpacity: 0.22,
                    shadowRadius: 24,
                    shadowOffset: { width: 0, height: -6 },
                  },
                  android: { elevation: 28 },
                  default: {},
                }),
              },
            ]}
          >
            <View style={[styles.dragHandleZone]}>
              <View style={[styles.dragHandle, { backgroundColor: c.border }]} />
            </View>
            <View style={[styles.sheetTopSection, { borderBottomColor: c.border }]}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Dismiss"
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                onPress={() => setOpen(false)}
                style={styles.sheetDismissFab}
              >
                <Text style={[styles.sheetDismissGlyph, { color: c.accent }]}>✕</Text>
              </Pressable>
              <Text style={[styles.sheetTitle, { color: c.text }]} numberOfLines={2}>
                {label}
              </Text>
              <Text style={[styles.sheetHint, { color: c.muted }]} numberOfLines={2}>
                Choose an option · tap backdrop to dismiss
              </Text>
            </View>

            <FlatList
              data={options}
              keyExtractor={(item) => String(item.value)}
              keyboardShouldPersistTaps="handled"
              style={{ maxHeight: listMaxHeight }}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.listContent}
              ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
              renderItem={renderOpt}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  fieldLabel: { fontSize: 13, fontWeight: "600" },
  helper: { fontSize: 13, lineHeight: 18, marginBottom: 2 },
  trigger: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    minHeight: 52,
  },
  triggerDisabled: { opacity: 0.48 },
  triggerText: { flex: 1, fontSize: 16 },
  chev: { fontWeight: "800", fontSize: 12 },
  sheetRoot: {
    flex: 1,
    justifyContent: "flex-end",
  },
  dim: { backgroundColor: "rgba(14,17,23,0.52)" },
  sheetCard: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: 0,
    paddingBottom: 12,
    overflow: "hidden",
  },
  dragHandleZone: {
    alignItems: "center",
    paddingTop: 8,
    paddingBottom: 4,
  },
  dragHandle: {
    width: 40,
    height: 5,
    borderRadius: 999,
    opacity: 0.85,
  },
  sheetTopSection: {
    position: "relative",
    paddingHorizontal: 48,
    paddingBottom: 14,
    paddingTop: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    gap: 6,
  },
  sheetDismissFab: {
    position: "absolute",
    top: -2,
    right: 8,
    zIndex: 2,
    padding: 10,
    borderRadius: 999,
  },
  sheetDismissGlyph: { fontSize: 18, fontWeight: "800" },
  sheetTitle: {
    fontSize: 18,
    fontWeight: "800",
    letterSpacing: -0.25,
    textAlign: "center",
    alignSelf: "stretch",
    marginTop: 2,
  },
  sheetHint: {
    fontSize: 13,
    lineHeight: 18,
    textAlign: "center",
    alignSelf: "stretch",
  },
  listContent: { paddingHorizontal: 14, paddingTop: 12, paddingBottom: 20 },
  optionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 14,
    borderWidth: 1,
  },
  optionTitle: { flex: 1, fontSize: 16, fontWeight: "600", lineHeight: 22 },
  optionCheck: { fontSize: 18, fontWeight: "800" },
});
