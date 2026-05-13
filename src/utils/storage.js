// Local storage helpers — saves results per day, tracks streaks, etc.
// Key format: gmt_play_YYYY-MM-DD = JSON of completed game

import { getTodayKey } from "./daily";

const PLAY_PREFIX = "gmt_play_";
const STATS_KEY = "gmt_stats";

// Save a completed daily game
export function saveDailyResult(result) {
  // result = { date, totalScore, rounds: [{courseId, distance, points}] }
  const key = PLAY_PREFIX + result.date;
  localStorage.setItem(key, JSON.stringify(result));
  updateStats(result);
}

// Get today's completed game (or null if not played)
export function getDailyResult(dateKey = getTodayKey()) {
  const key = PLAY_PREFIX + dateKey;
  const raw = localStorage.getItem(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch (e) {
    return null;
  }
}

// Has the user played today's challenge?
export function hasPlayedToday() {
  return getDailyResult() !== null;
}

// Update aggregate stats — streak, best, played count
function updateStats(latestResult) {
  const stats = getStats();
  stats.gamesPlayed = (stats.gamesPlayed || 0) + 1;
  stats.bestScore = Math.max(stats.bestScore || 0, latestResult.totalScore);
  stats.totalPoints = (stats.totalPoints || 0) + latestResult.totalScore;

  // Streak: if last played date was yesterday, increment; else reset to 1
  const today = new Date(latestResult.date);
  const last = stats.lastPlayedDate ? new Date(stats.lastPlayedDate) : null;
  if (last) {
    const diffDays = Math.round((today - last) / (1000 * 60 * 60 * 24));
    if (diffDays === 1) {
      stats.currentStreak = (stats.currentStreak || 0) + 1;
    } else if (diffDays === 0) {
      // already played today — no change
    } else {
      stats.currentStreak = 1;
    }
  } else {
    stats.currentStreak = 1;
  }
  stats.longestStreak = Math.max(stats.longestStreak || 0, stats.currentStreak);
  stats.lastPlayedDate = latestResult.date;
  localStorage.setItem(STATS_KEY, JSON.stringify(stats));
}

export function getStats() {
  const raw = localStorage.getItem(STATS_KEY);
  if (!raw) return {
    gamesPlayed: 0, bestScore: 0, totalPoints: 0,
    currentStreak: 0, longestStreak: 0, lastPlayedDate: null
  };
  try {
    return JSON.parse(raw);
  } catch (e) {
    return {};
  }
}
