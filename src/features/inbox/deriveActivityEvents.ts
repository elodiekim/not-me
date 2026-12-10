import type { MissionHistoryEntry } from '../../hooks/useMissionHistory';

// A read-only timeline entry derived from a mission's current state.
// missions has no status-change history, so each mission yields at most one
// event summarizing where it stands right now — never a per-transition log.
export interface ActivityEvent {
  id: string;
  message: string;
  // updated_at of the source mission; used for sorting and the relative-time label.
  timestamp: string;
  // Set only for actionable events (e.g. leave-a-review) that should be tappable.
  route?: { pathname: string; params: Record<string, string> };
  // Drives the row's icon/accent color in the Inbox list — 'action' (needs a
  // tap), 'review' (a review the Hero received), or 'status' (FYI only).
  kind: 'action' | 'review' | 'status';
  // Set only for kind 'review' — rendered as star icons, not baked into message.
  reviewRating?: number;
}

function deriveEvent(mission: MissionHistoryEntry): ActivityEvent | null {
  const base = { id: mission.id, timestamp: mission.updatedAt };

  if (mission.role === 'user') {
    const heroEn = mission.counterpartName ?? 'Your hero';
    const heroKo = mission.counterpartName ?? '히어로';
    switch (mission.status) {
      case 'accepted':
        return {
          ...base,
          kind: 'status',
          message: `${heroEn} accepted your request.\n${heroKo}님이 요청을 수락했어요`,
        };
      case 'on_the_way':
        return {
          ...base,
          kind: 'status',
          message: `${heroEn} is on the way.\n${heroKo}님이 가는 중이에요`,
        };
      case 'arrived':
        return {
          ...base,
          kind: 'status',
          message: `${heroEn} has arrived.\n${heroKo}님이 도착했어요`,
        };
      case 'completed':
        // Once reviewed, the action is done — nothing left to surface.
        if (mission.hasReview) return null;
        return {
          ...base,
          kind: 'action',
          message: `Mission complete — leave a review for ${heroEn}.\n${heroKo}님에게 리뷰를 남겨주세요`,
          // Mission Detail, not straight to the review form — same reasoning
          // as the History tab (see MissionsTabScreen): reached cold, days
          // later, with possibly several of these in the feed, a bare "Mission
          // Complete!" form with no address/date/hero name can't tell them
          // apart. Detail shows that context and carries the same
          // "Leave a Review" action as its bottom button.
          route: {
            pathname: '/mission-detail',
            params: { missionId: mission.id },
          },
        };
      case 'requested':
        // 'requested' covers two different histories that look identical in the
        // current row: a request nobody has touched yet, and one a hero accepted
        // and then backed out of (back-out resets status/hero_id right back to
        // this same shape — see useCancelAcceptedMission). created_at and
        // updated_at start out equal (same `now()` at insert, see 0001's
        // set_updated_at trigger); only a later update — i.e. a back-out —
        // moves updated_at past it. hero_id/counterpartName are already null by
        // the time this is read, so the hero can't be named.
        if (mission.updatedAt !== mission.createdAt) {
          return {
            ...base,
            kind: 'status',
            message:
              'Your hero backed out — searching again.\n히어로가 수락을 취소했어요 — 다시 찾고 있어요',
          };
        }
        return null;
      // cancelled (nothing to report) is skipped.
      default:
        return null;
    }
  }

  // role === 'hero': the only thing worth notifying about is a review received.
  if (mission.hasReview) {
    const requesterEn = mission.counterpartName ?? 'The requester';
    const requesterKo = mission.counterpartName ?? '요청자';
    return {
      ...base,
      kind: 'review',
      reviewRating: mission.reviewRating ?? 0,
      message: `${requesterEn} left a review.\n${requesterKo}님이 리뷰를 남겼어요`,
      // Mission Detail, not a review archive — same reasoning as the
      // leave-a-review prompt above: this is about one specific mission,
      // so it shows the review inline there instead of dropping the Hero
      // into their full received/written list with no mission context.
      route: {
        pathname: '/mission-detail',
        params: { missionId: mission.id },
      },
    };
  }

  return null;
}

// Turn the mission history into a newest-first activity feed.
export function deriveActivityEvents(missions: MissionHistoryEntry[]): ActivityEvent[] {
  return missions
    .map(deriveEvent)
    .filter((event): event is ActivityEvent => event !== null)
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
}
