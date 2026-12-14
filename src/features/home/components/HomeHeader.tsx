import { useRef } from 'react';
import { Image, Pressable, View } from 'react-native';

interface HomeHeaderProps {
  onBellPress: () => void;
  hasUnread?: boolean;
  // Easter egg: tap the logo a few times fast to find the real story.
  onLogoSecretFound: () => void;
}

// Classic hidden-tap pattern (iOS Settings' build-number trick) — any 5 taps
// count, as long as consecutive ones land within this window. Not meant to be
// hard to find, just not something a single accidental tap could trigger.
const SECRET_TAP_COUNT = 5;
const SECRET_TAP_WINDOW_MS = 1500;

export function HomeHeader({ onBellPress, hasUnread = false, onLogoSecretFound }: HomeHeaderProps) {
  const tapCountRef = useRef(0);
  const lastTapAtRef = useRef(0);

  const handleLogoPress = () => {
    const now = Date.now();
    if (now - lastTapAtRef.current > SECRET_TAP_WINDOW_MS) {
      tapCountRef.current = 0;
    }
    lastTapAtRef.current = now;
    tapCountRef.current += 1;

    if (tapCountRef.current >= SECRET_TAP_COUNT) {
      tapCountRef.current = 0;
      onLogoSecretFound();
    }
  };

  return (
    <View className="flex-row items-center justify-between">
      <Pressable accessibilityRole="button" accessibilityLabel="NotMe" onPress={handleLogoPress}>
        <Image
          source={require('../../../../assets/logo/brand-logo.png')}
          style={{ width: 96, height: 32 }}
          resizeMode="contain"
        />
      </Pressable>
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
