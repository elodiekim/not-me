import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, LoadingIndicator, StarRatingDisplay } from '../../components/ui';
import { COLORS } from '../../constants/colors';
import { useInboxEvents } from '../../hooks/useInboxEvents';
import { useInboxSeenStore } from '../../stores/useInboxSeenStore';
import type { ActivityEvent } from './deriveActivityEvents';

// Activity grows with every mission, forever — client-side only, same reasoning
// as MissionsTabScreen's History section: the underlying mission list is
// already fully fetched (Earnings/Profile need every row too), this just
// limits how much of it renders here.
const EVENTS_PAGE_SIZE = 10;

// Which kind of event this is, at a glance: amber = needs a tap, green = a
// review the Hero received, blue = a plain status update.
const ACCENT_CLASS: Record<ActivityEvent['kind'], string> = {
  action: 'bg-primary',
  review: 'bg-success',
  status: 'bg-info',
};

// Relative time without a date library (new deps are off-limits). Falls back to
// an absolute date once an event is more than a week old.
function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? '' : 's'} ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} day${days === 1 ? '' : 's'} ago`;
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function InboxHeader() {
  return (
    <View className="px-6 py-4">
      <Text className="text-lg font-sans-semibold text-text-primary">Inbox</Text>
      <Text className="font-sans text-sm text-text-secondary">받은편지함</Text>
    </View>
  );
}

function ActivityRow({ event }: { event: ActivityEvent }) {
  const isAction = event.kind === 'action';
  // message is "English line\nKorean line" (see deriveActivityEvents) — split
  // here so each gets the app's usual primary/secondary weight instead of
  // both lines reading as equally important body text.
  const [messageEn, messageKo] = event.message.split('\n');

  return (
    <View
      className={`flex-row gap-3 rounded-card p-4 ${isAction ? 'bg-primary/10' : 'bg-surface'}`}
    >
      <View className={`w-1.5 self-stretch rounded-full ${ACCENT_CLASS[event.kind]}`} />
      <View className="flex-1 gap-1">
        <Text
          className={`text-sm text-text-primary ${isAction ? 'font-sans-semibold' : 'font-sans'}`}
        >
          {messageEn}
        </Text>
        {messageKo && (
          <Text className="font-sans text-xs text-text-secondary">{messageKo}</Text>
        )}
        {event.kind === 'review' && <StarRatingDisplay rating={event.reviewRating ?? 0} />}
        <Text className="font-sans text-xs text-text-disabled">
          {formatRelativeTime(event.timestamp)}
        </Text>
      </View>
    </View>
  );
}

export function InboxScreen() {
  const router = useRouter();
  const { events, isLoading, isError, refetch } = useInboxEvents();
  const markSeen = useInboxSeenStore((state) => state.markSeen);
  // Tied to the pull gesture only — see ProfileScreen for why isRefetching isn't used here.
  const [isManualRefreshing, setIsManualRefreshing] = useState(false);
  const [visibleCount, setVisibleCount] = useState(EVENTS_PAGE_SIZE);

  // Opening Inbox clears Home's unread dot, regardless of how it was reached.
  useEffect(() => {
    markSeen();
  }, [markSeen]);

  const handleRefresh = async () => {
    setIsManualRefreshing(true);
    try {
      await refetch();
    } finally {
      setIsManualRefreshing(false);
    }
  };

  const refreshControl = (
    <RefreshControl
      refreshing={isManualRefreshing}
      onRefresh={handleRefresh}
      tintColor={COLORS.primary}
      colors={[COLORS.primary]}
    />
  );

  if (isLoading) {
    return (
      <SafeAreaView className="flex-1 bg-background" edges={['top']}>
        <InboxHeader />
        <LoadingIndicator message="Loading activity..." />
      </SafeAreaView>
    );
  }

  if (isError) {
    return (
      <SafeAreaView
        className="flex-1 items-center justify-center gap-4 bg-background px-6"
        edges={['top']}
      >
        <Text className="text-center text-sm text-text-secondary">
          Something went wrong.{'\n'}Please try again.
        </Text>
        <Button label="Try Again" variant="secondary" onPress={() => refetch()} />
      </SafeAreaView>
    );
  }

  // No activity yet → keep the friendly empty state Inbox has always shown.
  // Inline, not a shared component, so it can host pull-to-refresh.
  if (events.length === 0) {
    return (
      <SafeAreaView className="flex-1 bg-background" edges={['top']}>
        <InboxHeader />
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingHorizontal: 24 }}
          refreshControl={refreshControl}
        >
          <View className="items-center gap-3 rounded-card bg-surface p-8">
            <Feather name="inbox" size={28} color={COLORS.textDisabled} />
            <Text className="text-sm font-sans-semibold text-text-primary">Inbox</Text>
            <Text className="font-sans text-xs text-text-secondary">받은편지함</Text>
            <Text className="font-sans text-center text-xs text-text-secondary">
              {'Updates about your missions\nwill show up here.'}
            </Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  const visibleEvents = events.slice(0, visibleCount);
  const hasMore = events.length > visibleCount;

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      <InboxHeader />
      <ScrollView contentContainerStyle={{ padding: 24, gap: 12 }} refreshControl={refreshControl}>
        {visibleEvents.map((event) =>
          event.route ? (
            <Pressable
              key={event.id}
              accessibilityRole="button"
              accessibilityLabel={event.message}
              onPress={() => router.push(event.route as never)}
            >
              <ActivityRow event={event} />
            </Pressable>
          ) : (
            <View key={event.id}>
              <ActivityRow event={event} />
            </View>
          ),
        )}
        {hasMore && (
          <Button
            label="Load More · 더보기"
            variant="secondary"
            onPress={() => setVisibleCount((count) => count + EVENTS_PAGE_SIZE)}
          />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
