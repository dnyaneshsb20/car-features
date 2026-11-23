"""
ALERTS SCRAPER RUNNER
======================
Direct execution wrapper for upcoming_cars_scraper.py.
"""
from upcoming_cars_scraper import UpcomingCarsScraper

if __name__ == "__main__":
    scraper = UpcomingCarsScraper()
    scraper.run()
