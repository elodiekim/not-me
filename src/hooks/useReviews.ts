import { useInfiniteQuery } from '@tanstack/react-query';
import { supabase } from '../services/supabase';

export interface Review {
  id: string;
  rating: number;
  comment: string | null;
  createdAt: string;
  // The other party relative to the current view: the reviewer for a received
  // review, the hero for a written one.
  counterpartName: string;
}

const PAGE_SIZE = 10;

// Same FK-embed pattern as useMission's join: reviews_*_id_fkey are the auto-named
// constraints from the reviews table's reviewer_id/hero_id references.
const REVIEW_SELECT =
  'id, rating, comment, created_at, ' +
  'reviewer:profiles!reviews_reviewer_id_fkey(name), ' +
  'hero:profiles!reviews_hero_id_fkey(name)';

function mapReview(row: any, counterpart: 'reviewer' | 'hero'): Review {
  return {
    id: row.id,
    rating: row.rating,
    comment: row.comment ?? null,
    createdAt: row.created_at,
    counterpartName: row[counterpart]?.name ?? 'Someone',
  };
}

// pageParam is the page index (0-based); range() takes an inclusive [from, to].
async function fetchReceivedReviews(heroId: string, pageParam: number): Promise<Review[]> {
  const from = pageParam * PAGE_SIZE;
  const { data, error } = await supabase
    .from('reviews')
    .select(REVIEW_SELECT)
    .eq('hero_id', heroId)
    .order('created_at', { ascending: false })
    .range(from, from + PAGE_SIZE - 1);

  if (error) throw error;

  return (data ?? []).map((row) => mapReview(row, 'reviewer'));
}

async function fetchWrittenReviews(reviewerId: string, pageParam: number): Promise<Review[]> {
  const from = pageParam * PAGE_SIZE;
  const { data, error } = await supabase
    .from('reviews')
    .select(REVIEW_SELECT)
    .eq('reviewer_id', reviewerId)
    .order('created_at', { ascending: false })
    .range(from, from + PAGE_SIZE - 1);

  if (error) throw error;

  return (data ?? []).map((row) => mapReview(row, 'hero'));
}

// A page shorter than PAGE_SIZE means there's nothing left to fetch — avoids an
// extra round-trip that would just come back empty.
function getNextPageParam(lastPage: Review[], allPages: Review[][]) {
  return lastPage.length === PAGE_SIZE ? allPages.length : undefined;
}

// Reviews a hero has received (hero_id match). Used both for a specific hero's public
// trust page and for the current user's own "received" section. 10 per page, loaded
// via "Load More" rather than infinite scroll (no infinite-scroll pattern elsewhere
// in this app yet — a button keeps this screen consistent with the rest).
export function useReceivedReviews(heroId: string | undefined) {
  return useInfiniteQuery({
    queryKey: ['reviews', 'received', heroId],
    queryFn: ({ pageParam }) => fetchReceivedReviews(heroId as string, pageParam),
    initialPageParam: 0,
    getNextPageParam,
    enabled: !!heroId,
  });
}

// Reviews the current user has written (reviewer_id match).
export function useWrittenReviews(reviewerId: string | undefined) {
  return useInfiniteQuery({
    queryKey: ['reviews', 'written', reviewerId],
    queryFn: ({ pageParam }) => fetchWrittenReviews(reviewerId as string, pageParam),
    initialPageParam: 0,
    getNextPageParam,
    enabled: !!reviewerId,
  });
}
