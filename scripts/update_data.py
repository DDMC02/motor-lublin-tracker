#!/usr/bin/env python3
"""
Fetches latest Motor Lublin and Manchester United fixtures/results from TheSportsDB
free public API and updates data.json only when newer matches are available.
Uses Python standard library only.
"""
import json
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

DATA_PATH = Path(__file__).resolve().parent.parent / "data.json"
BASE = "https://www.thesportsdb.com/api/v1/json/3"


def fetch_json(url: str) -> dict:
    req = urllib.request.Request(url, headers={"User-Agent": "motor-lublin-tracker/1.0"})
    with urllib.request.urlopen(req, timeout=15) as resp:
        return json.loads(resp.read().decode("utf-8"))


def find_team_id(name: str) -> str | None:
    q = urllib.parse.quote(name)
    data = fetch_json(f"{BASE}/searchteams.php?t={q}")
    for team in data.get("teams") or []:
        if name.lower() in (team.get("strTeam") or "").lower():
            return team.get("idTeam")
    return None


def main() -> None:
    data = json.loads(DATA_PATH.read_text(encoding="utf-8"))
    now = datetime.now(timezone.utc)
    changed = False

    # 1. Update Motor Lublin
    try:
        motor_id = find_team_id("Motor Lublin")
        if motor_id:
            next_ev = (fetch_json(f"{BASE}/eventsnext.php?id={motor_id}").get("events") or [])
            if next_ev:
                first = next_ev[0]
                iso = first.get("strTimestamp") or f"{first.get('dateEvent')}T{first.get('strTime') or '16:30:00'}Z"
                if not iso.endswith("Z"):
                    iso += "Z"
                try:
                    kickoff = datetime.fromisoformat(iso.replace("Z", "+00:00"))
                    if kickoff > now and iso != data["nextMatch"].get("kickoffUtc"):
                        data["nextMatch"]["homeTeam"] = first.get("strHomeTeam", data["nextMatch"]["homeTeam"])
                        data["nextMatch"]["awayTeam"] = first.get("strAwayTeam", data["nextMatch"]["awayTeam"])
                        data["nextMatch"]["kickoffUtc"] = iso
                        if first.get("intRound"):
                            data["nextMatch"]["competition"] = f"Round {first['intRound']}"
                        if first.get("strVenue"):
                            data["nextMatch"]["venue"] = first["strVenue"]
                        changed = True
                except ValueError:
                    pass

            last_ev = (fetch_json(f"{BASE}/eventslast.php?id={motor_id}").get("results") or [])
            latest_local = data["recent"][0]["date"] if data.get("recent") else ""
            for ev in last_ev:
                if ev.get("intHomeScore") is None or ev.get("intAwayScore") is None:
                    continue
                ev_date = ev.get("dateEvent") or ""
                if ev_date > latest_local:
                    entry = {
                        "home": ev.get("strHomeTeam", ""),
                        "away": ev.get("strAwayTeam", ""),
                        "homeScore": int(ev["intHomeScore"]),
                        "awayScore": int(ev["intAwayScore"]),
                        "date": ev_date,
                        "comp": ev.get("strLeague") or "Ekstraklasa",
                        "round": f"Round {ev['intRound']}" if ev.get("intRound") else "",
                        "venue": ev.get("strVenue") or "",
                    }
                    data["recent"].insert(0, entry)
                    data["recent"] = data["recent"][:5]
                    latest_local = ev_date
                    changed = True
    except Exception as exc:
        print(f"Motor Lublin sync skipped: {exc}")

    # 2. Update Manchester United
    try:
        utd_id = find_team_id("Manchester United")
        if utd_id:
            next_ev = (fetch_json(f"{BASE}/eventsnext.php?id={utd_id}").get("events") or [])
            if next_ev:
                first = next_ev[0]
                iso = first.get("strTimestamp") or f"{first.get('dateEvent')}T{first.get('strTime') or '15:00:00'}Z"
                if not iso.endswith("Z"):
                    iso += "Z"
                try:
                    kickoff = datetime.fromisoformat(iso.replace("Z", "+00:00"))
                    if kickoff > now and iso != data["manUtd"]["nextMatch"].get("kickoffUtc"):
                        data["manUtd"]["nextMatch"]["home"] = first.get("strHomeTeam", "")
                        data["manUtd"]["nextMatch"]["away"] = first.get("strAwayTeam", "")
                        data["manUtd"]["nextMatch"]["kickoffUtc"] = iso
                        if first.get("strVenue"):
                            data["manUtd"]["nextMatch"]["venue"] = first["strVenue"]
                        if first.get("strLeague"):
                            data["manUtd"]["nextMatch"]["comp"] = first["strLeague"]
                        changed = True
                except ValueError:
                    pass
    except Exception as exc:
        print(f"Manchester United sync skipped: {exc}")

    if changed:
        data["updatedAt"] = now.strftime("%Y-%m-%dT%H:%M:%SZ")
        DATA_PATH.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        print("Updated data.json")
    else:
        print("No newer match data found.")


if __name__ == "__main__":
    main()
