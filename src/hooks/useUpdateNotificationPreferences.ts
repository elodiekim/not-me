import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../services/supabase';
import { useAuthStore } from '../stores/useAuthStore';

interface NotificationPreferencesInput {
  notifyMissionUpdates?: boolean;
  notifyReviews?: boolean;
}

export function useUpdateNotificationPreferences() {
  const userId = useAuthStore((state) => state.session?.user.id);
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: NotificationPreferencesInput) => {
      if (!userId) throw new Error('Not signed in.');

      const fields: { notify_mission_updates?: boolean; notify_reviews?: boolean } = {};
      if (input.notifyMissionUpdates !== undefined) {
        fields.notify_mission_updates = input.notifyMissionUpdates;
      }
      if (input.notifyReviews !== undefined) {
        fields.notify_reviews = input.notifyReviews;
      }

      const { error } = await supabase.from('profiles').update(fields).eq('id', userId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['profile', userId] });
    },
  });
}
