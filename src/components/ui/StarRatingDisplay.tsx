import { Ionicons } from '@expo/vector-icons';
import { View } from 'react-native';
import { COLORS } from '../../constants/colors';

const STAR_COUNT = 5;

interface StarRatingDisplayProps {
  rating: number;
  size?: number;
}

// Read-only — a single review's discrete 1-5 score. For an average rating
// (a hero's overall score, with a review count), use RatingRow instead.
export function StarRatingDisplay({ rating, size = 13 }: StarRatingDisplayProps) {
  return (
    <View className="flex-row gap-0.5">
      {Array.from({ length: STAR_COUNT }, (_, index) => {
        const filled = index < rating;
        return (
          <Ionicons
            key={index}
            name={filled ? 'star' : 'star-outline'}
            size={size}
            color={filled ? COLORS.primary : COLORS.textDisabled}
          />
        );
      })}
    </View>
  );
}
