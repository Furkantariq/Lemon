import AsyncStorage from "@react-native-async-storage/async-storage";

const SESSION_KEY = "lemon_flow_session_v1";

function randomSessionId(): string {
  const t = Date.now().toString(36);
  const r = Math.random().toString(36).slice(2, 10);
  return `${t}-${r}`;
}

export async function getOrCreateSessionId(): Promise<string> {
  const existing = await AsyncStorage.getItem(SESSION_KEY);
  if (existing && existing.length > 8) return existing;
  const next = randomSessionId();
  await AsyncStorage.setItem(SESSION_KEY, next);
  return next;
}

/** New session id — previous Firestore doc for the old id is no longer loaded; use for a blank wizard. */
export async function rotateSessionId(): Promise<string> {
  const next = randomSessionId();
  await AsyncStorage.setItem(SESSION_KEY, next);
  return next;
}
