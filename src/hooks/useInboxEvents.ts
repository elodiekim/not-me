import { useMemo } from 'react';
import { deriveActivityEvents, type ActivityEvent } from '../features/inbox/deriveActivityEvents';
import { useMissionHistory } from './useMissionHistory';
import { useProfile } from './useProfile';

// Shared by InboxScreen (renders the list) and useInboxUnread (just needs the
// newest timestamp) so the Settings > Notifications filtering logic lives in
// exactly one place.
export function useInboxEvents() {
  const { data: missions, isLoading, isError, refetch } = useMissionHistory();
  const { data: profile } = useProfile();

  const events = useMemo(() => {
    const all = deriveActivityEvents(missions ?? []);
    return all.filter((event) =>
      event.kind === 'review'
        ? (profile?.notifyReviews ?? true)
        : (profile?.notifyMissionUpdates ?? true),
    );
  }, [missions, profile]);

  return { events, isLoading, isError, refetch };
}

export type { ActivityEvent };
