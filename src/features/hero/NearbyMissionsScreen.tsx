import { Feather } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import * as Location from 'expo-location';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, LoadingIndicator, MissionCard, MissionCardSkeleton } from '../../components/ui';
import { goToActiveHeroMission, useActiveMission } from '../../hooks/useActiveMission';
import { useNearbyMissions } from '../../hooks/useNearbyMissions';
import { useProfile } from '../../hooks/useProfile';
import type { MissionWithRequester } from '../../hooks/useMission';
import { getCategoryInfo } from '../../constants/categoryInfo';
import { COLORS } from '../../constants/colors';
import { NEARBY_RADIUS_KM } from '../../constants/mission';
import { formatDistance, haversineDistanceKm } from '../../utils/distance';

interface RankedMission {
  mission: MissionWithRequester;
  distanceKm: number | null;
}

// heroCoords null (permission denied/loading) → keep server order (created_at desc),
// distance sort isn't possible. Missions without their own coords sort last but stay
// visible — only distance-known missions are radius-filtered.
function rankByDistance(
  missions: MissionWithRequester[],
  heroCoords: { latitude: number; longitude: number } | null,
): RankedMission[] {
  if (!heroCoords) {
    return missions.map((mission) => ({ mission, distanceKm: null }));
  }

  return missions
    .map((mission) => ({
      mission,
      distanceKm:
        mission.latitude != null && mission.longitude != null
          ? haversineDistanceKm(heroCoords, {
              latitude: mission.latitude,
              longitude: mission.longitude,
            })
          : null,
    }))
    .filter(({ distanceKm }) => distanceKm === null || distanceKm <= NEARBY_RADIUS_KM)
    .sort((a, b) => {
      if (a.distanceKm === null) return b.distanceKm === null ? 0 : 1;
      if (b.distanceKm === null) return -1;
      return a.distanceKm - b.distanceKm;
    });
}

// Best-effort: denied permission or location failure just means no distance
// label is shown — the mission list itself must still work.
function useCurrentCoords() {
  const [coords, setCoords] = useState<{ latitude: number; longitude: number } | null>(null);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') return;

        const position = await Location.getCurrentPositionAsync();
        if (!cancelled) {
          setCoords({ latitude: position.coords.latitude, longitude: position.coords.longitude });
        }
      } catch {
        // no-op: distance label just stays hidden
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  return coords;
}

export function NearbyMissionsScreen() {
  const router = useRouter();
  const { data: profile, isLoading: isProfileLoading } = useProfile();
  // One mission at a time: a hero already on a mission gets sent straight to it
  // instead of browsing (and potentially accepting) another one.
  const { data: activeHeroMission, isLoading: isCheckingActiveHero } = useActiveMission('hero');
  // Gated on hero_approved: the RLS restrictive policy (0022) would filter the
  // result to empty anyway, but skipping the query entirely avoids a wasted
  // request for someone who can't see anything, and lets us show why instead
  // of a bare empty state.
  const { data: missions, isLoading, isError, refetch } = useNearbyMissions(profile?.heroApproved);
  const heroCoords = useCurrentCoords();
  // Tied to the pull gesture only — see ProfileScreen for why isRefetching isn't used here.
  const [isManualRefreshing, setIsManualRefreshing] = useState(false);

  // useFocusEffect, not useEffect: this screen stays mounted underneath
  // Mission Detail -> Active Mission after accepting — a plain effect would
  // fire the moment that accept's invalidation resolved, yanking Mission
  // Detail out from under the hero before they even see the Accepted state.
  useFocusEffect(
    useCallback(() => {
      if (activeHeroMission) {
        goToActiveHeroMission(router, activeHeroMission.id);
      }
    }, [activeHeroMission, router]),
  );

  const rankedMissions = useMemo(
    () => rankByDistance(missions ?? [], heroCoords),
    [missions, heroCoords],
  );

  const handleRefresh = async () => {
    setIsManualRefreshing(true);
    try {
      await refetch();
    } finally {
      setIsManualRefreshing(false);
    }
  };

  // Only manual entry point for fresh data — this screen has no polling/Realtime, so
  // a new nearby request otherwise stays invisible until the hero re-opens the screen.
  const refreshControl = (
    <RefreshControl
      refreshing={isManualRefreshing}
      onRefresh={handleRefresh}
      tintColor={COLORS.primary}
      colors={[COLORS.primary]}
    />
  );

  if (isCheckingActiveHero || activeHeroMission) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-background" edges={['top']}>
        <LoadingIndicator />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      <View className="px-6 py-4">
        <View className="flex-row items-center">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back"
            hitSlop={8}
            onPress={() => router.back()}
          >
            <Feather name="arrow-left" size={24} color="#111111" />
          </Pressable>
          <Text className="ml-4 text-lg font-sans-semibold text-text-primary">Nearby Missions</Text>
        </View>
        <Text className="ml-10 font-sans text-sm text-text-secondary">근처 요청 목록</Text>
      </View>

      {isProfileLoading ? (
        <View className="flex-1 items-center justify-center">
          <LoadingIndicator />
        </View>
      ) : !profile?.heroApproved ? (
        <View className="flex-1 items-center justify-center px-6">
          <View className="items-center gap-3 rounded-card bg-surface p-8">
            <Feather name="clock" size={28} color={COLORS.textDisabled} />
            <Text className="text-sm font-sans-semibold text-text-primary">
              Pending hero approval
            </Text>
            <Text className="font-sans text-center text-xs text-text-secondary">
              승인 대기 중이에요.{'\n'}An admin needs to approve your account before you can see
              nearby requests.
            </Text>
          </View>
        </View>
      ) : isLoading ? (
        <ScrollView contentContainerStyle={{ padding: 24, gap: 16 }}>
          {Array.from({ length: 4 }).map((_, i) => (
            <MissionCardSkeleton key={i} />
          ))}
        </ScrollView>
      ) : isError ? (
        <View className="flex-1 items-center justify-center gap-4 px-6">
          <Text className="text-center text-sm text-text-secondary">
            Something went wrong.{'\n'}Please try again.
          </Text>
          <Button label="Try Again" variant="secondary" onPress={() => refetch()} />
        </View>
      ) : rankedMissions.length === 0 ? (
        // Empty is exactly when a hero wants to pull-to-refresh, so the empty state
        // lives in a scrollable container too (flexGrow keeps the box centered).
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingHorizontal: 24 }}
          refreshControl={refreshControl}
        >
          <View className="items-center gap-3 rounded-card bg-surface p-8">
            <Feather name="search" size={28} color={COLORS.textDisabled} />
            <Text className="text-sm font-sans-semibold text-text-primary">No missions nearby</Text>
            <Text className="font-sans text-center text-xs text-text-secondary">
              근처에 요청이 없어요.{'\n'}곧 찾아올게요.
            </Text>
          </View>
        </ScrollView>
      ) : (
        <ScrollView
          contentContainerStyle={{ padding: 24, gap: 16 }}
          refreshControl={refreshControl}
        >
          {rankedMissions.map(({ mission, distanceKm }) => {
            const category = getCategoryInfo(mission.category);
            const distanceLabel = distanceKm !== null ? formatDistance(distanceKm) : null;
            const subtitle = distanceLabel
              ? `${category.koTitle} · ${distanceLabel}`
              : category.koTitle;
            return (
              <Pressable
                key={mission.id}
                accessibilityRole="button"
                accessibilityLabel={`View ${category.title} mission`}
                onPress={() => router.push(`/hero/${mission.id}`)}
              >
                <MissionCard
                  avatar={category.icon}
                  title={category.title}
                  subtitle={subtitle}
                  statusLabel={`$${mission.rewardAmount}`}
                  statusVariant="success"
                />
              </Pressable>
            );
          })}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
