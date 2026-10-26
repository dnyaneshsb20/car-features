"""
HISTORICAL SCRAPER RUNNER
==========================
Simple execution runner for Historical Car Scraper.
All settings (test mode, variant limits, model list) are controlled directly
inside `historical_car_scraper.py`.

Usage:
  python main.py
"""

from historical_car_scraper import run_historical_scraper

if __name__ == "__main__":
    # Runs directly with in-code settings (no command line flags required!)
    run_historical_scraper()
