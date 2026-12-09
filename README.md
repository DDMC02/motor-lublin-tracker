# Motor Lublin Match Tracker

A lightweight web app that tracks **Motor Lublin's** next Ekstraklasa match with a live countdown, upcoming fixtures, recent results, and a **"Did Motor win their last match?"** verdict button.

## Features

- **Next Match & Live Countdown**: Shows Motor Lublin's next fixture with automatic local timezone conversion and a ticking countdown.
- **Did Motor Win Their Last Match?**:
  - Displays **YES** with a victory chime when Motor Lublin won their last match.
  - Displays a giant **NO**, plays synthesized Web Audio laughing sound effects, shows a **"Manchester United better"** banner, and launches floating emojis when they didn't win.
- **Live API Sync + Fallback**: Can sync from TheSportsDB free API while shipping with verified 2026/27 schedule data.
- **Preview Mode**: Switch between the actual result, a simulated win, or a simulated loss from the footer.

## Running Locally

```bash
python3 -m http.server 8765
```

Then open `http://127.0.0.1:8765/` in your browser.
