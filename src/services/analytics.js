// ============================================================================
// services/analytics.js
// ----------------------------------------------------------------------------
// The single seam between this app and PostHog -- mirrors how
// services/viral.js centralizes sharing. Every other file that wants to
// record something imports `track()` (or one of the named helpers below) and
// a constant from EVENTS, never posthog-js directly. That keeps event names
// spelled consistently and means the rest of the app never has to think
// about "is PostHog even loaded right now" -- see docs/ANALYTICS.md for the
// full taxonomy and the dashboards/experiments built on top of it.
//
// No PostHog project is required for the app to run: without
// VITE_POSTHOG_KEY set (see .env.example), init() quietly no-ops and every
// track() call below becomes a cheap do-nothing.
// ============================================================================

import posthog from 'posthog-js';

/** Every custom event name this app fires, in one place so call sites never hand-type a string. */
export const EVENTS = {
  PUZZLE_STARTED: 'puzzle_started',
  PUZZLE_FIRST_MOVE: 'puzzle_first_move',
  PUZZLE_UNDO_USED: 'puzzle_undo_used',
  PUZZLE_RESET_USED: 'puzzle_reset_used',
  PUZZLE_COMPLETED: 'puzzle_completed',
  PUZZLE_LEFT_INCOMPLETE: 'puzzle_left_incomplete',
  SHARE_CLICKED: 'share_clicked',
  SHARE_COPY_RESULT: 'share_copy_result',
  // The "watch the solution" trade-off (see components/WatchSolution.vue):
  // _PROMPTED when the confirm/trade-off step is opened, _RANK_LOCKED when
  // the player commits (locking their rank), _REPLAYED on each manual replay.
  SOLUTION_WATCH_PROMPTED: 'solution_watch_prompted',
  SOLUTION_RANK_LOCKED: 'solution_rank_locked',
  SOLUTION_REPLAYED: 'solution_replayed',
  ARCHIVE_PUZZLE_SELECTED: 'archive_puzzle_selected',
  ARCHIVE_TEASER_DAY_SELECTED: 'archive_teaser_day_selected',
  ARCHIVE_TEASER_EXPLORE_CLICKED: 'archive_teaser_explore_clicked',
  STATS_NAV_CLICKED: 'stats_nav_clicked',
  STATS_ARCHIVE_CTA_CLICKED: 'stats_archive_cta_clicked',
  RESULT_STREAK_CLICKED: 'result_streak_clicked',
  // _UNLOCKED fires the moment a badge's condition is met (see
  // logic/badgeUnlocks.js); _CARD_CLICKED when the player taps the unlock
  // card on the result screen through to their badge shelf. _UNLOCKED carries
  // a `backfilled` flag: true rows are the one-time baseline back-award for a
  // player who already qualified before badges shipped, and should be excluded
  // from any "earned it in the moment" funnel. _BACKLOG_CARD_CLICKED is the
  // single summary card that announces such a back-award.
  BADGE_UNLOCKED: 'badge_unlocked',
  BADGE_CARD_CLICKED: 'badge_card_clicked',
  BADGE_BACKLOG_CARD_CLICKED: 'badge_backlog_card_clicked',
  GHOST_OUTLINE_BASELINE_CAPTURED: 'ghost_outline_baseline_captured',
  // Pro mode (see logic/proMode.js) -- fires on each flip, carrying the value
  // it was flipped TO, so "how many players turn it on and how many turn it
  // back off again" is answerable from one event.
  PRO_MODE_CHANGED: 'pro_mode_changed',
  HOW_TO_PLAY_SHOWN: 'how_to_play_shown',
  HOW_TO_PLAY_STEP_VIEWED: 'how_to_play_step_viewed',
  HOW_TO_PLAY_DISMISSED: 'how_to_play_dismissed',
};

let isInitialized = false;

/**
 * The only events sent to PostHog. Everything else passed to track() is
 * dropped here, so call sites can stay put. Kept to what's needed to count
 * games played and see where traffic comes from (the landing $pageview
 * carries the referrer and UTM tags). Add a name to turn an event back on.
 */
const SENT_EVENTS = new Set(['$pageview', EVENTS.PUZZLE_STARTED, EVENTS.PUZZLE_COMPLETED]);

/**
 * Boots PostHog, if (and only if) a project key is configured. Safe to call
 * unconditionally from main.js -- with no key set (e.g. a fresh clone with
 * no .env yet) this just logs once and every track() call below becomes a
 * no-op, so local dev never needs its own special-casing.
 *
 * Kept deliberately lean to keep the PostHog bill near zero: anonymous
 * events only (no person profiles: identified events cost several times
 * more), no autocapture, no session replay, no heatmaps or error tracking.
 * Never call posthog.identify(), setPersonProperties(), group() or alias():
 * any of them makes every later event from that browser identified.
 */
export function initAnalytics() {
  const apiKey = import.meta.env.VITE_POSTHOG_KEY;
  if (!apiKey) {
    console.info('[analytics] VITE_POSTHOG_KEY not set -- analytics disabled. See .env.example.');
    return;
  }

  posthog.init(apiKey, {
    api_host: import.meta.env.VITE_POSTHOG_HOST || 'https://us.i.posthog.com',
    person_profiles: 'never',
    // The router only touches location.hash, so App.vue sends the one
    // landing $pageview itself.
    capture_pageview: false,
    capture_pageleave: false,
    autocapture: false,
    disable_session_recording: true,
    capture_heatmaps: false,
    capture_dead_clicks: false,
    capture_performance: false,
    capture_exceptions: false,
    disable_surveys: true,
    advanced_disable_feature_flags: true,
    loaded: (ph) => {
      // Left over from setPersonProperties calls in older builds.
      ph.unregister('$epp');
    },
  });

  posthog.register({ app_env: import.meta.env.PROD ? 'production' : 'development' });

  // Visiting with `?internal` in the URL tags every event this browser sends
  // with `is_internal: true`, so your own testing can be filtered out.
  if (new URLSearchParams(window.location.search).has('internal')) {
    posthog.register({ is_internal: true });
  }

  isInitialized = true;
}

/** Fires a custom event if it's one of SENT_EVENTS. Safe to call even if init() never ran or PostHog's script got blocked. */
export function track(eventName, properties) {
  if (!isInitialized || !SENT_EVENTS.has(eventName)) return;
  posthog.capture(eventName, properties);
}

/**
 * The landing pageview (see the capture_pageview: false note above). Sent
 * once per visit, not on every in-app navigation.
 *
 * @param {string} page - 'play' | 'archive' | 'stats' | 'dev'
 * @param {object} [properties]
 */
let pageviewSent = false;
export function trackPageview(page, properties) {
  if (!isInitialized || pageviewSent) return;
  pageviewSent = true;
  posthog.capture('$pageview', { page, ...properties });
}
