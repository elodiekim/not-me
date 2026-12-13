import type { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '../services/supabase';
import { useAuthStore } from '../stores/useAuthStore';
import type { MissionStatus } from '../types/Mission';

export type ActiveMissionRole = 'user' | 'hero';

// A mission is "active" (for either side) while it's still in flight — one of
// these. Used to block a second request while one is already going (RequestScreen
// and ConfirmLocationScreen), and a second accept while a hero is already on one
// (NearbyMissionsScreen and MissionDetailScreen). 'arrived' counts too: that's
// the last moment either a second request or a second accept would make sense.
// 'requested' only ever matches the 'user' role in practice — hero_id is null
// until accept sets both it and the status together — so reusing one list for
// both roles is safe.
const ACTIVE_STATUSES: MissionStatus[] = ['requested', 'accepted', 'on_the_way', 'arrived'];

export interface ActiveMission {
  id: string;
  status: MissionStatus;
}

async function fetchActiveMission(
  userId: string,
  role: ActiveMissionRole,
): Promise<ActiveMission | null> {
  const column = role === 'user' ? 'requester_id' : 'hero_id';
  const { data, error } = await supabase
    .from('missions')
    .select('id, status')
    .eq(column, userId)
    .in('status', ACTIVE_STATUSES)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;

  return { id: data.id, status: data.status };
}

export function useActiveMission(role: ActiveMissionRole = 'user') {
  const userId = useAuthStore((state) => state.session?.user.id);

  return useQuery({
    queryKey: ['activeMission', role, userId],
    queryFn: () => fetchActiveMission(userId as string, role),
    enabled: !!userId,
  });
}

// Both RequestScreen and ConfirmLocationScreen redirect here the same way, whenever
// their own useActiveMission guard finds a mission already in flight — which of the
// two catches it depends on how far the user got before the query resolved. A plain
// router.replace only swaps the current screen, so whichever one fires leaves
// whatever's still under it (Home, or Home -> Request -> Reward) in the back stack —
// back from Mission Status would land on Home in one case and Reward in the other.
// dismissTo('/') first collapses the whole Request flow down to Home regardless of
// how deep it was, then push lands on Mission Status on top of it — so back always
// goes to Home no matter which guard caught it.
export function goToActiveMission(router: ReturnType<typeof useRouter>, missionId: string) {
  router.dismissTo('/');
  router.push({ pathname: '/mission-status', params: { missionId } });
}

// Same idea for the hero side: NearbyMissionsScreen and MissionDetailScreen both
// redirect here whenever a hero already has a mission in flight, collapsing back
// to Home first so back from Active Mission always lands there either way.
export function goToActiveHeroMission(router: ReturnType<typeof useRouter>, missionId: string) {
  router.dismissTo('/');
  router.push({ pathname: '/hero/active', params: { id: missionId } });
}
