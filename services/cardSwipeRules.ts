export type SwipeDirection = 'LEFT' | 'RIGHT' | 'UP' | 'DOWN';

export interface AvailableSwipeDirections {
  LEFT: boolean;
  RIGHT: boolean;
  UP: boolean;
  DOWN: boolean;
}

export interface SwipeEvaluation {
  /** True when pointer movement was small enough to count as a tap (flip card). */
  isTap: boolean;
  /** The single active direction being previewed while dragging, or null at rest / in deadzone. */
  previewDir: SwipeDirection | null;
  /** The direction that will trigger if released now, or null if below commitThreshold. */
  commitDir: SwipeDirection | null;
  /** True when dragged past commitThreshold on an available direction. */
  isCommitReady: boolean;
  /** Normalized 0..1 pull progress from previewThreshold toward commitThreshold along the active direction. */
  progress: number;
  /** Smooth 0..1 visual fade opacity that gradually reveals the dragged side's option as drag distance increases. */
  revealOpacity: number;
}

export const TAP_MAX_DISTANCE_PX = 8;
export const SWIPE_PREVIEW_THRESHOLD_PX = 10;
export const SWIPE_COMMIT_THRESHOLD_PX = 64;

/**
 * Pure helper evaluating a live card drag offset (dx, dy) into:
 * - whether it's a tap (for flipping the card to view NPC stats)
 * - which single directional action should be revealed while holding/dragging
 * - continuous progress & revealOpacity (0..1) so options slowly fade in as the card is dragged further
 * - whether releasing now commits the action or springs back to center
 */
export function evaluateCardSwipe(
  dx: number,
  dy: number,
  available: AvailableSwipeDirections,
  isDragging: boolean,
  previewThreshold = SWIPE_PREVIEW_THRESHOLD_PX,
  commitThreshold = SWIPE_COMMIT_THRESHOLD_PX
): SwipeEvaluation {
  const absX = Math.abs(dx);
  const absY = Math.abs(dy);
  const distance = Math.hypot(dx, dy);

  if (!isDragging) {
    return {
      isTap: distance < TAP_MAX_DISTANCE_PX,
      previewDir: null,
      commitDir: null,
      isCommitReady: false,
      progress: 0,
      revealOpacity: 0,
    };
  }

  const maxAxis = Math.max(absX, absY);
  if (maxAxis < previewThreshold) {
    return {
      isTap: distance < TAP_MAX_DISTANCE_PX,
      previewDir: null,
      commitDir: null,
      isCommitReady: false,
      progress: 0,
      revealOpacity: 0,
    };
  }

  let resolvedDir: SwipeDirection | null = null;
  let axisMagnitude = 0;

  if (absX >= absY) {
    if (dx < 0 && available.LEFT) {
      resolvedDir = 'LEFT';
      axisMagnitude = absX;
    } else if (dx > 0 && available.RIGHT) {
      resolvedDir = 'RIGHT';
      axisMagnitude = absX;
    } else if (dy < 0 && available.UP && absY >= previewThreshold) {
      resolvedDir = 'UP';
      axisMagnitude = absY;
    } else if (dy > 0 && available.DOWN && absY >= previewThreshold) {
      resolvedDir = 'DOWN';
      axisMagnitude = absY;
    }
  } else {
    if (dy < 0 && available.UP) {
      resolvedDir = 'UP';
      axisMagnitude = absY;
    } else if (dy > 0 && available.DOWN) {
      resolvedDir = 'DOWN';
      axisMagnitude = absY;
    } else if (dx < 0 && available.LEFT && absX >= previewThreshold) {
      resolvedDir = 'LEFT';
      axisMagnitude = absX;
    } else if (dx > 0 && available.RIGHT && absX >= previewThreshold) {
      resolvedDir = 'RIGHT';
      axisMagnitude = absX;
    }
  }

  if (!resolvedDir) {
    return {
      isTap: false,
      previewDir: null,
      commitDir: null,
      isCommitReady: false,
      progress: 0,
      revealOpacity: 0,
    };
  }

  const span = Math.max(1, commitThreshold - previewThreshold);
  const linearProgress = Math.max(0, Math.min(1, (axisMagnitude - previewThreshold) / span));
  // Smooth ease-in-out curve starting gently at 0.08 right past deadzone and ramping gradually to 1.0 at commit
  const eased = linearProgress * linearProgress * (3 - 2 * linearProgress);
  const revealOpacity = Number(Math.max(0, Math.min(1, 0.08 + eased * 0.92)).toFixed(3));
  const isCommitReady = axisMagnitude >= commitThreshold;

  return {
    isTap: false,
    previewDir: resolvedDir,
    commitDir: isCommitReady ? resolvedDir : null,
    isCommitReady,
    progress: linearProgress,
    revealOpacity,
  };
}
