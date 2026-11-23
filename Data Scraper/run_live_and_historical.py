"""
SEQUENTIAL RUNNER: NORMAL LIVE SCRAPER + HISTORICAL SCRAPER
============================================================
Runs both scrapers sequentially (one after the other):
  Step 1: Normal Live Scraper (car_scraper_production_mysql.py)
  Step 2: Historical Scraper (Historical Scraper/historical_car_scraper.py)

Features:
  - Smart Resume/Skip: Already scraped data in DB is automatically skipped!
  - New / Updated variants are cleanly scraped and added.
  - Optional `--force` flag to force re-scrape everything.

Usage:
  python run_live_and_historical.py          # Runs both with smart skip (Fast)
  python run_live_and_historical.py --force  # Forces full re-scrape
"""

import sys
import time
import subprocess
from pathlib import Path

# Ensure UTF-8 stdout
if hasattr(sys.stdout, "reconfigure"):
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass

CURRENT_DIR = Path(__file__).resolve().parent
LIVE_SCRAPER = CURRENT_DIR / "car_scraper_production_mysql.py"
HISTORICAL_SCRAPER = CURRENT_DIR / "Historical Scraper" / "historical_car_scraper.py"


def main():
    force = "--force" in sys.argv
    start_time = time.time()

    print("=" * 70)
    print("  SEQUENTIAL AUTOMOTIVE SCRAPING PIPELINE")
    print("  1. Normal Live Scraper      -> " + LIVE_SCRAPER.name)
    print("  2. Historical Model Scraper -> " + HISTORICAL_SCRAPER.name)
    print(f"  Mode: {'FORCE FULL RE-SCRAPE' if force else 'SMART SKIP (Fast Resume)'}")
    print("=" * 70)

    # -------------------------------------------------------------
    # STEP 1: NORMAL LIVE SCRAPER
    # -------------------------------------------------------------
    print("\n" + "#" * 70)
    print(">>> STEP 1/2: STARTING NORMAL PRODUCTION LIVE SCRAPER")
    print("#" * 70 + "\n")

    t1 = time.time()
    cmd1 = [sys.executable, str(LIVE_SCRAPER)]
    if force:
        cmd1.append("--force")

    res1 = subprocess.run(cmd1, cwd=str(CURRENT_DIR))
    elapsed1 = time.time() - t1

    if res1.returncode != 0:
        print(f"\n[Warning] Normal Scraper exited with returncode {res1.returncode}")
    else:
        print(f"\n[Success] Step 1 finished in {elapsed1 / 60:.1f} minutes ({elapsed1:.1f}s)")

    # -------------------------------------------------------------
    # STEP 2: HISTORICAL SCRAPER
    # -------------------------------------------------------------
    print("\n" + "#" * 70)
    print(">>> STEP 2/2: STARTING HISTORICAL GENERATIONS SCRAPER")
    print("#" * 70 + "\n")

    t2 = time.time()
    cmd2 = [sys.executable, str(HISTORICAL_SCRAPER)]
    if force:
        cmd2.append("--force")

    res2 = subprocess.run(cmd2, cwd=str(CURRENT_DIR / "Historical Scraper"))
    elapsed2 = time.time() - t2

    if res2.returncode != 0:
        print(f"\n[Warning] Historical Scraper exited with returncode {res2.returncode}")
    else:
        print(f"\n[Success] Step 2 finished in {elapsed2 / 60:.1f} minutes ({elapsed2:.1f}s)")

    # -------------------------------------------------------------
    # FINAL SUMMARY
    # -------------------------------------------------------------
    total_elapsed = time.time() - start_time
    print("\n" + "=" * 70)
    print("  ALL SCRAPING COMPLETED")
    print(f"  Step 1 (Normal Live):  {elapsed1 / 60:.1f} min ({elapsed1:.1f}s)")
    print(f"  Step 2 (Historical):   {elapsed2 / 60:.1f} min ({elapsed2:.1f}s)")
    print(f"  Total Duration:        {total_elapsed / 60:.1f} min ({total_elapsed:.1f}s)")
    print("=" * 70)


if __name__ == "__main__":
    main()

