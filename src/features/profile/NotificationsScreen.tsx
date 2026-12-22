import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Card, LoadingIndicator, SectionHeader } from '../../components/ui';
import { COLORS } from '../../constants/colors';
import { useProfile } from '../../hooks/useProfile';
import { useUpdateNotificationPreferences } from '../../hooks/useUpdateNotificationPreferences';

interface ToggleRowProps {
  icon: keyof typeof Feather.glyphMap;
  label: string;
  koLabel: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  isLast?: boolean;
}

function ToggleRow({ icon, label, koLabel, value, onValueChange, isLast }: ToggleRowProps) {
  return (
    <View
      className={`flex-row items-center gap-3 ${isLast ? '' : 'border-b border-surface pb-4'}`}
    >
      <Feather name={icon} size={18} color={COLORS.textSecondary} />
      <View className="flex-1">
        <Text className="text-sm font-sans-semibold text-text-primary">{label}</Text>
        <Text className="font-sans text-xs text-text-secondary">{koLabel}</Text>
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: COLORS.surface, true: COLORS.primary }}
        thumbColor={COLORS.background}
      />
    </View>
  );
}

export function NotificationsScreen() {
  const router = useRouter();
  const { data: profile, isLoading, isError, refetch } = useProfile();
  const updatePreferences = useUpdateNotificationPreferences();

  // Local mirror so a toggle flips instantly — profile refetches after the
  // mutation settles anyway, this just avoids a visible delay on every tap.
  const [missionUpdates, setMissionUpdates] = useState(true);
  const [reviews, setReviews] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!profile) return;
    setMissionUpdates(profile.notifyMissionUpdates);
    setReviews(profile.notifyReviews);
  }, [profile]);

  const header = (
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
        <Text className="ml-4 text-lg font-sans-semibold text-text-primary">Notifications</Text>
      </View>
      <Text className="ml-10 font-sans text-sm text-text-secondary">알림</Text>
    </View>
  );

  if (isLoading) {
    return (
      <SafeAreaView className="flex-1 bg-background" edges={['top']}>
        {header}
        <LoadingIndicator message="Loading..." />
      </SafeAreaView>
    );
  }

  if (isError || !profile) {
    return (
      <SafeAreaView className="flex-1 bg-background" edges={['top']}>
        {header}
        <View className="flex-1 items-center justify-center gap-4 px-6">
          <Text className="text-center text-sm text-text-secondary">
            Something went wrong.{'\n'}Please try again.
          </Text>
          <Pressable accessibilityRole="button" onPress={() => refetch()}>
            <Text className="text-sm font-sans-semibold text-primary">Try Again</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const handleMissionUpdatesChange = async (next: boolean) => {
    setMissionUpdates(next);
    setError(null);
    try {
      await updatePreferences.mutateAsync({ notifyMissionUpdates: next });
    } catch {
      setMissionUpdates(!next);
      setError('Something went wrong. Please try again.\n문제가 발생했어요. 다시 시도해주세요.');
    }
  };

  const handleReviewsChange = async (next: boolean) => {
    setReviews(next);
    setError(null);
    try {
      await updatePreferences.mutateAsync({ notifyReviews: next });
    } catch {
      setReviews(!next);
      setError('Something went wrong. Please try again.\n문제가 발생했어요. 다시 시도해주세요.');
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      {header}
      <ScrollView contentContainerStyle={{ padding: 24, gap: 24 }}>
        <View className="gap-3">
          <SectionHeader title="In-app" />
          <Card>
            <View className="gap-4">
              <ToggleRow
                icon="activity"
                label="Mission updates"
                koLabel="미션 상태 변경 (수락·도착·완료)"
                value={missionUpdates}
                onValueChange={handleMissionUpdatesChange}
              />
              <ToggleRow
                icon="star"
                label="Reviews"
                koLabel="내가 받은 리뷰"
                value={reviews}
                onValueChange={handleReviewsChange}
                isLast
              />
            </View>
          </Card>
          {error && <Text className="text-sm text-danger">{error}</Text>}
          <Text className="font-sans text-xs text-text-secondary">
            These control what shows up in your Inbox.{'\n'}
            Inbox에 표시되는 알림을 설정해요. (푸시 알림은 아직 지원하지 않아요.)
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
