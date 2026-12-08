import { Feather } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Image, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Badge, Button, LoadingIndicator } from '../../components/ui';
import { getCategoryInfo } from '../../constants/categoryInfo';
import { getMissionStatusLabel } from '../../constants/mission';
import { useMission } from '../../hooks/useMission';
import { useAuthStore } from '../../stores/useAuthStore';
import { MissionNotFound } from '../hero/components/MissionNotFound';

function formatDate(dateString: string) {
  return new Date(dateString).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

// Only a cancelled mission needs this — anything else (completed) is
// self-explanatory from the status badge + reward/date cards above it.
function cancelledReasonCopy(reason: 'requester' | 'timeout' | 'admin' | null): string {
  switch (reason) {
    case 'requester':
      return 'You cancelled this request.\n요청을 취소했어요.';
    case 'admin':
      return 'This request was cancelled by an admin.\n관리자가 이 요청을 취소했어요.';
    case 'timeout':
    default:
      return 'No hero was found in time, so this request was automatically cancelled.\n제시간에 히어로를 찾지 못해 자동으로 취소됐어요.';
  }
}

export function MissionHistoryDetailScreen() {
  const { missionId } = useLocalSearchParams<{ missionId: string }>();
  const router = useRouter();
  const session = useAuthStore((state) => state.session);
  const { data: mission, isLoading, isError, refetch } = useMission(missionId);

  if (isLoading) {
    return <LoadingIndicator message="Loading mission..." />;
  }

  if (isError || !mission) {
    return <MissionNotFound onRetry={refetch} />;
  }

  const category = getCategoryInfo(mission.category);
  const isRequesterView = mission.requesterId === session?.user.id;
  const canRequestAgain = isRequesterView && mission.status !== 'requested';

  const handleRequestAgain = () => {
    router.push({
      pathname: '/reward',
      params: {
        amount: String(mission.rewardAmount),
        address: mission.address,
        ...(mission.latitude != null ? { latitude: String(mission.latitude) } : {}),
        ...(mission.longitude != null ? { longitude: String(mission.longitude) } : {}),
      },
    });
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      <View className="flex-row items-center px-6 py-4">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={() => router.back()}
        >
          <Feather name="arrow-left" size={24} color="#111111" />
        </Pressable>
        <Text className="ml-4 text-lg font-sans-semibold text-text-primary">Mission Detail</Text>
      </View>

      <View className="flex-1 gap-5 px-6 pt-4">
        <View className="items-center gap-2">
          <Image source={category.icon} style={{ width: 56, height: 56 }} resizeMode="contain" />
          <Text className="text-2xl font-sans-bold text-text-primary">{category.title}</Text>
          <Text className="font-sans text-sm text-text-secondary">{category.koTitle}</Text>
          <Badge
            label={getMissionStatusLabel(mission.status)}
            variant={
              mission.status === 'cancelled'
                ? 'neutral'
                : mission.status === 'completed'
                  ? 'success'
                  : 'info'
            }
          />
        </View>

        {!isRequesterView && (
          <View className="gap-1 rounded-card bg-surface p-4">
            <Text className="font-sans text-xs text-text-secondary">Requester · 요청자</Text>
            <Text className="text-base font-sans-semibold text-text-primary">
              {mission.requesterName}
            </Text>
          </View>
        )}

        <View className="gap-1 rounded-card bg-surface p-4">
          <Text className="font-sans text-xs text-text-secondary">Address · 주소</Text>
          <Text className="text-base font-sans-semibold text-text-primary">{mission.address}</Text>
        </View>

        <View className="flex-row gap-4">
          <View className="flex-1 gap-1 rounded-card bg-surface p-4">
            <Text className="font-sans text-xs text-text-secondary">
              {isRequesterView ? 'Reward · 리워드' : 'You earned · 수익'}
            </Text>
            <Text className="text-base font-sans-semibold text-text-primary">
              ${mission.rewardAmount}
            </Text>
          </View>
          <View className="flex-1 gap-1 rounded-card bg-surface p-4">
            <Text className="font-sans text-xs text-text-secondary">
              {isRequesterView ? 'Requested · 요청일' : 'Completed · 완료일'}
            </Text>
            <Text className="text-base font-sans-semibold text-text-primary">
              {formatDate(isRequesterView ? mission.createdAt : mission.updatedAt)}
            </Text>
          </View>
        </View>

        {isRequesterView && mission.status === 'cancelled' && (
          <View className="gap-1 rounded-card bg-surface p-4">
            <Text className="font-sans text-xs text-text-secondary">What happened · 상태</Text>
            <Text className="font-sans text-sm text-text-primary">
              {cancelledReasonCopy(mission.cancelledReason)}
            </Text>
          </View>
        )}

        {isRequesterView && mission.status === 'completed' && mission.heroName && (
          <View className="gap-1 rounded-card bg-surface p-4">
            <Text className="font-sans text-xs text-text-secondary">Helped by · 도와준 히어로</Text>
            <Text className="text-base font-sans-semibold text-text-primary">
              {mission.heroName}
            </Text>
          </View>
        )}
      </View>

      {canRequestAgain && (
        <View className="px-6 pb-6">
          <Button label="Request Again · 다시 요청하기" variant="primary" onPress={handleRequestAgain} />
        </View>
      )}
    </SafeAreaView>
  );
}
