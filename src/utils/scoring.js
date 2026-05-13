// Scoring logic for GolfMapTap

import { TIER_MULTIPLIER } from "../data/courses";

// Haversine distance in MILES
export function haversineMiles(lat1, lng1, lat2, lng2) {
  const R = 3958.8;
  const toRad = d => d * Math.PI / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2
          + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

// Base score from distance (per spec: 50mi=98, etc).
// Returns 0-100 BEFORE the tier multiplier is applied.
export function calcBaseScore(distMi) {
  if (distMi <= 0) return 100;
  if (distMi <= 50) {
    return Math.round(100 - distMi * 0.04);
  }
  if (distMi <= 250) {
    return Math.round(98 - (distMi - 50) * (13 / 200));
  }
  if (distMi <= 1000) {
    return Math.round(85 - (distMi - 250) * (40 / 750));
  }
  const beyond = distMi - 1000;
  return Math.max(0, Math.round(45 * Math.exp(-beyond / 1300)));
}

// Final score = base score * tier multiplier
// Tier 1 (gimme): 1x max 100
// Tier 2 (well-known): 2x max 200
// Tier 3 (golf nerd): 2x max 200
// Tier 4 (stumper): 3x max 300
export function calcScore(distMi, tier) {
  const base = calcBaseScore(distMi);
  const mult = TIER_MULTIPLIER[tier] || 1;
  return base * mult;
}

export function headline(p, maxPossible = 100) {
  const pct = (p / maxPossible) * 100;
  if (pct === 100) return "🎯 Bullseye!";
  if (pct >= 98) return "🏌️ Incredible!";
  if (pct >= 92) return "Great tap!";
  if (pct >= 80) return "Solid guess.";
  if (pct >= 60) return "Not bad.";
  if (pct >= 30) return "Off the fairway.";
  if (pct >= 10) return "Way off.";
  return "Way OB.";
}

// Format distance string
export function formatDistance(mi) {
  if (mi < 1) return `${(mi * 5280).toFixed(0)} ft`;
  if (mi < 10) return `${mi.toFixed(1)} mi`;
  return `${Math.round(mi).toLocaleString()} mi`;
}

// Emoji square based on percentage of max possible (so tier doesn't skew it)
export function scoreEmoji(p, maxPossible) {
  const pct = (p / maxPossible) * 100;
  if (pct >= 90) return "🟢";
  if (pct >= 70) return "🟡";
  if (pct >= 40) return "🟠";
  if (pct >= 15) return "🔴";
  return "⬛";
}
