import { Feather } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, LoadingIndicator, Toast } from '../../components/ui';
import { useCreateRequest } from '../../hooks/useCreateRequest';
import { useMission } from '../../hooks/useMission';
import { useUpdateMissionStatus } from '../../hooks/useUpdateMissionStatus';
import { elapsedMinutes, millisUntilStale } from '../../utils/missionExpiry';

interface SearchMessage {
  en: string;
  ko: string;
}

// Easter egg — a plain "Searching..." never changes, so a long wait just sits
// there. Cycling through these instead gives the wait some personality
// without claiming anything false (still real elapsed time appended below).
const FUN_SEARCH_MESSAGES: SearchMessage[] = [
  { en: 'Bribing a hero with snacks...', ko: '히어로를 간식으로 매수하는 중...' },
  { en: "Convincing someone it's not that scary...", ko: '안 무섭다고 설득하는 중...' },
  { en: 'Scanning the neighborhood for brave souls...', ko: '용감한 사람을 찾는 중...' },
  { en: 'Looking for someone less scared than you...', ko: '당신보다 덜 무서워하는 사람을 찾는 중...' },
  { en: 'Deploying the hero signal...', ko: '히어로 신호를 보내는 중...' },
  { en: "Checking who's brave enough right now...", ko: '지금 용감한 사람이 있는지 확인하는 중...' },
  { en: 'Asking around the neighborhood...', ko: '동네에 수소문하는 중...' },
  { en: 'Recruiting someone with nerves of steel...', ko: '강철 멘탈의 소유자를 섭외하는 중...' },
];

const MESSAGE_INTERVAL_MS = 3000;

// Fisher-Yates — shuffled once per mount so every search cycles through all
// the messages in a fresh order instead of always starting the same way.
function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function SearchingScreen() {
  const router = useRouter();
  const { missionId, amount } = useLocalSearchParams<{ missionId?: string; amount?: string }>();
  // Realtime pushes status changes instantly; this poll is only a safety net for
  // dropped sockets, so 30s is plenty (was 2s when polling was the primary path).
  const { data: mission, refetch } = useMission(missionId, { refetchInterval: 30000 });
  const updateStatus = useUpdateMissionStatus();
  const createRequest = useCreateRequest();
  const [expired, setExpired] = useState(false);
  const [showCancelFailedToast, setShowCancelFailedToast] = useState(false);

  const [messageOrder] = useState(() => shuffle(FUN_SEARCH_MESSAGES));
  const [messageIndex, setMessageIndex] = useState(0);
  useEffect(() => {
    const interval = setInterval(() => {
      setMessageIndex((i) => (i + 1) % messageOrder.length);
    }, MESSAGE_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [messageOrder.length]);

  useEffect(() => {
    // 'cancelled' is excluded so the polling doesn't redirect to mission-status
    // right after the user cancels — handleCancel owns that navigation.
    if (mission && mission.status !== 'requested' && mission.status !== 'cancelled') {
      router.replace({ pathname: '/mission-status', params: { missionId: mission.id, amount } });
    }
  }, [mission, router, amount]);

  // Client-side expiry (no server cron): once SEARCH_TIMEOUT_MS has passed since
  // created_at, cancel the mission. fromStatus guards the race where a hero
  // accepts at the same moment — then this matches 0 rows and polling redirects.
  const { mutate: updateStatusMutate } = updateStatus;
  useEffect(() => {
    if (expired || !mission || mission.status !== 'requested') return;

    const remaining = millisUntilStale(mission.createdAt);
    const expire = () => {
      setExpired(true);
      updateStatusMutate({
        missionId: mission.id,
        status: 'cancelled',
        fromStatus: 'requested',
        cancelledReason: 'timeout',
      });
    };

    if (remaining <= 0) {
      expire();
      return;
    }
    const timer = setTimeout(expire, remaining);
    return () => clearTimeout(timer);
  }, [expired, mission, updateStatusMutate]);

  // fromStatus guards against cancelling a mission a hero just accepted. On
  // failure, stay put and refetch instead of bouncing home on a stale belief
  // that it cancelled — the existing redirect effect above then takes over
  // once the real (now 'accepted') status comes back.
  const handleCancel = async () => {
    if (missionId) {
      try {
        await updateStatus.mutateAsync({
          missionId,
          status: 'cancelled',
          fromStatus: 'requested',
          cancelledReason: 'requester',
        });
      } catch {
        setShowCancelFailedToast(true);
        refetch();
        return;
      }
    }
    // One-shot signal so Home can confirm the cancel with a toast; the X (close)
    // button navigates without it, so only real cancels are acknowledged.
    router.replace({ pathname: '/', params: { cancelled: '1' } });
  };

  const handleTryAgain = async () => {
    if (!mission) return;
    try {
      const newMission = await createRequest.mutateAsync({
        category: mission.category,
        rewardAmount: mission.rewardAmount,
        address: mission.address,
        latitude: mission.latitude,
        longitude: mission.longitude,
      });
      setExpired(false);
      router.setParams({ missionId: newMission.id });
    } catch {
      // createRequest.isError drives the friendly message below.
    }
  };

  const minutesSearching = mission ? elapsedMinutes(mission.createdAt) : 0;

  if (expired) {
    return (
      <SafeAreaView className="flex-1 bg-background" edges={['top']}>
        <View className="flex-1 items-center justify-center gap-6 px-6">
          <Image
            source={require('../../../assets/characters/binoculars-cat.png')}
            style={{ width: 160, height: 160 }}
            resizeMode="contain"
          />
          <Text className="font-sans-semibold text-center text-lg text-text-primary">
            No heroes nearby right now.
          </Text>
          <Text className="font-sans text-center text-sm text-text-secondary">
            Want to try again?
          </Text>
          {createRequest.isError && (
            <Text className="font-sans text-center text-sm text-danger">
              Something went wrong. Please try again.
            </Text>
          )}
        </View>
        <View className="gap-3 px-6 pb-6">
          <Button label="Try Again" onPress={handleTryAgain} loading={createRequest.isPending} />
          <Button
            label="Back to Home"
            variant="ghost"
            onPress={() => router.replace('/')}
            disabled={createRequest.isPending}
          />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      <View className="flex-row items-center justify-end px-6 py-4">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close"
          onPress={() => router.replace('/')}
        >
          <Feather name="x" size={24} color="#111111" />
        </Pressable>
      </View>
      <View className="flex-1 items-center justify-center gap-6 px-6">
        <Image
          source={require('../../../assets/characters/binoculars-cat.png')}
          style={{ width: 160, height: 160 }}
          resizeMode="contain"
        />
        <LoadingIndicator message="Looking for a hero..." />
        <Text className="font-sans text-center text-sm text-text-secondary">
          {messageOrder[messageIndex].en}
          {minutesSearching >= 1 ? ` · ${minutesSearching} min` : ''}
          {'\n'}
          {messageOrder[messageIndex].ko}
          {minutesSearching >= 1 ? ` · ${minutesSearching}분` : ''}
        </Text>
      </View>
      <View className="px-6 pb-6">
        <Button
          label="Cancel"
          variant="ghost"
          onPress={handleCancel}
          loading={updateStatus.isPending}
          disabled={updateStatus.isPending}
        />
      </View>
      {showCancelFailedToast && (
        <Toast
          message={
            "That didn't go through — check the mission's status.\n반영되지 않았어요. 미션 상태를 확인해주세요."
          }
          onDismiss={() => setShowCancelFailedToast(false)}
        />
      )}
    </SafeAreaView>
  );
}
