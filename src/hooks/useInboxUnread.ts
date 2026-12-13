import { useInboxSeenStore } from '../stores/useInboxSeenStore';
import { useInboxEvents } from './useInboxEvents';

// true once the newest event (after Settings > Notifications filtering) is
// newer than the last time the Inbox screen was opened. events are already
// newest-first (see deriveActivityEvents), so only the first one matters.
export function useInboxUnread(): boolean {
  const { events } = useInboxEvents();
  const lastSeenAt = useInboxSeenStore((state) => state.lastSeenAt);

  const latestEventAt = events[0]?.timestamp;
  if (!latestEventAt) return false;
  if (!lastSeenAt) return true;

  return new Date(latestEventAt).getTime() > new Date(lastSeenAt).getTime();
}
