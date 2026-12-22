import { Feather } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Image, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Badge, Button, LoadingIndicator, StarRatingDisplay } from '../../components/ui';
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
// Worded differently per viewer: a Hero never cancels their own accepted
// mission (only the requester or an admin can), so "You cancelled this"
// would be wrong on that side.
function cancelledReasonCopy(
  reason: 'requester' | 'timeout' | 'admin' | null,
  isRequesterView: boolean,
): string {
  if (!isRequesterView) {
    return reason === 'admin'
      ? 'This mission was cancelled by an admin.\n관리자가 이 미션을 취소했어요.'
      : 'The requester cancelled this mission.\n요청자가 미션을 취소했어요.';
  }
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

type StatusTone = 'neutral' | 'success' | 'info';

function TimelineNode({
  title,
  date,
  description,
  review,
  isLast,
}: {
  title: string;
  date: string;
  description?: string;
  // The review this mission received — only ever set on the Hero's own
  // "Completed" node, so the review sits right on the mission it's about
  // instead of only existing in the Reviews tab's undifferentiated list.
  review?: { rating: number; comment: string | null };
  isLast: boolean;
}) {
  return (
    <View className="flex-row gap-4">
      <View className="items-center">
        <View className="mt-1.5 h-2 w-2 rounded-full bg-text-disabled" />
        {!isLast && <View className="mt-1 w-px flex-1 bg-[#EEEEEE]" />}
      </View>
      <View className={`flex-1 ${isLast ? '' : 'pb-6'}`}>
        <Text className="text-sm font-sans-semibold text-text-primary">{title}</Text>
        <Text className="mt-0.5 text-xs text-text-disabled">{date}</Text>
        {description && (
          <Text className="mt-3 text-sm leading-5 text-text-secondary">{description}</Text>
        )}
        {review && (
          <View className="mt-2 gap-1.5">
            <StarRatingDisplay rating={review.rating} />
            {review.comment && (
              <View className="border-l-2 border-[#EEEEEE] pl-3">
                <Text className="text-sm italic leading-5 text-text-secondary">
                  {`"${review.comment}"`}
                </Text>
              </View>
            )}
          </View>
        )}
      </View>
    </View>
  );
}

export function MissionHistoryDetailScreen() {
  const { missionId } = useLocalSearchParams<{ missionId: string }>();
  const router = useRouter();
  const session = useAuthStore((state) => state.session);
  const { data: mission, isLoading, isError, refetch } = useMission(missionId);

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
  const isRequesterView = mission.requesterId === session?.user.id;
  const canRequestAgain = isRequesterView && mission.status !== 'requested';
  const needsReview = isRequesterView && mission.status === 'completed' && !mission.hasReview;
  const statusTone: StatusTone =
    mission.status === 'cancelled'
      ? 'neutral'
      : mission.status === 'completed'
        ? 'success'
        : 'info';

  let secondNode: {
    title: string;
    description?: string;
    review?: { rating: number; comment: string | null };
  } | null = null;
  if (mission.status === 'cancelled') {
    secondNode = {
      title: 'Cancelled · 취소됨',
      description: cancelledReasonCopy(mission.cancelledReason, isRequesterView),
    };
  } else if (mission.status === 'completed') {
    secondNode = {
      title: 'Completed · 완료',
      description:
        isRequesterView && mission.heroName
          ? `Helped by ${mission.heroName}.\n${mission.heroName}님이 도와줬어요.`
          : undefined,
      review:
        !isRequesterView && mission.hasReview && mission.reviewRating != null
          ? { rating: mission.reviewRating, comment: mission.reviewComment }
          : undefined,
    };
  }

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

  const handleLeaveReview = () => {
    // replace, not push: every other entry into CompleteScreen (right after
    // completion, from Inbox) already replaces rather than stacks, because two
    // screens mounting useMission(missionId) for the same id at once collide
    // over the same Supabase Realtime channel topic and crash on subscribe.
    // source: 'detail' tells CompleteScreen to skip the fake-ad easter egg —
    // reaching it through here is always after the fact, never the live
    // completion moment that gag is tuned for.
    router.replace({
      pathname: '/complete',
      params: { missionId: mission.id, source: 'detail' },
    });
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      <View className="flex-row items-center px-6 py-4">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          hitSlop={8}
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
          <View className="self-center">
            <Badge label={getMissionStatusLabel(mission.status)} variant={statusTone} />
          </View>
        </View>

        <View className="items-center">
          <View className="w-full max-w-[330px] gap-1 pt-1">
            {!isRequesterView && (
              <Text className="font-sans text-xs text-text-secondary">
                Requester · 요청자 · {mission.requesterName}
              </Text>
            )}
            <Text className="font-sans text-sm text-text-secondary">{mission.address}</Text>
            <View className="flex-row items-center gap-1.5">
              <Text className="font-sans text-xs text-text-secondary">
                {isRequesterView || mission.status !== 'completed'
                  ? 'Reward · 리워드'
                  : 'Earned · 수익'}
              </Text>
              <Text className="text-sm font-sans-semibold text-text-primary">
                ${mission.rewardAmount}
              </Text>
            </View>
          </View>
        </View>

        <View className="pl-2 pt-2">
          <TimelineNode
            title="Requested · 요청일"
            date={formatDate(mission.createdAt)}
            isLast={!secondNode}
          />
          {secondNode && (
            <TimelineNode
              title={secondNode.title}
              date={formatDate(mission.updatedAt)}
              description={secondNode.description}
              review={secondNode.review}
              isLast
            />
          )}
        </View>
      </View>

      {needsReview ? (
        <View className="px-6 pb-6">
          <Button
            label="Leave a Review · 리뷰 남기기"
            variant="primary"
            onPress={handleLeaveReview}
          />
        </View>
      ) : (
        canRequestAgain && (
          <View className="px-6 pb-6">
            <Button
              label="Request Again · 다시 요청하기"
              variant="primary"
              onPress={handleRequestAgain}
            />
          </View>
        )
      )}
    </SafeAreaView>
  );
}
