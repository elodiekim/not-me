import { Image, Pressable, View } from 'react-native';

interface HomeHeaderProps {
  onBellPress: () => void;
  hasUnread?: boolean;
}

export function HomeHeader({ onBellPress, hasUnread = false }: HomeHeaderProps) {
  return (
    <View className="flex-row items-center justify-between">
      <Image
        source={require('../../../../assets/logo/brand-logo.png')}
        style={{ width: 96, height: 32 }}
        resizeMode="contain"
      />
      <Pressable
        onPress={onBellPress}
        accessibilityRole="button"
        accessibilityLabel={hasUnread ? 'Notifications (unread)' : 'Notifications'}
        // Icon is 28x28; hitSlop pads the touch target to ~44x44 (DESIGN.md a11y min).
        hitSlop={8}
      >
        <View>
          <Image
            source={require('../../../../assets/icons/bell.png')}
            style={{ width: 28, height: 28 }}
            resizeMode="contain"
          />
          {hasUnread && (
            <View className="absolute right-0 top-0 h-2.5 w-2.5 rounded-full border border-background bg-danger" />
          )}
        </View>
      </Pressable>
    </View>
  );
}
