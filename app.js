// Inline fallback data if data.json cannot be fetched (e.g., opened via file://)
const FALLBACK_DATA = {
  nextMatch: {
    homeTeam: "Motor Lublin",
    awayTeam: "Widzew Łódź",
    competition: "Round 18",
    comp: "PKO BP Ekstraklasa",
    kickoffUtc: "2026-12-12T16:30:00Z",
    venue: "Arena Lublin",
    city: "Lublin",
    note: "Final Ekstraklasa fixture of 2026 before the winter break. Motor will look to snap a three-match winless run at home.",
    h2h: [
      { date: "2026-07-26", home: "Widzew Łódź", away: "Motor Lublin", score: "2–2" },
      { date: "2026-04-26", home: "Widzew Łódź", away: "Motor Lublin", score: "2–0" },
      { date: "2025-10-24", home: "Motor Lublin", away: "Widzew Łódź", score: "3–0" },
      { date: "2025-04-19", home: "Widzew Łódź", away: "Motor Lublin", score: "1–2" },
    ],
  },
  upcoming: [],
  recent: [],
  standings: [],
  manUtd: {
    league: "Premier League",
    nextMatch: {
      home: "Crystal Palace",
      away: "Manchester United",
      kickoffUtc: "2026-12-13T19:00:00Z",
      venue: "Selhurst Park, London",
      comp: "Premier League",
      broadcast: "TNT Sports",
    },
    lastMatch: {
      home: "Manchester United",
      away: "Coventry City",
      homeScore: 3,
      awayScore: 1,
      date: "2026-12-05",
      comp: "Premier League",
    },
    lastWinDate: "2026-12-05",
    form: ["W", "L", "L", "L", "D"],
    majorTrophies: 68,
    europeanCups: 3,
    stadium: "Old Trafford",
    capacity: "74,310",
  },
  motorClub: {
    majorTrophies: 0,
    europeanCups: 0,
    stadium: "Arena Lublin",
    capacity: "15,247",
  },
};

let appState = structuredClone(FALLBACK_DATA);
let countdownTimer = null;
let audioCtx = null;

// --- Formatting & Logic Helpers ---

function getMotorOutcome(match) {
  const isHome = match.home.toLowerCase().includes("motor");
  const motorGoals = isHome ? match.homeScore : match.awayScore;
  const oppGoals = isHome ? match.awayScore : match.homeScore;
  if (motorGoals > oppGoals) return "W";
  if (motorGoals < oppGoals) return "L";
  return "D";
}

function getDaysSince(dateStr) {
  if (!dateStr) return null;
  const then = new Date(dateStr + "T12:00:00Z").getTime();
  if (Number.isNaN(then)) return null;
  const diffDays = Math.max(0, Math.floor((Date.now() - then) / 86400000));
  return diffDays;
}

function getLastMotorWin() {
  return (appState.recent || []).find((m) => getMotorOutcome(m) === "W") || null;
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

function formatFullDate(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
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

function formatDaysUntil(iso) {
  const diff = new Date(iso).getTime() - Date.now();
  if (Number.isNaN(diff) || diff <= 0) return "Matchday";
  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff / 3600000) % 24);
  if (days === 0) return `In ${hours}h`;
  return `In ${days}d ${hours}h`;
}

function getTimezoneLabel() {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return tz ? `Times in ${tz}` : "Times in your local timezone";
  } catch {
    return "Times in your local timezone";
  }
}

function escapeHtml(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

// --- Web Audio Engine with Sound Modes + Mute ---

function getSoundMode() {
  return document.getElementById("sound-mode")?.value || "laugh";
}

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

function playSadTrombone(ctx, startOffset = 0) {
  const start = ctx.currentTime + 0.02 + startOffset;
  const notes = [
    { f: 293.66, t: 0.0, d: 0.28 },
    { f: 277.18, t: 0.30, d: 0.28 },
    { f: 261.63, t: 0.60, d: 0.28 },
    { f: 246.94, t: 0.90, d: 0.85, slideTo: 215.0 },
  ];

  notes.forEach((n) => {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(n.f, start + n.t);
    if (n.slideTo) {
      osc.frequency.exponentialRampToValueAtTime(n.slideTo, start + n.t + n.d);
    }

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(1150, start + n.t);
    filter.frequency.exponentialRampToValueAtTime(480, start + n.t + n.d);

    gain.gain.setValueAtTime(0.001, start + n.t);
    gain.gain.linearRampToValueAtTime(0.22, start + n.t + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, start + n.t + n.d);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start + n.t);
    osc.stop(start + n.t + n.d + 0.03);
  });
}

function playLaughSound() {
  const mode = getSoundMode();
  if (mode === "mute") return;

  const ctx = unlockAudioContext();
  if (!ctx) return;

  if (mode === "trombone") {
    playSadTrombone(ctx, 0);
    return;
  }

  const now = ctx.currentTime + 0.02;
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

    f1.type = "bandpass";
    f1.frequency.setValueAtTime(820, start);
    f1.Q.setValueAtTime(4.0, start);

    f2.type = "bandpass";
    f2.frequency.setValueAtTime(1420, start);
    f2.Q.setValueAtTime(4.8, start);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(vol, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, start + dur);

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

  const speed = mode === "cackle" ? 0.82 : 1.0;
  const pitchBoost = mode === "cackle" ? 1.22 : 1.0;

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
    { t: 0.07, p: 495, d: 0.13, v: 0.27 },
    { t: 0.24, p: 465, d: 0.13, v: 0.28 },
    { t: 0.42, p: 435, d: 0.14, v: 0.27 },
    { t: 0.60, p: 405, d: 0.14, v: 0.24 },
    { t: 0.82, p: 515, d: 0.13, v: 0.27 },
    { t: 0.98, p: 475, d: 0.14, v: 0.24 },
    { t: 1.16, p: 425, d: 0.17, v: 0.22 },
  ];

  const chuckle = [
    { t: 0.11, p: 210, d: 0.17, v: 0.30 },
    { t: 0.33, p: 198, d: 0.17, v: 0.30 },
    { t: 0.55, p: 186, d: 0.17, v: 0.28 },
    { t: 0.80, p: 215, d: 0.16, v: 0.28 },
    { t: 1.02, p: 180, d: 0.20, v: 0.25 },
  ];

  lead.forEach((n) => syllable(now + n.t * speed, n.p * pitchBoost, n.d * speed, n.v, 0));
  cackle.forEach((n) => syllable(now + n.t * speed, n.p * pitchBoost, n.d * speed, n.v, 0.45));
  chuckle.forEach((n) => syllable(now + n.t * speed, n.p * pitchBoost, n.d * speed, n.v, -0.45));

  if (mode === "laugh") {
    playSadTrombone(ctx, 1.48);
  }
}

function playWinChime() {
  if (getSoundMode() === "mute") return;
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

// --- Calendar (.ics) Export ---

function downloadCalendarInvite(fixture) {
  const start = new Date(fixture.dateUtc || fixture.kickoffUtc);
  if (Number.isNaN(start.getTime())) return;
  const end = new Date(start.getTime() + 2 * 60 * 60 * 1000);
  const fmtIcs = (d) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");

  const home = fixture.home || fixture.homeTeam;
  const away = fixture.away || fixture.awayTeam;
  const venue = fixture.city ? `${fixture.venue}, ${fixture.city}` : fixture.venue || "TBD";

  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Motor Lublin vs Man Utd Tracker//EN",
    "BEGIN:VEVENT",
    `DTSTART:${fmtIcs(start)}`,
    `DTEND:${fmtIcs(end)}`,
    `SUMMARY:${home} vs ${away}`,
    `LOCATION:${venue}`,
    `DESCRIPTION:${fixture.comp || "Football Match"} ${fixture.round || fixture.competition || ""}`.trim(),
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");

  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${home.toLowerCase().replace(/\s+/g, "-")}-vs-${away.toLowerCase().replace(/\s+/g, "-")}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

// --- Match Detail Drawer / Modal + Swipe-Down to Dismiss ---

function openModal(kickerText, bodyHtml) {
  const modal = document.getElementById("match-modal");
  const sheet = document.getElementById("modal-sheet");
  sheet.style.transform = "";
  sheet.style.transition = "";

  document.getElementById("modal-kicker").textContent = kickerText;
  const body = document.getElementById("modal-body");
  body.innerHTML = bodyHtml;
  body.scrollTop = 0;

  modal.classList.remove("hidden");
  document.body.classList.add("modal-open");
  document.getElementById("modal-close-btn").focus();
}

function closeModal() {
  const modal = document.getElementById("match-modal");
  const sheet = document.getElementById("modal-sheet");
  sheet.style.transform = "";
  sheet.style.transition = "";
  modal.classList.add("hidden");
  document.body.classList.remove("modal-open");
}

function attachSwipeToDismiss() {
  const sheet = document.getElementById("modal-sheet");
  const body = document.getElementById("modal-body");
  let startY = 0;
  let deltaY = 0;
  let dragging = false;

  sheet.addEventListener("touchstart", (e) => {
    if (window.innerWidth > 680) return;
    if (body.scrollTop > 0) return;
    startY = e.touches[0].clientY;
    deltaY = 0;
    dragging = true;
    sheet.style.transition = "none";
  }, { passive: true });

  sheet.addEventListener("touchmove", (e) => {
    if (!dragging) return;
    const currentY = e.touches[0].clientY;
    deltaY = currentY - startY;
    if (deltaY > 0) {
      sheet.style.transform = `translateY(${deltaY}px)`;
    }
  }, { passive: true });

  sheet.addEventListener("touchend", () => {
    if (!dragging) return;
    dragging = false;
    sheet.style.transition = "transform 0.2s ease-out";
    if (deltaY > 90) {
      sheet.style.transform = "translateY(100%)";
      setTimeout(closeModal, 180);
    } else {
      sheet.style.transform = "translateY(0)";
    }
  });
}

function openResultDetails(match) {
  const motorIsHome = match.home.toLowerCase().includes("motor");
  const homeBarClass = motorIsHome ? "bar-motor" : "bar-opp";
  const awayBarClass = motorIsHome ? "bar-opp" : "bar-motor";

  let goalsHtml = "";
  if (match.goals && (match.goals.home?.length || match.goals.away?.length)) {
    const homeGoals = (match.goals.home || [])
      .map((g) => `<li>${escapeHtml(g.player)} <span class="goal-min">${escapeHtml(g.min)}</span></li>`)
      .join("");
    const awayGoals = (match.goals.away || [])
      .map((g) => `<li><span class="goal-min">${escapeHtml(g.min)}</span> ${escapeHtml(g.player)}</li>`)
      .join("");

    goalsHtml = `
      <div>
        <h3 class="modal-section-title">Goals</h3>
        <div class="goals-grid">
          <ul class="goals-col is-home">${homeGoals || '<li class="goal-min">—</li>'}</ul>
          <ul class="goals-col">${awayGoals || '<li class="goal-min">—</li>'}</ul>
        </div>
      </div>
    `;
  }

  let statsHtml = "";
  if (Array.isArray(match.stats) && match.stats.length > 0) {
    const rows = match.stats
      .map((s) => {
        const suffix = s.suffix || "";
        const hVal = Number(s.home);
        const aVal = Number(s.away);
        const total = hVal + aVal;
        const hPct = total > 0 ? Math.round((hVal / total) * 100) : 0;
        const aPct = total > 0 ? Math.round((aVal / total) * 100) : 0;

        return `
          <div class="stat-row">
            <div class="stat-values">
              <span class="stat-num">${escapeHtml(s.home)}${suffix}</span>
              <span class="stat-label">${escapeHtml(s.label)}</span>
              <span class="stat-num is-right">${escapeHtml(s.away)}${suffix}</span>
            </div>
            <div class="stat-bars">
              <div class="bar-track is-left">
                <div class="bar-fill ${homeBarClass}" style="width: ${hPct}%"></div>
              </div>
              <div class="bar-track">
                <div class="bar-fill ${awayBarClass}" style="width: ${aPct}%"></div>
              </div>
            </div>
          </div>
        `;
      })
      .join("");

    statsHtml = `
      <div>
        <h3 class="modal-section-title">Match Stats</h3>
        <div class="stats-list">${rows}</div>
      </div>
    `;
  } else {
    statsHtml = `<p class="preview-note">Detailed match statistics are not available for this fixture yet.</p>`;
  }

  const kicker = `${match.comp}${match.round ? ` · ${match.round}` : ""}`;
  const html = `
    <div class="modal-scoreboard">
      <div class="modal-team is-home">
        <span class="kit-dot ${motorIsHome ? "kit-motor" : "kit-opp"}"></span>
        <span class="modal-team-name" id="modal-title">${escapeHtml(match.home)}</span>
      </div>
      <div class="modal-score-box">
        <span class="modal-score-val">${match.homeScore}–${match.awayScore}</span>
        <span class="modal-score-status">Full Time</span>
      </div>
      <div class="modal-team is-away">
        <span class="kit-dot ${motorIsHome ? "kit-opp" : "kit-motor"}"></span>
        <span class="modal-team-name">${escapeHtml(match.away)}</span>
      </div>
    </div>
    <p class="modal-subline">${escapeHtml(formatFullDate(match.date + "T12:00:00Z"))}${match.venue ? ` · ${escapeHtml(match.venue)}` : ""}</p>
    ${goalsHtml}
    ${statsHtml}
  `;

  openModal(kicker, html);
}

function openUpcomingDetails(fixture) {
  const home = fixture.home || fixture.homeTeam;
  const away = fixture.away || fixture.awayTeam;
  const iso = fixture.dateUtc || fixture.kickoffUtc;
  const homeIsMotor = home.toLowerCase().includes("motor");
  const awayIsMotor = away.toLowerCase().includes("motor");
  const homeIsUtd = home.toLowerCase().includes("manchester united");
  const awayIsUtd = away.toLowerCase().includes("manchester united");

  const homeDot = homeIsMotor ? "kit-motor" : homeIsUtd ? "kit-utd" : "kit-opp";
  const awayDot = awayIsMotor ? "kit-motor" : awayIsUtd ? "kit-utd" : "kit-opp";
  const roundLabel = fixture.round || fixture.competition || fixture.comp || "Fixture";
  const venueDisplay = fixture.city ? `${fixture.venue}, ${fixture.city}` : fixture.venue || "TBD";

  let h2hHtml = "";
  if (Array.isArray(fixture.h2h) && fixture.h2h.length > 0) {
    const items = fixture.h2h
      .map(
        (m) => `
        <li class="h2h-item">
          <span>${escapeHtml(m.home)} vs ${escapeHtml(m.away)} <span class="goal-min">(${escapeHtml(formatCompactDate(m.date + "T12:00:00Z"))})</span></span>
          <span class="h2h-score">${escapeHtml(m.score)}</span>
        </li>`
      )
      .join("");
    h2hHtml = `
      <div>
        <h3 class="modal-section-title">Recent Head-to-Head</h3>
        <ul class="h2h-list">${items}</ul>
      </div>
    `;
  }

  const html = `
    <div class="modal-scoreboard">
      <div class="modal-team is-home">
        <span class="kit-dot ${homeDot}"></span>
        <span class="modal-team-name" id="modal-title">${escapeHtml(home)}</span>
      </div>
      <div class="modal-score-box">
        <span class="modal-score-val">${escapeHtml(formatKickoffTime(iso))}</span>
        <span class="modal-score-status">${escapeHtml(formatDaysUntil(iso))}</span>
      </div>
      <div class="modal-team is-away">
        <span class="kit-dot ${awayDot}"></span>
        <span class="modal-team-name">${escapeHtml(away)}</span>
      </div>
    </div>

    <div class="info-grid">
      <div class="info-cell span-2">
        <span class="info-label">Date &amp; Kickoff</span>
        <span class="info-val">${escapeHtml(formatFullDate(iso))} · ${escapeHtml(formatKickoffTime(iso))}</span>
      </div>
      <div class="info-cell span-2">
        <span class="info-label">Stadium</span>
        <span class="info-val">${escapeHtml(venueDisplay)}</span>
      </div>
      <div class="info-cell">
        <span class="info-label">Competition</span>
        <span class="info-val">${escapeHtml(fixture.comp || "PKO BP Ekstraklasa")}</span>
      </div>
      <div class="info-cell">
        <span class="info-label">${fixture.broadcast ? "TV Broadcast" : "Venue Role"}</span>
        <span class="info-val">${escapeHtml(fixture.broadcast || (homeIsMotor || homeIsUtd ? "Home" : "Away"))}</span>
      </div>
    </div>

    ${h2hHtml}
    ${fixture.note ? `<p class="preview-note">${escapeHtml(fixture.note)}</p>` : ""}

    <button id="modal-calendar-btn" class="calendar-btn" type="button">
      Add to Calendar (.ics)
    </button>
  `;

  openModal(`Fixture Preview · ${roundLabel}`, html);

  const calBtn = document.getElementById("modal-calendar-btn");
  if (calBtn) {
    calBtn.addEventListener("click", () => downloadCalendarInvite(fixture));
  }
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

function renderComparison() {
  const motorLast = appState.recent[0];
  const motorLastWin = getLastMotorWin();
  const motorDays = motorLastWin ? getDaysSince(motorLastWin.date) : null;
  const motorForm = appState.recent.slice(0, 5).map(getMotorOutcome);

  const utd = appState.manUtd;
  const utdDays = getDaysSince(utd.lastWinDate);
  const motorClub = appState.motorClub || { majorTrophies: 0, europeanCups: 0, stadium: "Arena Lublin", capacity: "15,247" };

  const motorLastScore = motorLast
    ? `${motorLast.homeScore}–${motorLast.awayScore} vs ${motorLast.home.includes("Motor") ? motorLast.away : motorLast.home}`
    : "—";
  const utdLastScore = utd.lastMatch
    ? `${utd.lastMatch.homeScore}–${utd.lastMatch.awayScore} vs ${utd.lastMatch.home.includes("Manchester") ? utd.lastMatch.away : utd.lastMatch.home}`
    : "—";

  const motorNextOpp = appState.nextMatch.homeTeam.includes("Motor")
    ? appState.nextMatch.awayTeam
    : appState.nextMatch.homeTeam;
  const utdNextOpp = utd.nextMatch.home.includes("Manchester")
    ? utd.nextMatch.away
    : utd.nextMatch.home;

  const formPips = (arr) =>
    `<span class="compare-mini-form">${arr.map((r) => `<span class="mini-pip pip-${r}">${r}</span>`).join("")}</span>`;

  const container = document.getElementById("compare-rows");
  container.innerHTML = `
    <div class="compare-row">
      <div class="compare-val">${escapeHtml(motorLastScore)}</div>
      <div class="compare-label">Last Match</div>
      <div class="compare-val is-right is-winner">${escapeHtml(utdLastScore)}</div>
    </div>
    <div class="compare-row">
      <div class="compare-val">${motorDays !== null ? `${motorDays} days` : "—"}</div>
      <div class="compare-label">Days Since Win</div>
      <div class="compare-val is-right is-winner">${utdDays !== null ? `${utdDays} days` : "—"}</div>
    </div>
    <div class="compare-row">
      <div class="compare-val">${formPips(motorForm)}</div>
      <div class="compare-label">Last 5 Form</div>
      <div class="compare-val is-right">${formPips(utd.form || [])}</div>
    </div>
    <div class="compare-row">
      <div class="compare-val">
        <button type="button" class="compare-link-btn" id="cmp-motor-next">
          ${escapeHtml(motorNextOpp)} · ${escapeHtml(formatCompactDate(appState.nextMatch.kickoffUtc))}
        </button>
      </div>
      <div class="compare-label">Next Match</div>
      <div class="compare-val is-right">
        <button type="button" class="compare-link-btn" id="cmp-utd-next">
          ${escapeHtml(utdNextOpp)} · ${escapeHtml(formatCompactDate(utd.nextMatch.kickoffUtc))}
        </button>
      </div>
    </div>
    <div class="compare-row">
      <div class="compare-val">${motorClub.majorTrophies}</div>
      <div class="compare-label">Major Trophies</div>
      <div class="compare-val is-right is-winner">${utd.majorTrophies}</div>
    </div>
    <div class="compare-row">
      <div class="compare-val">${motorClub.europeanCups}</div>
      <div class="compare-label">European Cups</div>
      <div class="compare-val is-right is-winner">${utd.europeanCups}</div>
    </div>
    <div class="compare-row">
      <div class="compare-val">${escapeHtml(motorClub.capacity)}</div>
      <div class="compare-label">Stadium Cap.</div>
      <div class="compare-val is-right is-winner">${escapeHtml(utd.capacity)}</div>
    </div>
  `;

  document.getElementById("cmp-motor-next")?.addEventListener("click", () => openUpcomingDetails(appState.nextMatch));
  document.getElementById("cmp-utd-next")?.addEventListener("click", () => openUpcomingDetails(utd.nextMatch));

  const trophyGap = utd.majorTrophies - motorClub.majorTrophies;
  document.getElementById("compare-footer").textContent =
    `Verdict: Manchester United clear by ${trophyGap} major trophies${motorDays !== null && utdDays !== null && utdDays < motorDays ? ` and won ${motorDays - utdDays} days more recently.` : "."}`;
}

function renderListsAndTable() {
  // Header form strip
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

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "match-row-btn";
    btn.setAttribute("aria-label", `View match stats for ${r.home} ${r.homeScore}-${r.awayScore} ${r.away}`);
    btn.innerHTML = `
      <div class="row-main">
        <span class="row-teams">${escapeHtml(r.home)} vs ${escapeHtml(r.away)}</span>
        <span class="row-meta">${escapeHtml(formatCompactDate(r.date + "T12:00:00Z"))} &middot; ${escapeHtml(r.comp)}</span>
      </div>
      <div class="row-right">
        <span class="score-pill">${r.homeScore}–${r.awayScore}</span>
        <span class="outcome-tag tag-${res}">${res}</span>
        <span class="row-chevron" aria-hidden="true">&rsaquo;</span>
      </div>
    `;
    btn.addEventListener("click", () => openResultDetails(r));
    li.appendChild(btn);
    recentList.appendChild(li);
  });

  // Upcoming Fixtures
  const upcomingList = document.getElementById("upcoming-list");
  upcomingList.innerHTML = "";
  appState.upcoming.forEach((f) => {
    const li = document.createElement("li");
    li.className = "match-row";

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "match-row-btn";
    btn.setAttribute("aria-label", `View fixture details for ${f.home} vs ${f.away}`);
    btn.innerHTML = `
      <div class="row-main">
        <span class="row-teams">${escapeHtml(f.home)} vs ${escapeHtml(f.away)}</span>
        <span class="row-meta">${escapeHtml(f.round ? `${f.comp} · ${f.round}` : f.comp)}</span>
      </div>
      <div class="row-right">
        <span class="date-chip">${escapeHtml(formatCompactDate(f.dateUtc))}</span>
        <span class="row-chevron" aria-hidden="true">&rsaquo;</span>
      </div>
    `;
    btn.addEventListener("click", () => openUpcomingDetails(f));
    li.appendChild(btn);
    upcomingList.appendChild(li);
  });

  // Ekstraklasa Standings Table
  const tbody = document.getElementById("standings-body");
  tbody.innerHTML = "";
  let prevPos = 0;
  (appState.standings || []).forEach((row) => {
    if (prevPos > 0 && row.pos > prevPos + 1) {
      const gap = document.createElement("tr");
      gap.className = "is-gap-row";
      gap.innerHTML = `<td colspan="5">&bull; &bull; &bull;</td>`;
      tbody.appendChild(gap);
    }
    prevPos = row.pos;

    const tr = document.createElement("tr");
    if (row.isMotor) tr.className = "is-motor-row";
    tr.innerHTML = `
      <td class="col-pos">${row.pos}</td>
      <td class="col-team">${row.zone === "europe" ? '<span class="zone-dot" title="European qualification"></span>' : ""}${escapeHtml(row.team)}</td>
      <td class="col-num">${row.played}</td>
      <td class="col-num">${escapeHtml(row.gd)}</td>
      <td class="col-pts">${row.pts}</td>
    `;
    tbody.appendChild(tr);
  });
}

// --- Verdict Interaction ---

function showVerdict() {
  const last = appState.recent[0];
  const didWin = last ? getMotorOutcome(last) === "W" : false;

  const panel = document.getElementById("verdict-panel");
  const result = document.getElementById("verdict-result");
  const answer = document.getElementById("verdict-answer");
  const manUtd = document.getElementById("manutd-callout");
  const drought = document.getElementById("drought-pill");
  const detail = document.getElementById("verdict-detail");
  const replayBtn = document.getElementById("replay-laugh-btn");

  result.classList.remove("hidden");
  panel.classList.remove("is-yes", "is-no");
  void panel.offsetWidth;

  if (didWin) {
    panel.classList.add("is-yes");
    answer.textContent = "YES";
    manUtd.textContent = "Manchester United is still better";
    manUtd.classList.remove("hidden");
    drought.classList.add("hidden");
    replayBtn.classList.add("hidden");
    detail.textContent = `${last.home} ${last.homeScore}–${last.awayScore} ${last.away} · ${formatShortDate(last.date + "T12:00:00Z")}`;
    playWinChime();
  } else {
    panel.classList.add("is-no");
    answer.textContent = "NO";
    manUtd.textContent = "Manchester United better";
    manUtd.classList.remove("hidden");
    replayBtn.classList.remove("hidden");

    const lastWin = getLastMotorWin();
    const days = lastWin ? getDaysSince(lastWin.date) : null;
    if (days !== null) {
      const opp = lastWin.home.includes("Motor") ? lastWin.away : lastWin.home;
      drought.textContent = `${days} days since Motor Lublin last won (${formatCompactDate(lastWin.date + "T12:00:00Z")} vs ${opp})`;
      drought.classList.remove("hidden");
    } else {
      drought.classList.add("hidden");
    }

    detail.textContent = last
      ? `${last.home} ${last.homeScore}–${last.awayScore} ${last.away} · ${formatShortDate(last.date + "T12:00:00Z")}`
      : "No recent win found.";

    if (typeof navigator.vibrate === "function") {
      navigator.vibrate([45, 30, 45]);
    }
    playLaughSound();
  }
}

function hideVerdict() {
  const panel = document.getElementById("verdict-panel");
  panel.classList.remove("is-yes", "is-no");
  document.getElementById("verdict-result").classList.add("hidden");
}

// --- Data Loading & Live Sync ---

async function loadInitialData() {
  try {
    const res = await fetch("./data.json", { cache: "no-cache" });
    if (res.ok) {
      const json = await res.json();
      if (json && json.nextMatch) {
        appState = json;
      }
    }
  } catch {
    // Keep FALLBACK_DATA when opened offline or via file://
  }

  renderNextMatch();
  renderComparison();
  renderListsAndTable();
}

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
            ...appState.nextMatch,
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
          venue: r.strVenue || "",
        }));
      const latestLocal = appState.recent?.[0]?.date || "";
      if (mapped.length > 0 && mapped[0].date > latestLocal) {
        appState.recent = mapped;
      }
    }

    renderNextMatch();
    renderComparison();
    renderListsAndTable();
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
  // Restore preferred sound mode
  const soundSelect = document.getElementById("sound-mode");
  try {
    const saved = localStorage.getItem("motor_sound_mode");
    if (saved && soundSelect) soundSelect.value = saved;
  } catch {
    // ignore storage errors
  }
  soundSelect?.addEventListener("change", () => {
    try {
      localStorage.setItem("motor_sound_mode", soundSelect.value);
    } catch {
      // ignore
    }
  });

  loadInitialData();

  document.getElementById("next-match-trigger").addEventListener("click", () => {
    openUpcomingDetails(appState.nextMatch);
  });
  document.getElementById("check-win-btn").addEventListener("click", showVerdict);
  document.getElementById("reset-verdict-btn").addEventListener("click", hideVerdict);
  document.getElementById("replay-laugh-btn").addEventListener("click", playLaughSound);
  document.getElementById("sync-btn").addEventListener("click", syncSchedule);

  // Modal dismiss handlers + swipe-down on mobile
  document.getElementById("modal-close-btn").addEventListener("click", closeModal);
  document.getElementById("match-modal").addEventListener("click", (e) => {
    if (e.target.id === "match-modal") closeModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeModal();
  });
  attachSwipeToDismiss();

  // Mobile 3-way tabs (Results / Upcoming / Table)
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
