"""
CENTRAL DATA SCRAPER ORCHESTRATOR
==================================
Command-line orchestrator coordinating:
  1. Upcoming Cars & Competitor Alerts Scraper (~10-30 seconds)
  2. Production Live Variants & Technical Specs Scraper (with Smart Resume/Skip)
  3. Historical Generations & Feature Trends Scraper (with Smart Resume/Skip)

Usage:
  python main.py --mode=upcoming    # Scrapes only upcoming cars & alerts
  python main.py --mode=live        # Scrapes live vehicle specs into SQLite
  python main.py --mode=historical  # Scrapes historical generations into SQLite
  python main.py --mode=all         # Runs Live first, then Historical
  python main.py --mode=all --force # Forces full re-scrape without skipping
"""

import sys
import time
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
HISTORICAL_SCRAPER = CURRENT_DIR / "Historical Scraper" / "historical_car_scraper.py"


def run_upcoming_scraper():
    """Executes the upcoming cars and alert generator pipeline."""
    print("\n" + "=" * 65)
    print(">>> [UPCOMING] RUNNING UPCOMING CARS & ALERTS SCRAPER")
    print("=" * 65)
    if not UPCOMING_SCRAPER.exists():
        print(f"Error: Scraper not found at {UPCOMING_SCRAPER}")
        return False

    t0 = time.time()
    cmd = [sys.executable, str(UPCOMING_SCRAPER)]
    res = subprocess.run(cmd, cwd=str(CURRENT_DIR))
    print(f"    [Upcoming Finished] Elapsed: {time.time() - t0:.1f}s")
    return res.returncode == 0


def run_live_scraper(force: bool = False):
    """Executes the production live variant scraper."""
    print("\n" + "=" * 65)
    print(">>> [1/2] RUNNING PRODUCTION LIVE VARIANTS SCRAPER")
    print("=" * 65)
    if not LIVE_SCRAPER.exists():
        print(f"Error: Scraper not found at {LIVE_SCRAPER}")
        return False

    t0 = time.time()
    cmd = [sys.executable, str(LIVE_SCRAPER)]
    if force:
        cmd.append("--force")
    res = subprocess.run(cmd, cwd=str(CURRENT_DIR))
    print(f"    [Live Scraper Finished] Elapsed: {time.time() - t0:.1f}s")
    return res.returncode == 0


def run_historical_scraper(force: bool = False):
    """Executes the historical car generations scraper."""
    print("\n" + "=" * 65)
    print(">>> [2/2] RUNNING HISTORICAL GENERATIONS SCRAPER")
    print("=" * 65)
    if not HISTORICAL_SCRAPER.exists():
        print(f"Error: Scraper not found at {HISTORICAL_SCRAPER}")
        return False

    t0 = time.time()
    cmd = [sys.executable, str(HISTORICAL_SCRAPER)]
    if force:
        cmd.append("--force")
    res = subprocess.run(cmd, cwd=str(CURRENT_DIR / "Historical Scraper"))
    print(f"    [Historical Scraper Finished] Elapsed: {time.time() - t0:.1f}s")
    return res.returncode == 0


def main():
    parser = argparse.ArgumentParser(
        description="Central Orchestrator for Automotive Intelligence Data Scrapers",
        formatter_class=argparse.RawTextHelpFormatter
    )
    parser.add_argument(
        "--mode",
        choices=["upcoming", "live", "historical", "all"],
        default="all",
        help=(
            "Scraping mode to execute:\n"
            "  upcoming   : Fast scrape (~15s) of upcoming vehicles & alerts\n"
            "  live       : Live variant specs (Smart skip for already-scraped)\n"
            "  historical : Historical generations specs (Smart skip for already-scraped)\n"
            "  all        : Runs Live first, then Historical sequentially (one-by-one)"
        )
    )
    parser.add_argument(
        "--force",
        action="store_true",
        help="Force re-scraping all models/variants even if already in DB"
    )
    args = parser.parse_args()

    overall_t0 = time.time()
    print("=" * 65)
    print(f"  AUTOMOTIVE DATA SCRAPER ORCHESTRATOR")
    print(f"  Mode:  {args.mode.upper()}")
    print(f"  Force: {'YES (Re-scraping all)' if args.force else 'NO (Smart Skip Enabled)'}")
    print("=" * 65)

    success = True
    if args.mode == "upcoming":
        ok = run_upcoming_scraper()
        if not ok:
            print("[Warning] Upcoming scraper encountered an issue.")
            success = False

    if args.mode in ("live", "all"):
        ok = run_live_scraper(force=args.force)
        if not ok:
            print("[Warning] Live scraper encountered an issue.")
            success = False

    if args.mode in ("historical", "all"):
        ok = run_historical_scraper(force=args.force)
        if not ok:
            print("[Warning] Historical scraper encountered an issue.")
            success = False

    total_elapsed = time.time() - overall_t0
    status_str = "COMPLETED SUCCESSFULLY" if success else "COMPLETED WITH WARNINGS"
    print("\n" + "=" * 65)
    print(f"  ORCHESTRATOR RUN {status_str}")
    print(f"  Total Elapsed Time: {total_elapsed / 60:.1f} minutes ({total_elapsed:.1f}s)")
    print("=" * 65)


if __name__ == "__main__":
    main()
