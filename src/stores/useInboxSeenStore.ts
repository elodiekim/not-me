import { create } from 'zustand';
import { getLastSeenInboxAt, setLastSeenInboxAt } from '../features/inbox/inboxSeenStorage';

interface InboxSeenState {
  lastSeenAt: string | null;
  loading: boolean;
  // Called when the Inbox screen is opened — marks everything up to now as seen.
  markSeen: () => Promise<void>;
}

export const useInboxSeenStore = create<InboxSeenState>((set) => ({
  lastSeenAt: null,
  loading: true,
  markSeen: async () => {
    const now = new Date().toISOString();
    await setLastSeenInboxAt(now);
    set({ lastSeenAt: now });
  },
}));

getLastSeenInboxAt().then((value) => {
  useInboxSeenStore.setState({ lastSeenAt: value, loading: false });
});
