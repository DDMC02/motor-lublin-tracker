const FALLBACK_DATA = {
  nextMatch: {
    homeTeam: "Motor Lublin",
    awayTeam: "Widzew Łódź",
    competition: "Round 18",
    kickoffUtc: "2026-12-12T16:30:00Z",
    venue: "Arena Lublin",
  },
  upcoming: [
    { home: "Jagiellonia Białystok", away: "Motor Lublin", dateUtc: "2027-01-30T16:30:00Z", comp: "Ekstraklasa" },
    { home: "Motor Lublin", away: "Pogoń Szczecin", dateUtc: "2027-02-06T16:30:00Z", comp: "Ekstraklasa" },
    { home: "GKS Katowice", away: "Motor Lublin", dateUtc: "2027-02-13T16:30:00Z", comp: "Ekstraklasa" },
    { home: "Motor Lublin", away: "Korona Kielce", dateUtc: "2027-02-20T16:30:00Z", comp: "Ekstraklasa" },
    { home: "Piast Gliwice", away: "Motor Lublin", dateUtc: "2027-02-27T16:30:00Z", comp: "Ekstraklasa" },
  ],
  recent: [
    { home: "Motor Lublin", away: "Lech Poznań", homeScore: 2, awayScore: 2, date: "2026-12-05", comp: "Ekstraklasa" },
    { home: "Wisła Kraków", away: "Motor Lublin", homeScore: 1, awayScore: 1, date: "2026-11-28", comp: "Ekstraklasa" },
    { home: "Wieczysta Kraków", away: "Motor Lublin", homeScore: 2, awayScore: 1, date: "2026-11-23", comp: "Ekstraklasa" },
    { home: "Motor Lublin", away: "Wisła Płock", homeScore: 3, awayScore: 2, date: "2026-11-06", comp: "Ekstraklasa" },
    { home: "Cracovia Kraków", away: "Motor Lublin", homeScore: 1, awayScore: 2, date: "2026-10-30", comp: "Ekstraklasa" },
  ],
};

let appState = structuredClone(FALLBACK_DATA);
let countdownTimer = null;
let audioCtx = null;
let simulateWin = false;

// --- Formatting Helpers ---

function getMotorOutcome(match) {
  const isHome = match.home.toLowerCase().includes("motor");
  const motorGoals = isHome ? match.homeScore : match.awayScore;
  const oppGoals = isHome ? match.awayScore : match.homeScore;
  if (motorGoals > oppGoals) return "W";
  if (motorGoals < oppGoals) return "L";
  return "D";
}

function formatShortDate(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(d);
}

function formatCompactDate(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "short",
  }).format(d);
}

function formatKickoffTime(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "--:--";
  return new Intl.DateTimeFormat(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(d);
}

function getTimezoneLabel() {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return tz ? `Times in ${tz}` : "Times in your local timezone";
  } catch {
    return "Times in your local timezone";
  }
}

// --- Mobile-safe Web Audio Engine (iOS Safari + Android Chrome) ---

function unlockAudioContext() {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  if (!audioCtx) {
    audioCtx = new AudioCtx();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume();
  }
  return audioCtx;
}

/**
 * Multi-voice synthesized "HA-HA-HA-HA!" laugh tuned for both desktop and phone speakers.
 */
function playLaughSound() {
  const ctx = unlockAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime + 0.02;

  // Breathy noise buffer for consonant "H" attack
  const noiseBuffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 2.2), ctx.sampleRate);
  const channel = noiseBuffer.getChannelData(0);
  for (let i = 0; i < channel.length; i++) {
    channel[i] = (Math.random() * 2 - 1) * 0.5;
  }

  function syllable(start, pitch, dur, vol, pan = 0) {
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const f1 = ctx.createBiquadFilter();
    const f2 = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc1.type = "sawtooth";
    osc2.type = "triangle";

    osc1.frequency.setValueAtTime(pitch * 1.14, start);
    osc1.frequency.exponentialRampToValueAtTime(pitch * 0.84, start + dur);

    osc2.frequency.setValueAtTime(pitch * 2.04, start);
    osc2.frequency.exponentialRampToValueAtTime(pitch * 1.68, start + dur);

    // Midrange vocal formants so it projects clearly on mobile speakers
    f1.type = "bandpass";
    f1.frequency.setValueAtTime(820, start);
    f1.Q.setValueAtTime(4.0, start);

    f2.type = "bandpass";
    f2.frequency.setValueAtTime(1420, start);
    f2.Q.setValueAtTime(4.8, start);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(vol, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, start + dur);

    // Breathy "H" burst
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    const nf = ctx.createBiquadFilter();
    nf.type = "bandpass";
    nf.frequency.setValueAtTime(1800, start);
    nf.Q.setValueAtTime(1.6, start);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.0001, start);
    ng.gain.linearRampToValueAtTime(vol * 0.42, start + 0.014);
    ng.gain.exponentialRampToValueAtTime(0.001, start + dur * 0.6);

    osc1.connect(f1);
    osc2.connect(f2);
    f1.connect(gain);
    f2.connect(gain);
    noise.connect(nf);
    nf.connect(ng);
    ng.connect(gain);

    if (typeof ctx.createStereoPanner === "function") {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(pan, start);
      gain.connect(panner);
      panner.connect(ctx.destination);
    } else {
      gain.connect(ctx.destination);
    }

    osc1.start(start);
    osc2.start(start);
    noise.start(start);
    osc1.stop(start + dur + 0.03);
    osc2.stop(start + dur + 0.03);
    noise.stop(start + dur + 0.03);
  }

  const lead = [
    { t: 0.00, p: 340, d: 0.15, v: 0.46 },
    { t: 0.18, p: 318, d: 0.15, v: 0.48 },
    { t: 0.36, p: 295, d: 0.15, v: 0.46 },
    { t: 0.54, p: 268, d: 0.16, v: 0.44 },
    { t: 0.74, p: 360, d: 0.14, v: 0.46 },
    { t: 0.90, p: 325, d: 0.14, v: 0.44 },
    { t: 1.07, p: 285, d: 0.16, v: 0.40 },
    { t: 1.26, p: 245, d: 0.21, v: 0.36 },
  ];

  const cackle = [
    { t: 0.07, p: 495, d: 0.13, v: 0.25 },
    { t: 0.24, p: 465, d: 0.13, v: 0.26 },
    { t: 0.42, p: 435, d: 0.14, v: 0.25 },
    { t: 0.60, p: 405, d: 0.14, v: 0.22 },
    { t: 0.82, p: 515, d: 0.13, v: 0.25 },
    { t: 0.98, p: 475, d: 0.14, v: 0.22 },
    { t: 1.16, p: 425, d: 0.17, v: 0.20 },
  ];

  const chuckle = [
    { t: 0.11, p: 210, d: 0.17, v: 0.30 },
    { t: 0.33, p: 198, d: 0.17, v: 0.30 },
    { t: 0.55, p: 186, d: 0.17, v: 0.28 },
    { t: 0.80, p: 215, d: 0.16, v: 0.28 },
    { t: 1.02, p: 180, d: 0.20, v: 0.25 },
  ];

  lead.forEach((n) => syllable(now + n.t, n.p, n.d, n.v, 0));
  cackle.forEach((n) => syllable(now + n.t, n.p, n.d, n.v, 0.4));
  chuckle.forEach((n) => syllable(now + n.t, n.p, n.d, n.v, -0.4));

  // Short comedic sad-trombone tail
  const tail = now + 1.5;
  const tOsc = ctx.createOscillator();
  const tFilter = ctx.createBiquadFilter();
  const tGain = ctx.createGain();
  tOsc.type = "sawtooth";
  tOsc.frequency.setValueAtTime(246.94, tail);
  tOsc.frequency.setValueAtTime(233.08, tail + 0.2);
  tOsc.frequency.exponentialRampToValueAtTime(185.0, tail + 0.68);

  tFilter.type = "lowpass";
  tFilter.frequency.setValueAtTime(1100, tail);
  tFilter.frequency.exponentialRampToValueAtTime(460, tail + 0.68);

  tGain.gain.setValueAtTime(0.001, tail);
  tGain.gain.linearRampToValueAtTime(0.18, tail + 0.03);
  tGain.gain.setValueAtTime(0.15, tail + 0.42);
  tGain.gain.exponentialRampToValueAtTime(0.001, tail + 0.72);

  tOsc.connect(tFilter);
  tFilter.connect(tGain);
  tGain.connect(ctx.destination);
  tOsc.start(tail);
  tOsc.stop(tail + 0.75);
}

function playWinChime() {
  const ctx = unlockAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime + 0.02;
  [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    const start = now + i * 0.085;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(0.18, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.4);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.42);
  });
}

// --- Rendering ---

function renderNextMatch() {
  const m = appState.nextMatch;
  document.getElementById("next-competition").textContent = m.competition;
  document.getElementById("home-team").textContent = m.homeTeam;
  document.getElementById("away-team").textContent = m.awayTeam;

  const motorIsHome = m.homeTeam.toLowerCase().includes("motor");
  document.getElementById("home-dot").className = `kit-dot ${motorIsHome ? "kit-motor" : "kit-opp"}`;
  document.getElementById("away-dot").className = `kit-dot ${motorIsHome ? "kit-opp" : "kit-motor"}`;

  document.getElementById("next-time").textContent = formatKickoffTime(m.kickoffUtc);
  document.getElementById("next-date").textContent = formatShortDate(m.kickoffUtc);
  document.getElementById("next-venue").textContent = m.venue;
  document.getElementById("tz-note").textContent = getTimezoneLabel();

  startCountdown(m.kickoffUtc);
}

function startCountdown(kickoffUtc) {
  if (countdownTimer) clearInterval(countdownTimer);

  function tick() {
    const target = new Date(kickoffUtc).getTime();
    const diff = target - Date.now();
    if (Number.isNaN(target) || diff <= 0) {
      document.getElementById("cd-days").textContent = "00";
      document.getElementById("cd-hours").textContent = "00";
      document.getElementById("cd-mins").textContent = "00";
      document.getElementById("cd-secs").textContent = "00";
      return;
    }

    const days = Math.floor(diff / 86400000);
    const hours = Math.floor((diff / 3600000) % 24);
    const mins = Math.floor((diff / 60000) % 60);
    const secs = Math.floor((diff / 1000) % 60);

    document.getElementById("cd-days").textContent = String(days).padStart(2, "0");
    document.getElementById("cd-hours").textContent = String(hours).padStart(2, "0");
    document.getElementById("cd-mins").textContent = String(mins).padStart(2, "0");
    document.getElementById("cd-secs").textContent = String(secs).padStart(2, "0");
  }

  tick();
  countdownTimer = setInterval(tick, 1000);
}

function renderListsAndForm() {
  // Header form strip (most recent 5)
  const formStrip = document.getElementById("form-strip");
  formStrip.innerHTML = "";
  appState.recent.slice(0, 5).forEach((r) => {
    const res = getMotorOutcome(r);
    const pip = document.createElement("span");
    pip.className = `form-pip pip-${res}`;
    pip.textContent = res;
    pip.title = `${r.home} ${r.homeScore}–${r.awayScore} ${r.away}`;
    formStrip.appendChild(pip);
  });

  // Recent Results
  const recentList = document.getElementById("recent-list");
  recentList.innerHTML = "";
  appState.recent.forEach((r) => {
    const res = getMotorOutcome(r);
    const li = document.createElement("li");
    li.className = "match-row";
    li.innerHTML = `
      <div class="row-main">
        <span class="row-teams">${r.home} vs ${r.away}</span>
        <span class="row-meta">${formatCompactDate(r.date + "T12:00:00Z")} &middot; ${r.comp}</span>
      </div>
      <div class="row-right">
        <span class="score-pill">${r.homeScore}–${r.awayScore}</span>
        <span class="outcome-tag tag-${res}">${res}</span>
      </div>
    `;
    recentList.appendChild(li);
  });

  // Upcoming Fixtures
  const upcomingList = document.getElementById("upcoming-list");
  upcomingList.innerHTML = "";
  appState.upcoming.forEach((f) => {
    const li = document.createElement("li");
    li.className = "match-row";
    li.innerHTML = `
      <div class="row-main">
        <span class="row-teams">${f.home} vs ${f.away}</span>
        <span class="row-meta">${f.comp}</span>
      </div>
      <div class="row-right">
        <span class="date-chip">${formatCompactDate(f.dateUtc)}</span>
      </div>
    `;
    upcomingList.appendChild(li);
  });
}

// --- Verdict Interaction ---

function showVerdict() {
  const last = appState.recent[0];
  const didWin = simulateWin ? true : last ? getMotorOutcome(last) === "W" : false;

  const panel = document.getElementById("verdict-panel");
  const result = document.getElementById("verdict-result");
  const answer = document.getElementById("verdict-answer");
  const manUtd = document.getElementById("manutd-callout");
  const detail = document.getElementById("verdict-detail");
  const replayBtn = document.getElementById("replay-laugh-btn");

  result.classList.remove("hidden");
  panel.classList.remove("is-yes", "is-no");
  void panel.offsetWidth; // restart CSS animation

  if (didWin) {
    panel.classList.add("is-yes");
    answer.textContent = "YES";
    manUtd.classList.add("hidden");
    replayBtn.classList.add("hidden");
    detail.textContent = simulateWin
      ? "Simulated win — Motor Lublin 3–1 Opponent"
      : `${last.home} ${last.homeScore}–${last.awayScore} ${last.away} (${last.date})`;
    playWinChime();
  } else {
    panel.classList.add("is-no");
    answer.textContent = "NO";
    manUtd.classList.remove("hidden");
    replayBtn.classList.remove("hidden");
    detail.textContent = last
      ? `${last.home} ${last.homeScore}–${last.awayScore} ${last.away} · ${formatShortDate(last.date + "T12:00:00Z")}`
      : "No recent win found.";
    playLaughSound();
  }
}

function hideVerdict() {
  const panel = document.getElementById("verdict-panel");
  panel.classList.remove("is-yes", "is-no");
  document.getElementById("verdict-result").classList.add("hidden");
}

// --- Live Sync (TheSportsDB Free Tier) ---

async function syncSchedule() {
  const btn = document.getElementById("sync-btn");
  btn.textContent = "Refreshing...";
  btn.disabled = true;

  try {
    const teamRes = await fetch("https://www.thesportsdb.com/api/v1/json/3/searchteams.php?t=Motor%20Lublin");
    if (!teamRes.ok) throw new Error("Lookup failed");
    const teamJson = await teamRes.json();
    const team = teamJson?.teams?.find((t) => t.strTeam?.toLowerCase().includes("motor lublin"));
    if (!team?.idTeam) throw new Error("Team not found");

    const [nextRes, lastRes] = await Promise.all([
      fetch(`https://www.thesportsdb.com/api/v1/json/3/eventsnext.php?id=${team.idTeam}`),
      fetch(`https://www.thesportsdb.com/api/v1/json/3/eventslast.php?id=${team.idTeam}`),
    ]);

    if (nextRes.ok) {
      const nextJson = await nextRes.json();
      const first = nextJson?.events?.[0];
      if (first) {
        const iso = first.strTimestamp || `${first.dateEvent}T${first.strTime || "16:00:00"}Z`;
        if (new Date(iso).getTime() > Date.now() - 3600000) {
          appState.nextMatch = {
            homeTeam: first.strHomeTeam,
            awayTeam: first.strAwayTeam,
            competition: first.intRound ? `Round ${first.intRound}` : first.strLeague || "Ekstraklasa",
            kickoffUtc: iso.endsWith("Z") ? iso : `${iso}Z`,
            venue: first.strVenue || "Arena Lublin",
          };
        }
      }
    }

    if (lastRes.ok) {
      const lastJson = await lastRes.json();
      const mapped = (lastJson?.results || [])
        .filter((r) => r.intHomeScore !== null && r.intAwayScore !== null)
        .map((r) => ({
          home: r.strHomeTeam,
          away: r.strAwayTeam,
          homeScore: Number(r.intHomeScore),
          awayScore: Number(r.intAwayScore),
          date: r.dateEvent,
          comp: r.strLeague || "Ekstraklasa",
        }));
      if (mapped.length > 0 && mapped[0].date >= FALLBACK_DATA.recent[0].date) {
        appState.recent = mapped;
      }
    }

    renderNextMatch();
    renderListsAndForm();
    btn.textContent = "Up to date";
  } catch {
    btn.textContent = "Refresh schedule";
  } finally {
    btn.disabled = false;
    setTimeout(() => {
      btn.textContent = "Refresh schedule";
    }, 2200);
  }
}

// --- Boot ---

document.addEventListener("DOMContentLoaded", () => {
  renderNextMatch();
  renderListsAndForm();

  document.getElementById("check-win-btn").addEventListener("click", showVerdict);
  document.getElementById("reset-verdict-btn").addEventListener("click", hideVerdict);
  document.getElementById("replay-laugh-btn").addEventListener("click", playLaughSound);
  document.getElementById("sync-btn").addEventListener("click", syncSchedule);

  const simBtn = document.getElementById("toggle-sim-btn");
  simBtn.addEventListener("click", () => {
    simulateWin = !simulateWin;
    simBtn.textContent = simulateWin ? "Back to real result" : "Test YES state";
    showVerdict();
  });

  // Mobile tabs
  document.querySelectorAll(".tab-btn").forEach((tab) => {
    tab.addEventListener("click", () => {
      const target = tab.dataset.tab;
      document.querySelectorAll(".tab-btn").forEach((b) => {
        const active = b.dataset.tab === target;
        b.classList.toggle("active", active);
        b.setAttribute("aria-selected", String(active));
      });
      document.querySelectorAll(".table-panel").forEach((p) => {
        p.classList.toggle("active", p.dataset.panel === target);
      });
    });
  });
});
