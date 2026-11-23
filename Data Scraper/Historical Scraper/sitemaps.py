import sys
from playwright.sync_api import sync_playwright

url = sys.argv[1]   # उदा. https://www.cardekho.com/carmodels/Tata/Tata_Safari
with sync_playwright() as p:
    b = p.chromium.launch(headless=True)
    pg = b.new_page()
    pg.goto(url, wait_until="domcontentloaded", timeout=45000)
    pg.wait_for_timeout(3000)
    links = pg.evaluate("""() => [...new Set(
        [...document.querySelectorAll('a[href]')]
        .map(a => a.href)
        .filter(h => /safari/i.test(h) && /(19|20)\\d{2}/.test(h))
    )]""")
    for l in sorted(links): print(l)
    b.close()