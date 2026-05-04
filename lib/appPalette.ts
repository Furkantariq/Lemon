/** Shared visuals for tabs + wizard (light / dark). */
export const palette = {
  light: {
    bg: "#F7F8FA",
    card: "#FFFFFF",
    border: "#E4E7EC",
    text: "#12151A",
    muted: "#5C6674",
    accent: "#2F855A",
    accentMuted: "#C6EAD6",
    danger: "#C53030",
    onAccent: "#FFFFFF",
  },
  dark: {
    bg: "#0E1117",
    card: "#1A1F29",
    border: "#2A3140",
    text: "#EFF2F7",
    muted: "#9AA4B5",
    accent: "#63B588",
    accentMuted: "#1E3D2F",
    danger: "#FC8181",
    onAccent: "#0E1117",
  },
} as const;

export type PaletteScheme = keyof typeof palette;
