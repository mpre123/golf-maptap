// Daily challenge logic
// Generates the same 5 courses for every player based on the current date

import { COURSES_BY_TIER } from "../data/courses";

// Get YYYY-MM-DD in local time (so "today" matches calendar)
export function getTodayKey() {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

// Simple seeded random — mulberry32 PRNG
function mulberry32(seed) {
  return function() {
    let t = seed += 0x6D2B79F5;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Hash a date string into a seed integer
function hashString(str) {
  let h = 5381;
  for (let i = 0; i < str.length; i++) {
    h = ((h << 5) + h) + str.charCodeAt(i);
    h |= 0;
  }
  return Math.abs(h);
}

// Pick N unique items from an array using a seeded RNG
function pickN(arr, n, rng) {
  const copy = [...arr];
  const picked = [];
  for (let i = 0; i < n && copy.length > 0; i++) {
    const idx = Math.floor(rng() * copy.length);
    picked.push(copy.splice(idx, 1)[0]);
  }
  return picked;
}

// Returns 5 courses for the given date with tier mix: 1 + 2 + 1 + 1
// (1 tier-1 gimme, 2 tier-2 well-knowns, 1 tier-3 nerd, 1 tier-4 stumper)
export function getDailyCourses(dateKey = getTodayKey()) {
  const seed = hashString("golfmaptap-" + dateKey);
  const rng = mulberry32(seed);

  const tier1 = pickN(COURSES_BY_TIER[1], 1, rng);
  const tier2 = pickN(COURSES_BY_TIER[2], 2, rng);
  const tier3 = pickN(COURSES_BY_TIER[3], 1, rng);
  const tier4 = pickN(COURSES_BY_TIER[4], 1, rng);

  // Shuffle the 5 so the tier order isn't predictable
  const all = [...tier1, ...tier2, ...tier3, ...tier4];
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [all[i], all[j]] = [all[j], all[i]];
  }
  return all;
}

// Format a date for display ("May 13, 2026")
export function formatDateLong(dateKey = getTodayKey()) {
  const [y, m, d] = dateKey.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
}

// Get day number since launch (Day 1, Day 2, etc.)
const LAUNCH_DATE = new Date(2026, 4, 13); // May 13, 2026 — adjust if needed
export function getDayNumber(dateKey = getTodayKey()) {
  const [y, m, d] = dateKey.split("-").map(Number);
  const today = new Date(y, m - 1, d);
  const diffMs = today - LAUNCH_DATE;
  return Math.floor(diffMs / (1000 * 60 * 60 * 24)) + 1;
}
