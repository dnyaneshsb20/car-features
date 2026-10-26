"""
CENTRAL DATA SCRAPER ORCHESTRATOR
==================================
Command-line orchestrator coordinating:
  1. Upcoming Cars & Competitor Alerts Scraper (~10-30 seconds)
  2. Production Live Variants & Technical Specs Scraper (~1.5 hours)

Usage:
  python main.py --mode=upcoming    # Scrapes only upcoming cars & alerts
  python main.py --mode=live        # Scrapes live vehicle specs into SQLite
  python main.py --mode=all         # Runs both in sequence (Upcoming first, then Live)
"""

import sys
import argparse
import subprocess
from pathlib import Path

# Ensure UTF-8 stdout
if hasattr(sys.stdout, "reconfigure"):
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass

CURRENT_DIR = Path(__file__).resolve().parent
UPCOMING_SCRAPER = CURRENT_DIR / "Alerts Scraper" / "upcoming_cars_scraper.py"
LIVE_SCRAPER = CURRENT_DIR / "car_scraper_production_mysql.py"


def run_upcoming_scraper():
    """Executes the upcoming cars and alert generator pipeline."""
    print("\n" + "=" * 65)
    print(">>> [1/2] RUNNING UPCOMING CARS & ALERTS SCRAPER")
    print("=" * 65)
    if not UPCOMING_SCRAPER.exists():
        print(f"Error: Scraper not found at {UPCOMING_SCRAPER}")
        return False

    cmd = [sys.executable, str(UPCOMING_SCRAPER)]
    res = subprocess.run(cmd, cwd=str(CURRENT_DIR))
    return res.returncode == 0


def run_live_scraper():
    """Executes the production live variant scraper."""
    print("\n" + "=" * 65)
    print(">>> [2/2] RUNNING PRODUCTION LIVE VARIANTS SCRAPER")
    print("=" * 65)
    if not LIVE_SCRAPER.exists():
        print(f"Error: Scraper not found at {LIVE_SCRAPER}")
        return False

    cmd = [sys.executable, str(LIVE_SCRAPER)]
    res = subprocess.run(cmd, cwd=str(CURRENT_DIR))
    return res.returncode == 0


def main():
    parser = argparse.ArgumentParser(
        description="Central Orchestrator for Automotive Intelligence Data Scrapers",
        formatter_class=argparse.RawTextHelpFormatter
    )
    parser.add_argument(
        "--mode",
        choices=["upcoming", "live", "all"],
        default="upcoming",
        help=(
            "Scraping mode to execute:\n"
            "  upcoming : Fast scrape (~15s) of upcoming vehicles & alerts\n"
            "  live     : In-depth scrape (~1.5h) of live variants & 160k+ specs\n"
            "  all      : Runs both in sequence (Upcoming then Live)"
        )
    )
    args = parser.parse_args()

    print("=" * 65)
    print(f"  AUTOMOTIVE DATA SCRAPER ORCHESTRATOR (Mode: {args.mode.upper()})")
    print("=" * 65)

    success = True
    if args.mode in ("upcoming", "all"):
        ok = run_upcoming_scraper()
        if not ok:
            print("[Warning] Upcoming scraper encountered an issue.")
            success = False

    if args.mode in ("live", "all"):
        ok = run_live_scraper()
        if not ok:
            print("[Warning] Live scraper encountered an issue.")
            success = False

    status_str = "COMPLETED SUCCESSFULLY" if success else "COMPLETED WITH WARNINGS"
    print("\n" + "=" * 65)
    print(f"  ORCHESTRATOR RUN {status_str}")
    print("=" * 65)


if __name__ == "__main__":
    main()
