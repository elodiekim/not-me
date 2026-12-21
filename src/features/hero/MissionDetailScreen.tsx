import { Feather } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Badge, Button, LoadingIndicator } from '../../components/ui';
import { useAcceptMission } from '../../hooks/useAcceptMission';
import { goToActiveHeroMission, useActiveMission } from '../../hooks/useActiveMission';
import { useMission } from '../../hooks/useMission';
import { getCategoryInfo } from '../../constants/categoryInfo';
import { LocationCard } from './components/LocationCard';
import { MissionNotFound } from './components/MissionNotFound';

export function MissionDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { data: mission, isLoading, isError, refetch } = useMission(id);
  const acceptMission = useAcceptMission();
  const [acceptError, setAcceptError] = useState<string | null>(null);

  // One mission at a time: this screen is normally only reachable via Nearby
  // Missions' own guard, but a hero could accept a different mission in another
  // tab/session while this one's still open, so Accept gets the same check
  // right before the mutation — same reasoning as ConfirmLocationScreen's guard
  // on the requester side.
  const { data: activeHeroMission } = useActiveMission('hero');
  useFocusEffect(
    useCallback(() => {
      if (activeHeroMission && activeHeroMission.id !== id) {
        goToActiveHeroMission(router, activeHeroMission.id);
      }
    }, [activeHeroMission, id, router]),
  );

  if (isLoading) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-background" edges={['top']}>
        <LoadingIndicator message="Loading mission..." />
      </SafeAreaView>
    );
  }

  if (isError || !mission) {
    return <MissionNotFound onRetry={refetch} />;
  }

  const category = getCategoryInfo(mission.category);

  const handleAccept = async () => {
    setAcceptError(null);
    try {
      await acceptMission.mutateAsync(mission.id);
      router.replace({ pathname: '/hero/active', params: { id: mission.id } });
    } catch (err) {
      // 42501 (insufficient_privilege): enforce_hero_approval_on_claim (0023)
      // when hero_approved is false. 23514 (check_violation): same trigger's
      // backout rate limit (0031) — 3+ hero back-outs in the last hour.
      // Everything else (0 rows matched, RLS restrictive-policy silent
      // rejection, network errors) collapses to the generic "someone else got
      // it first" message, since those cases really are indistinguishable
      // from the client's point of view.
      const code = err && typeof err === 'object' && 'code' in err ? err.code : undefined;
      setAcceptError(
        code === '42501'
          ? "Your hero account isn't approved yet.\n히어로 승인 대기 중이에요."
          : code === '23514'
            ? "You've backed out of a few missions recently — try accepting again a bit later.\n최근에 미션을 여러 번 취소하셨어요. 잠시 후 다시 시도해주세요."
            : 'This mission was already taken by another hero.\n다른 히어로가 이미 수락했어요.',
      );
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      <View className="px-6 py-4">
        <View className="flex-row items-center">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back"
            onPress={() => router.back()}
          >
            <Feather name="arrow-left" size={24} color="#111111" />
          </Pressable>
          <Text className="ml-4 text-lg font-sans-semibold text-text-primary">Mission Detail</Text>
        </View>
        <Text className="ml-10 font-sans text-sm text-text-secondary">미션 상세</Text>
      </View>
      <View className="flex-1 gap-6 px-6">
        <View className="items-center gap-2">
          <Image source={category.icon} style={{ width: 56, height: 56 }} resizeMode="contain" />
          <Text className="text-2xl font-sans-bold text-text-primary">{category.title}</Text>
          <Text className="font-sans text-sm text-text-secondary">{category.koTitle}</Text>
          <Badge label={`Reward $${mission.rewardAmount}`} variant="success" />
        </View>

        <View className="gap-1 rounded-card bg-surface p-4">
          <Text className="font-sans text-xs text-text-secondary">Requester · 요청자</Text>
          <Text className="text-base font-sans-semibold text-text-primary">
            {mission.requesterName}
          </Text>
        </View>

        <LocationCard address={mission.address} />

        {acceptError && <Text className="text-center text-sm text-danger">{acceptError}</Text>}
      </View>
      <View className="px-6 pb-6">
        <Button
          label="Accept Mission"
          variant="primary"
          loading={acceptMission.isPending}
          disabled={acceptMission.isPending}
          onPress={handleAccept}
        />
      </View>
    </SafeAreaView>
  );
}
