import { useEffect, useRef, useState } from "react";
import Globe from "globe.gl";
import { TIER_MULTIPLIER } from "./data/courses";
import { getDailyCourses, getTodayKey, formatDateLong, getDayNumber } from "./utils/daily";
import { haversineMiles, calcScore, calcBaseScore, headline, formatDistance, scoreEmoji } from "./utils/scoring";
import { saveDailyResult, getDailyResult, getStats } from "./utils/storage";

const EARTH_TEXTURE = "https://unpkg.com/three-globe@2.31.1/example/img/earth-blue-marble.jpg";
const BUMP_TEXTURE = "https://unpkg.com/three-globe@2.31.1/example/img/earth-topology.png";

const TIER_LABELS = { 1: "Gimme", 2: "Known", 3: "Nerd", 4: "Stumper" };
const TIER_COLORS = { 1: "#4ade80", 2: "#60a5fa", 3: "#a78bfa", 4: "#f472b6" };

export default function App() {
  const globeContainerRef = useRef(null);
  const worldRef = useRef(null);
  const [loaded, setLoaded] = useState(false);
  const [screen, setScreen] = useState("loading");
  const [roundIdx, setRoundIdx] = useState(0);
  const [totalScore, setTotalScore] = useState(0);
  const [currentGuess, setCurrentGuess] = useState(null);
  const [locked, setLocked] = useState(false);
  const [rounds, setRounds] = useState([]);
  const [lastResult, setLastResult] = useState(null);
  const [showStats, setShowStats] = useState(false);
  const [shareToast, setShareToast] = useState(false);

  const [todayCourses] = useState(() => getDailyCourses());
  const todayKey = getTodayKey();
  const dayNum = getDayNumber();

  // Total possible score for today (sum of 100 * multiplier per round)
  const maxScoreToday = todayCourses.reduce((sum, c) => sum + 100 * TIER_MULTIPLIER[c.tier], 0);

  useEffect(() => {
    if (!globeContainerRef.current || worldRef.current) return;

    const existing = getDailyResult(todayKey);
    if (existing) {
      setLastResult(existing);
      setScreen("alreadyplayed");
    }

    const world = Globe()(globeContainerRef.current)
      .width(window.innerWidth)
      .height(window.innerHeight)
      .backgroundColor("#000814")
      .globeImageUrl(EARTH_TEXTURE)
      .bumpImageUrl(BUMP_TEXTURE)
      .showAtmosphere(true)
      .atmosphereColor("#4ade80")
      .atmosphereAltitude(0.15)
      .htmlElementsData([])
      .htmlElement(d => {
        const el = document.createElement("div");
        el.className = "pin " + (d.type === "guess" ? "guess" : "answer");
        el.innerHTML = `
          <div class="label">${d.type === "guess" ? "📍 Your guess" : "⛳ " + d.name}</div>
          <div class="stem"></div>
          <div class="dot"></div>
        `;
        return el;
      })
      .htmlAltitude(0.005)
      .arcColor(() => ["#fbbf24", "#4ade80"])
      .arcAltitudeAutoScale(0.4)
      .arcStroke(0.6)
      .arcDashLength(0.4)
      .arcDashGap(0.2)
      .arcDashAnimateTime(2000);

    try {
      const ctrl = world.controls();
      ctrl.autoRotate = false;
      ctrl.enableZoom = true;
      ctrl.minDistance = 102;
      ctrl.maxDistance = 800;
      ctrl.zoomSpeed = 1.5;
    } catch (e) {}

    world.onGlobeReady(() => {
      setLoaded(true);
      if (!existing) setScreen("start");
    });

    world.onGlobeClick(({ lat, lng }) => {
      if (worldRef.current && worldRef.current.__locked) return;
      worldRef.current.__currentGuess = { lat, lng };
      setCurrentGuess({ lat, lng });
      updateMarkersInternal();
    });

    worldRef.current = world;

    const onResize = () => world.width(window.innerWidth).height(window.innerHeight);
    window.addEventListener("resize", onResize);

    const fallback = setTimeout(() => setLoaded(true), 4000);

    return () => {
      window.removeEventListener("resize", onResize);
      clearTimeout(fallback);
    };
  }, []);

  useEffect(() => {
    if (worldRef.current) {
      worldRef.current.__locked = locked;
      worldRef.current.__currentGuess = currentGuess;
      worldRef.current.__roundIdx = roundIdx;
    }
  }, [locked, currentGuess, roundIdx]);

  function updateMarkersInternal(showAnswer = false) {
    const world = worldRef.current;
    if (!world) return;
    const guess = world.__currentGuess;
    const rIdx = world.__roundIdx;
    const c = todayCourses[rIdx];
    const els = [];
    if (guess) els.push({ type: "guess", lat: guess.lat, lng: guess.lng });
    if (showAnswer && c) els.push({ type: "answer", lat: c.lat, lng: c.lng, name: c.name });
    world.htmlElementsData(els);
    if (showAnswer && guess && c) {
      world.arcsData([{ startLat: guess.lat, startLng: guess.lng, endLat: c.lat, endLng: c.lng }]);
    } else {
      world.arcsData([]);
    }
  }

  function altitudeForDistance(distMi) {
    if (distMi < 25) return 0.22;
    if (distMi < 100) return 0.4;
    if (distMi < 300) return 0.75;
    if (distMi < 800) return 1.2;
    if (distMi < 2000) return 1.8;
    return 2.4;
  }

  function beginPlay() {
    setRoundIdx(0);
    setTotalScore(0);
    setRounds([]);
    setCurrentGuess(null);
    setLocked(false);
    setScreen("playing");
    if (worldRef.current) {
      worldRef.current.__currentGuess = null;
      worldRef.current.htmlElementsData([]);
      worldRef.current.arcsData([]);
      worldRef.current.pointOfView({ lat: 20, lng: 0, altitude: 2.5 }, 1200);
    }
  }

  function confirmGuess() {
    if (!currentGuess || locked) return;
    setLocked(true);
    const c = todayCourses[roundIdx];
    const dist = haversineMiles(currentGuess.lat, currentGuess.lng, c.lat, c.lng);
    const basePoints = calcBaseScore(dist);
    const mult = TIER_MULTIPLIER[c.tier];
    const points = basePoints * mult;
    const maxForRound = 100 * mult;

    const newRounds = [...rounds, {
      courseId: c.id, courseName: c.name, location: c.location,
      tier: c.tier, distance: dist, basePoints, points, maxPoints: maxForRound,
      fact: c.fact, guess: currentGuess
    }];
    setRounds(newRounds);
    setTotalScore(s => s + points);
    setTimeout(() => updateMarkersInternal(true), 0);

    const midLat = (currentGuess.lat + c.lat) / 2;
    const midLng = (currentGuess.lng + c.lng) / 2;
    if (worldRef.current) {
      worldRef.current.pointOfView({ lat: midLat, lng: midLng, altitude: altitudeForDistance(dist) }, 1500);
    }
    setScreen("postround");
  }

  function nextRound() {
    const newIdx = roundIdx + 1;
    if (newIdx >= todayCourses.length) {
      const finalScore = totalScore;
      const result = {
        date: todayKey,
        totalScore: finalScore,
        maxScore: maxScoreToday,
        rounds: rounds
      };
      saveDailyResult(result);
      setLastResult(result);
      setScreen("finished");
      if (worldRef.current) {
        worldRef.current.htmlElementsData([]);
        worldRef.current.arcsData([]);
      }
    } else {
      setRoundIdx(newIdx);
      setCurrentGuess(null);
      setLocked(false);
      if (worldRef.current) {
        worldRef.current.__currentGuess = null;
        worldRef.current.htmlElementsData([]);
        worldRef.current.arcsData([]);
        worldRef.current.pointOfView({ lat: 20, lng: 0, altitude: 2.5 }, 1200);
      }
      setScreen("playing");
    }
  }

  function zoomToFit() {
    if (!currentGuess) return;
    const c = todayCourses[roundIdx];
    const dist = haversineMiles(currentGuess.lat, currentGuess.lng, c.lat, c.lng);
    const midLat = (currentGuess.lat + c.lat) / 2;
    const midLng = (currentGuess.lng + c.lng) / 2;
    if (worldRef.current) {
      worldRef.current.pointOfView({ lat: midLat, lng: midLng, altitude: altitudeForDistance(dist) }, 800);
    }
  }

  function zoomIn() {
    if (!worldRef.current) return;
    const pov = worldRef.current.pointOfView();
    worldRef.current.pointOfView({ lat: pov.lat, lng: pov.lng, altitude: Math.max(0.17, pov.altitude * 0.55) }, 400);
  }
  function zoomOut() {
    if (!worldRef.current) return;
    const pov = worldRef.current.pointOfView();
    worldRef.current.pointOfView({ lat: pov.lat, lng: pov.lng, altitude: Math.min(3.5, pov.altitude * 1.7) }, 400);
  }

  function shareScore() {
    const result = lastResult || { totalScore, maxScore: maxScoreToday, rounds };
    const emojiRow = result.rounds.map(r => scoreEmoji(r.points, r.maxPoints)).join("");
    const text = `⛳ GolfMapTap • Day ${dayNum} • ${result.totalScore}/${result.maxScore}\n${emojiRow}\n${window.location.origin}`;
    navigator.clipboard.writeText(text).then(() => {
      setShareToast(true);
      setTimeout(() => setShareToast(false), 2000);
    });
  }

  const currentCourse = todayCourses[roundIdx];
  const lastRound = rounds[rounds.length - 1];
  const stats = getStats();

  return (
    <>
      <div ref={globeContainerRef} id="globeViz" />

      {!loaded && (
        <div id="loadingBox">
          <div className="spinner" />
          <div>Loading high-resolution Earth…</div>
          <div style={{ fontSize: 11, color: "#64748b", marginTop: 6 }}>
            (NASA Blue Marble — first load only)
          </div>
        </div>
      )}

      {loaded && (screen === "playing" || screen === "postround") && (
        <div className="ui-top">
          <div className="header-row">
            <div className="logo">⛳ Golf<span className="accent">MapTap</span></div>
            <div className="round-info">Round {roundIdx + 1} of {todayCourses.length}</div>
          </div>
          <div className="prompt">
            <div className="prompt-label" style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span>Find this course</span>
              <span className="tier-badge" style={{ background: TIER_COLORS[currentCourse?.tier] }}>
                {TIER_LABELS[currentCourse?.tier]} ×{TIER_MULTIPLIER[currentCourse?.tier]}
              </span>
            </div>
            <div className="prompt-name">{currentCourse?.name}</div>
          </div>
        </div>
      )}

      {loaded && (screen === "playing" || screen === "postround") && (
        <div className="zoom-controls">
          <button className="zoom-btn" onClick={zoomIn}>+</button>
          <button className="zoom-btn" onClick={zoomOut}>−</button>
        </div>
      )}

      {loaded && screen === "playing" && (
        <div className="ui-bottom-pre">
          <div className="score-pill">Score: <span className="num">{totalScore}</span> / {maxScoreToday}</div>
          <button
            className="primary"
            disabled={!currentGuess}
            onClick={confirmGuess}
            style={{ maxWidth: 280 }}
          >
            {currentGuess ? "Lock in guess" : "Tap the globe to guess"}
          </button>
          <div className="hint">Zoom in (scroll or +) before tapping for accuracy</div>
        </div>
      )}

      {loaded && screen === "postround" && lastRound && (
        <div className="result-card show">
          <div className="result-headline">
            {headline(lastRound.points, lastRound.maxPoints)}
          </div>
          <div className="result-course">{lastRound.courseName} — {lastRound.location}</div>
          <div className="result-stats">
            <div className="result-stat">
              <div className="label">Distance</div>
              <div className="value">{formatDistance(lastRound.distance)}</div>
            </div>
            <div className="result-stat">
              <div className="label">Points (×{TIER_MULTIPLIER[lastRound.tier]})</div>
              <div className="value score">{lastRound.points}</div>
            </div>
          </div>
          <div className="result-fact">{lastRound.fact}</div>
          <div className="result-actions">
            <button className="secondary" onClick={zoomToFit}>🔍 Show both</button>
            <button className="primary" onClick={nextRound}>
              {roundIdx + 1 >= todayCourses.length ? "See results →" : "Next →"}
            </button>
          </div>
        </div>
      )}

      {loaded && screen === "start" && (
        <div className="modal-overlay show">
          <div className="modal">
            <div className="logo" style={{ fontSize: 28, marginBottom: 8 }}>
              ⛳ Golf<span className="accent">MapTap</span>
            </div>
            <div style={{ color: "#94a3b8", fontSize: 14, marginBottom: 6 }}>
              Daily Challenge • Day {dayNum}
            </div>
            <div style={{ color: "#64748b", fontSize: 13, marginBottom: 24 }}>
              {formatDateLong(todayKey)}
            </div>
            <p style={{ lineHeight: 1.5, marginBottom: 16, color: "#cbd5e1" }}>
              Find <strong>5 golf courses</strong> on the globe. The further the course is off the beaten path, the more it's worth.
            </p>
            <div style={{ display: "flex", gap: 6, justifyContent: "center", marginBottom: 16, flexWrap: "wrap" }}>
              <span className="tier-badge small" style={{ background: TIER_COLORS[1] }}>Gimme ×1</span>
              <span className="tier-badge small" style={{ background: TIER_COLORS[2] }}>Known ×2</span>
              <span className="tier-badge small" style={{ background: TIER_COLORS[3] }}>Nerd ×2</span>
              <span className="tier-badge small" style={{ background: TIER_COLORS[4] }}>Stumper ×3</span>
            </div>
            <p style={{ fontSize: 13, color: "#64748b", marginBottom: 22 }}>
              Score up to <strong style={{ color: "#4ade80" }}>1000</strong>. Same 5 courses for everyone — new challenge at midnight.
            </p>
            {stats.gamesPlayed > 0 && (
              <div style={{ display: "flex", gap: 12, marginBottom: 20, justifyContent: "center" }}>
                <div className="mini-stat">
                  <div className="mini-stat-num">{stats.currentStreak}</div>
                  <div className="mini-stat-label">Streak</div>
                </div>
                <div className="mini-stat">
                  <div className="mini-stat-num">{stats.bestScore}</div>
                  <div className="mini-stat-label">Best</div>
                </div>
                <div className="mini-stat">
                  <div className="mini-stat-num">{stats.gamesPlayed}</div>
                  <div className="mini-stat-label">Played</div>
                </div>
              </div>
            )}
            <button className="primary" onClick={beginPlay} style={{ width: "100%" }}>
              Play today's challenge
            </button>
          </div>
        </div>
      )}

      {loaded && screen === "alreadyplayed" && lastResult && (
        <div className="modal-overlay show">
          <div className="modal">
            <div className="logo" style={{ fontSize: 24, marginBottom: 4 }}>
              ⛳ Golf<span className="accent">MapTap</span>
            </div>
            <div style={{ color: "#94a3b8", fontSize: 13, marginBottom: 18 }}>
              You've played today's challenge
            </div>
            <div className="final-total-label">Today's Score</div>
            <div className="final-total">{lastResult.totalScore}<span className="of-max">/{lastResult.maxScore || 1000}</span></div>
            <div style={{ fontSize: 24, marginBottom: 18, letterSpacing: 4 }}>
              {lastResult.rounds.map((r, i) => <span key={i}>{scoreEmoji(r.points, r.maxPoints)}</span>)}
            </div>
            <div className="final-rounds">
              {lastResult.rounds.map((r, i) => (
                <div key={i} className="final-round-row">
                  <span className="name">
                    <span className="tier-dot" style={{ background: TIER_COLORS[r.tier] }}></span>
                    {r.courseName}
                  </span>
                  <span className="pts">{r.points}<span style={{ color: "#475569", fontWeight: 500 }}> / {r.maxPoints}</span></span>
                </div>
              ))}
            </div>
            <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
              <button className="secondary" onClick={() => setShowStats(true)} style={{ flex: 1 }}>Stats</button>
              <button className="primary" onClick={shareScore} style={{ flex: 1 }}>📋 Share</button>
            </div>
            <div style={{ fontSize: 12, color: "#64748b", marginTop: 16 }}>
              Come back tomorrow for new courses.
            </div>
          </div>
        </div>
      )}

      {loaded && screen === "finished" && lastResult && (
        <div className="modal-overlay show">
          <div className="modal">
            <div className="final-total-label">Final Score</div>
            <div className="final-total">{lastResult.totalScore}<span className="of-max">/{lastResult.maxScore}</span></div>
            <div style={{ fontSize: 28, marginBottom: 18, letterSpacing: 4 }}>
              {lastResult.rounds.map((r, i) => <span key={i}>{scoreEmoji(r.points, r.maxPoints)}</span>)}
            </div>
            <div className="final-rounds">
              {lastResult.rounds.map((r, i) => (
                <div key={i} className="final-round-row">
                  <span className="name">
                    <span className="tier-dot" style={{ background: TIER_COLORS[r.tier] }}></span>
                    {r.courseName}
                  </span>
                  <span className="pts">{r.points}<span style={{ color: "#475569", fontWeight: 500 }}> / {r.maxPoints}</span></span>
                </div>
              ))}
            </div>
            <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
              <button className="secondary" onClick={() => setShowStats(true)} style={{ flex: 1 }}>Stats</button>
              <button className="primary" onClick={shareScore} style={{ flex: 1 }}>📋 Share</button>
            </div>
            <div style={{ fontSize: 12, color: "#64748b", marginTop: 16 }}>
              Come back tomorrow for new courses.
            </div>
          </div>
        </div>
      )}

      {showStats && (
        <div className="modal-overlay show" onClick={() => setShowStats(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h2 style={{ marginBottom: 18 }}>Your Stats</h2>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 20 }}>
              <div className="mini-stat large">
                <div className="mini-stat-num">{stats.currentStreak || 0}</div>
                <div className="mini-stat-label">Current Streak</div>
              </div>
              <div className="mini-stat large">
                <div className="mini-stat-num">{stats.longestStreak || 0}</div>
                <div className="mini-stat-label">Best Streak</div>
              </div>
              <div className="mini-stat large">
                <div className="mini-stat-num">{stats.bestScore || 0}</div>
                <div className="mini-stat-label">Best Score</div>
              </div>
              <div className="mini-stat large">
                <div className="mini-stat-num">{stats.gamesPlayed || 0}</div>
                <div className="mini-stat-label">Days Played</div>
              </div>
            </div>
            <button className="primary" onClick={() => setShowStats(false)} style={{ width: "100%" }}>Close</button>
          </div>
        </div>
      )}

      {shareToast && (
        <div className="toast">Score copied to clipboard! Paste it anywhere.</div>
      )}
    </>
  );
}
