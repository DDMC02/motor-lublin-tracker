// Motor Lublin 2026/27 verified fixture & result data (used immediately and as fallback if live API is unavailable)
const FALLBACK_DATA = {
  nextMatch: {
    homeTeam: "Motor Lublin",
    awayTeam: "Widzew Łódź",
    competition: "PKO BP Ekstraklasa • Round 18",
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
let countdownInterval = null;
let audioCtx = null;

// --- Helpers ---

function getInitials(teamName) {
  const words = teamName.split(/\s+/).filter(Boolean);
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

function getMotorOutcome(match) {
  const isHome = match.home.toLowerCase().includes("motor");
  const motorGoals = isHome ? match.homeScore : match.awayScore;
  const oppGoals = isHome ? match.awayScore : match.homeScore;
  if (motorGoals > oppGoals) return "W";
  if (motorGoals < oppGoals) return "L";
  return "D";
}

function formatDateLocal(isoString) {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

function formatTimeLocal(isoString) {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(date);
}

// --- Web Audio API Sound Effects (No external MP3 needed, always works) ---

function ensureAudioContext() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return null;
  if (!audioCtx) {
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume();
  }
  return audioCtx;
}

/**
 * Synthesizes a funny multi-voice "HA-HA-HA-HA!" cartoon/sitcom laugh + playful wah-wah ending.
 */
function playLaughingSoundEffect() {
  const ctx = ensureAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;

  // Create a noise buffer for breathy chuckle texture
  const noiseDuration = 2.4;
  const noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * noiseDuration, ctx.sampleRate);
  const output = noiseBuffer.getChannelData(0);
  for (let i = 0; i < output.length; i++) {
    output[i] = (Math.random() * 2 - 1) * 0.45;
  }

  // Helper to create one rhythmic "HA!" syllable with vocal formants
  function scheduleHa(startTime, basePitch, duration, volume, voicePan = 0) {
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const formant1 = ctx.createBiquadFilter();
    const formant2 = ctx.createBiquadFilter();
    const amp = ctx.createGain();
    const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;

    osc.type = "sawtooth";
    osc2.type = "triangle";

    // Pitch slides slightly down on each "HA!"
    osc.frequency.setValueAtTime(basePitch * 1.12, startTime);
    osc.frequency.exponentialRampToValueAtTime(basePitch * 0.86, startTime + duration);

    osc2.frequency.setValueAtTime(basePitch * 2.02, startTime);
    osc2.frequency.exponentialRampToValueAtTime(basePitch * 1.7, startTime + duration);

    // "Ah" vowel formants (~750Hz and ~1250Hz)
    formant1.type = "bandpass";
    formant1.frequency.setValueAtTime(760, startTime);
    formant1.Q.setValueAtTime(4.2, startTime);

    formant2.type = "bandpass";
    formant2.frequency.setValueAtTime(1280, startTime);
    formant2.Q.setValueAtTime(5.0, startTime);

    // Snappy laughing envelope
    amp.gain.setValueAtTime(0.0001, startTime);
    amp.gain.linearRampToValueAtTime(volume, startTime + 0.025);
    amp.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    // Breathy "H" burst at the front of each "HA"
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = "bandpass";
    noiseFilter.frequency.setValueAtTime(1600, startTime);
    noiseFilter.Q.setValueAtTime(1.8, startTime);
    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.0001, startTime);
    noiseGain.gain.linearRampToValueAtTime(volume * 0.45, startTime + 0.015);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, startTime + duration * 0.65);

    osc.connect(formant1);
    osc2.connect(formant2);
    formant1.connect(amp);
    formant2.connect(amp);
    noise.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(amp);

    if (panner) {
      panner.pan.setValueAtTime(voicePan, startTime);
      amp.connect(panner);
      panner.connect(ctx.destination);
    } else {
      amp.connect(ctx.destination);
    }

    osc.start(startTime);
    osc2.start(startTime);
    noise.start(startTime);

    osc.stop(startTime + duration + 0.03);
    osc2.stop(startTime + duration + 0.03);
    noise.stop(startTime + duration + 0.03);
  }

  // Lead laughing voice: "HA! HA! HA! HA! HA! HA-HA!"
  const leadNotes = [
    { t: 0.00, p: 320, d: 0.16, v: 0.42 },
    { t: 0.19, p: 300, d: 0.16, v: 0.44 },
    { t: 0.38, p: 280, d: 0.16, v: 0.42 },
    { t: 0.57, p: 255, d: 0.16, v: 0.40 },
    { t: 0.78, p: 340, d: 0.14, v: 0.42 },
    { t: 0.94, p: 310, d: 0.15, v: 0.40 },
    { t: 1.12, p: 270, d: 0.17, v: 0.38 },
    { t: 1.32, p: 235, d: 0.22, v: 0.34 },
  ];

  // Second higher cackling voice (crowd chuckle effect)
  const highNotes = [
    { t: 0.08, p: 470, d: 0.14, v: 0.24 },
    { t: 0.25, p: 445, d: 0.14, v: 0.25 },
    { t: 0.43, p: 420, d: 0.15, v: 0.24 },
    { t: 0.62, p: 390, d: 0.15, v: 0.22 },
    { t: 0.85, p: 495, d: 0.13, v: 0.24 },
    { t: 1.01, p: 460, d: 0.14, v: 0.22 },
    { t: 1.20, p: 410, d: 0.18, v: 0.20 },
  ];

  // Third deeper belly laugh voice
  const lowNotes = [
    { t: 0.12, p: 175, d: 0.18, v: 0.30 },
    { t: 0.34, p: 165, d: 0.18, v: 0.30 },
    { t: 0.56, p: 155, d: 0.18, v: 0.28 },
    { t: 0.82, p: 180, d: 0.17, v: 0.28 },
    { t: 1.05, p: 150, d: 0.22, v: 0.25 },
  ];

  leadNotes.forEach((n) => scheduleHa(now + n.t, n.p, n.d, n.v, 0));
  highNotes.forEach((n) => scheduleHa(now + n.t, n.p, n.d, n.v, 0.45));
  lowNotes.forEach((n) => scheduleHa(now + n.t, n.p, n.d, n.v, -0.45));

  // Classic comedic descending "wah-wah" trombone tail at the end
  const tailStart = now + 1.55;
  const tromboneOsc = ctx.createOscillator();
  const tromboneFilter = ctx.createBiquadFilter();
  const tromboneGain = ctx.createGain();

  tromboneOsc.type = "sawtooth";
  tromboneOsc.frequency.setValueAtTime(233.08, tailStart); // Bb3
  tromboneOsc.frequency.setValueAtTime(220.0, tailStart + 0.22); // A3
  tromboneOsc.frequency.exponentialRampToValueAtTime(174.61, tailStart + 0.72); // F3 slide

  tromboneFilter.type = "lowpass";
  tromboneFilter.frequency.setValueAtTime(900, tailStart);
  tromboneFilter.frequency.exponentialRampToValueAtTime(380, tailStart + 0.72);

  tromboneGain.gain.setValueAtTime(0.001, tailStart);
  tromboneGain.gain.linearRampToValueAtTime(0.16, tailStart + 0.04);
  tromboneGain.gain.setValueAtTime(0.14, tailStart + 0.45);
  tromboneGain.gain.exponentialRampToValueAtTime(0.001, tailStart + 0.78);

  tromboneOsc.connect(tromboneFilter);
  tromboneFilter.connect(tromboneGain);
  tromboneGain.connect(ctx.destination);

  tromboneOsc.start(tailStart);
  tromboneOsc.stop(tailStart + 0.82);
}

/**
 * Plays a cheerful fanfare chime when Motor Lublin wins.
 */
function playVictoryChime() {
  const ctx = ensureAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const notes = [523.25, 659.25, 783.99, 1046.5]; // C5 E5 G5 C6
  notes.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    const start = now + i * 0.09;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(0.18, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.48);
  });
}

function spawnLaughingEmojis() {
  const container = document.getElementById("emoji-burst");
  const emojis = ["😂", "🤣", "👹", "🔴", "💀"];
  for (let i = 0; i < 18; i++) {
    const el = document.createElement("span");
    el.className = "floating-emoji";
    el.textContent = emojis[Math.floor(Math.random() * emojis.length)];
    el.style.left = `${5 + Math.random() * 90}%`;
    el.style.animationDelay = `${Math.random() * 0.65}s`;
    el.style.fontSize = `${1.6 + Math.random() * 1.5}rem`;
    container.appendChild(el);
    setTimeout(() => el.remove(), 3400);
  }
}

// --- Rendering ---

function renderNextMatch() {
  const m = appState.nextMatch;
  document.getElementById("next-competition").textContent = m.competition;
  document.getElementById("home-team").textContent = m.homeTeam;
  document.getElementById("away-team").textContent = m.awayTeam;

  const homeCrest = document.getElementById("home-crest");
  const awayCrest = document.getElementById("away-crest");
  homeCrest.textContent = getInitials(m.homeTeam);
  awayCrest.textContent = getInitials(m.awayTeam);

  const motorIsHome = m.homeTeam.toLowerCase().includes("motor");
  homeCrest.className = `crest ${motorIsHome ? "crest-motor" : "crest-opponent"}`;
  awayCrest.className = `crest ${motorIsHome ? "crest-opponent" : "crest-motor"}`;

  document.getElementById("next-date").textContent = formatDateLocal(m.kickoffUtc);
  document.getElementById("next-time").textContent = formatTimeLocal(m.kickoffUtc);
  document.getElementById("next-venue").textContent = m.venue;

  startCountdown(m.kickoffUtc);
}

function startCountdown(kickoffUtc) {
  if (countdownInterval) clearInterval(countdownInterval);

  function tick() {
    const now = Date.now();
    const target = new Date(kickoffUtc).getTime();
    const diff = target - now;

    if (Number.isNaN(target) || diff <= 0) {
      document.getElementById("cd-days").textContent = "00";
      document.getElementById("cd-hours").textContent = "00";
      document.getElementById("cd-mins").textContent = "00";
      document.getElementById("cd-secs").textContent = "00";
      return;
    }

    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
    const mins = Math.floor((diff / (1000 * 60)) % 60);
    const secs = Math.floor((diff / 1000) % 60);

    document.getElementById("cd-days").textContent = String(days).padStart(2, "0");
    document.getElementById("cd-hours").textContent = String(hours).padStart(2, "0");
    document.getElementById("cd-mins").textContent = String(mins).padStart(2, "0");
    document.getElementById("cd-secs").textContent = String(secs).padStart(2, "0");
  }

  tick();
  countdownInterval = setInterval(tick, 1000);
}

function renderLists() {
  const upcomingList = document.getElementById("upcoming-list");
  upcomingList.innerHTML = "";
  appState.upcoming.forEach((f) => {
    const li = document.createElement("li");
    li.className = "fixture-item";
    li.innerHTML = `
      <div class="fixture-teams">
        <span>${f.home} vs ${f.away}</span>
        <span class="fixture-sub">${f.comp}</span>
      </div>
      <span class="badge-date">${formatDateLocal(f.dateUtc)}</span>
    `;
    upcomingList.appendChild(li);
  });

  const recentList = document.getElementById("recent-list");
  recentList.innerHTML = "";
  appState.recent.forEach((r) => {
    const outcome = getMotorOutcome(r);
    const li = document.createElement("li");
    li.className = "fixture-item";
    li.innerHTML = `
      <div class="fixture-teams">
        <span>${r.home} ${r.homeScore}–${r.awayScore} ${r.away}</span>
        <span class="fixture-sub">${r.comp} • ${r.date}</span>
      </div>
      <span class="result-badge badge-${outcome}">${outcome}</span>
    `;
    recentList.appendChild(li);
  });
}

// --- Verdict Button Logic ---

function revealVerdict() {
  const override = document.getElementById("result-override").value;
  const lastMatch = appState.recent[0];
  let didWin = lastMatch ? getMotorOutcome(lastMatch) === "W" : false;
  let scoreText = lastMatch
    ? `Last match: ${lastMatch.home} ${lastMatch.homeScore}–${lastMatch.awayScore} ${lastMatch.away} (${lastMatch.date})`
    : "No recent match found.";

  if (override === "win") {
    didWin = true;
    scoreText = "Simulated win: Motor Lublin 3–1 Opponent";
  } else if (override === "loss") {
    didWin = false;
    scoreText = "Simulated loss: Opponent 3–0 Motor Lublin";
  }

  const card = document.querySelector(".verdict-card");
  const resultBox = document.getElementById("verdict-result");
  const bigText = document.getElementById("verdict-big-text");
  const manUtdBanner = document.getElementById("verdict-manutd");
  const scoreline = document.getElementById("verdict-scoreline");
  const replayBtn = document.getElementById("replay-laugh-btn");

  resultBox.classList.remove("hidden");
  scoreline.textContent = scoreText;

  // Reset animations by cloning/reflowing
  bigText.className = "verdict-big-text";
  void bigText.offsetWidth;

  if (didWin) {
    document.body.classList.remove("mode-no");
    card.classList.remove("state-no");
    card.classList.add("state-yes");
    bigText.textContent = "YES";
    bigText.classList.add("is-yes");
    manUtdBanner.classList.add("hidden");
    replayBtn.classList.add("hidden");
    playVictoryChime();
  } else {
    document.body.classList.add("mode-no");
    card.classList.remove("state-yes");
    card.classList.add("state-no");
    bigText.textContent = "NO";
    bigText.classList.add("is-no");
    manUtdBanner.classList.remove("hidden");
    replayBtn.classList.remove("hidden");
    playLaughingSoundEffect();
    spawnLaughingEmojis();
  }
}

function resetVerdict() {
  const card = document.querySelector(".verdict-card");
  document.body.classList.remove("mode-no");
  card.classList.remove("state-no", "state-yes");
  document.getElementById("verdict-result").classList.add("hidden");
}

// --- Optional Live Sync via TheSportsDB Free Public API ---

async function syncLiveSportsDB() {
  const statusLabel = document.querySelector("#data-status .status-label");
  const prevLabel = statusLabel.textContent;
  statusLabel.textContent = "Syncing live...";

  try {
    const teamRes = await fetch("https://www.thesportsdb.com/api/v1/json/3/searchteams.php?t=Motor%20Lublin");
    if (!teamRes.ok) throw new Error("Team lookup failed");
    const teamJson = await teamRes.json();
    const team = teamJson?.teams?.find((t) => t.strTeam?.toLowerCase().includes("motor lublin"));
    if (!team?.idTeam) throw new Error("Team ID not found");

    const [nextRes, lastRes] = await Promise.all([
      fetch(`https://www.thesportsdb.com/api/v1/json/3/eventsnext.php?id=${team.idTeam}`),
      fetch(`https://www.thesportsdb.com/api/v1/json/3/eventslast.php?id=${team.idTeam}`),
    ]);

    let updated = false;

    if (nextRes.ok) {
      const nextJson = await nextRes.json();
      const events = nextJson?.events;
      if (Array.isArray(events) && events.length > 0) {
        const first = events[0];
        const iso = first.strTimestamp || `${first.dateEvent}T${first.strTime || "16:00:00"}Z`;
        if (new Date(iso).getTime() > Date.now() - 3600 * 1000) {
          appState.nextMatch = {
            homeTeam: first.strHomeTeam,
            awayTeam: first.strAwayTeam,
            competition: `${first.strLeague || "Ekstraklasa"}${first.intRound ? ` • Round ${first.intRound}` : ""}`,
            kickoffUtc: iso.endsWith("Z") ? iso : `${iso}Z`,
            venue: first.strVenue || "Arena Lublin",
          };
          updated = true;
        }
      }
    }

    if (lastRes.ok) {
      const lastJson = await lastRes.json();
      const results = lastJson?.results;
      if (Array.isArray(results) && results.length > 0) {
        const mapped = results
          .filter((r) => r.intHomeScore !== null && r.intAwayScore !== null)
          .map((r) => ({
            home: r.strHomeTeam,
            away: r.strAwayTeam,
            homeScore: Number(r.intHomeScore),
            awayScore: Number(r.intAwayScore),
            date: r.dateEvent,
            comp: r.strLeague || "Ekstraklasa",
          }));
        if (mapped.length > 0) {
          // Only overwrite if the live API data is at least as fresh as our verified schedule
          if (mapped[0].date >= FALLBACK_DATA.recent[0].date) {
            appState.recent = mapped;
            updated = true;
          }
        }
      }
    }

    renderNextMatch();
    renderLists();
    statusLabel.textContent = updated ? "Live API Synced" : "2026/27 Schedule (Up to Date)";
  } catch {
    statusLabel.textContent = prevLabel || "2026/27 Schedule";
  }
}

// --- Boot ---

document.addEventListener("DOMContentLoaded", () => {
  renderNextMatch();
  renderLists();

  document.getElementById("check-win-btn").addEventListener("click", revealVerdict);
  document.getElementById("hide-verdict-btn").addEventListener("click", resetVerdict);
  document.getElementById("replay-laugh-btn").addEventListener("click", () => {
    playLaughingSoundEffect();
    spawnLaughingEmojis();
  });
  document.getElementById("refresh-btn").addEventListener("click", syncLiveSportsDB);
  document.getElementById("result-override").addEventListener("change", () => {
    const resultBox = document.getElementById("verdict-result");
    if (!resultBox.classList.contains("hidden")) {
      revealVerdict();
    }
  });
});
