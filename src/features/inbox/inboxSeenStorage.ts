import AsyncStorage from '@react-native-async-storage/async-storage';

// Same pattern as onboardingStorage: one flag, one key. Not keyed per-user —
// matches the existing hasOnboarded convention (single-user-per-device app).
const LAST_SEEN_INBOX_KEY = 'lastSeenInboxAt';

export async function getLastSeenInboxAt(): Promise<string | null> {
  return AsyncStorage.getItem(LAST_SEEN_INBOX_KEY);
}

export async function setLastSeenInboxAt(iso: string): Promise<void> {
  await AsyncStorage.setItem(LAST_SEEN_INBOX_KEY, iso);
}
