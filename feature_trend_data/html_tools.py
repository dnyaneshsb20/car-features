"""Read explicit HTML tables without a browser or additional dependencies."""
from html.parser import HTMLParser
import re


def clean(text):
    return re.sub(r"\s+", " ", text).strip()


class EvidenceHTMLParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.skip = 0
        self.parts, self.tables, self.links = [], [], []
        self.table_depth = 0
        self.table, self.row, self.cell = None, None, None
        self.heading_tag, self.heading_parts, self.last_heading = None, [], ""

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag in ("script", "style", "noscript"):
            self.skip += 1
        if self.skip:
            return
        if tag == "a" and attrs.get("href"):
            self.links.append(attrs["href"])
        if re.fullmatch(r"h[1-6]", tag):
            self.heading_tag, self.heading_parts = tag, []
        if tag in ("br", "p", "div", "tr", "li"):
            self.parts.append("\n")
            if self.cell is not None:
                self.cell["parts"].append(" ")
        if tag == "table":
            self.table_depth += 1
            if self.table_depth == 1:
                self.table = {"heading": self.last_heading, "rows": []}
        if self.table_depth == 1 and tag == "tr":
            self.row = []
        if self.table_depth == 1 and tag in ("td", "th"):
            self.cell = {"parts": [], "rowspan": int(attrs.get("rowspan", 1)),
                         "colspan": int(attrs.get("colspan", 1)), "tag": tag}

    def handle_data(self, data):
        if self.skip:
            return
        self.parts.append(data)
        if self.heading_tag:
            self.heading_parts.append(data)
        if self.cell is not None:
            self.cell["parts"].append(data)

    def handle_endtag(self, tag):
        if tag in ("script", "style", "noscript") and self.skip:
            self.skip -= 1
            return
        if self.skip:
            return
        if tag == self.heading_tag:
            self.last_heading = clean(" ".join(self.heading_parts))
            self.heading_tag = None
        if self.table_depth == 1 and tag in ("td", "th") and self.cell is not None:
            cell = self.cell
            cell["text"] = clean(" ".join(cell.pop("parts")))
            if self.row is not None:
                self.row.append(cell)
            self.cell = None
        if self.table_depth == 1 and tag == "tr" and self.row is not None:
            self.table["rows"].append(self.row)
            self.row = None
        if tag == "table" and self.table_depth:
            if self.table_depth == 1:
                self.tables.append(self.table)
                self.table = None
            self.table_depth -= 1

    def result(self):
        return {"text": "\n".join(clean(x) for x in "".join(self.parts).splitlines() if clean(x)),
                "tables": [{**t, "expanded": expand_table(t["rows"])} for t in self.tables],
                "links": list(dict.fromkeys(self.links))}


def expand_table(rows):
    """Preserve rowspan/colspan alignment; never slide a condition into a grade."""
    expanded, pending = [], {}
    for cells in rows:
        result, next_pending = {}, {}
        for col, (text, remaining) in pending.items():
            result[col] = text
            if remaining > 1:
                next_pending[col] = (text, remaining - 1)
        col = 0
        for cell in cells:
            while col in result:
                col += 1
            width, height = cell["colspan"], cell["rowspan"]
            for offset in range(width):
                place = col + offset
                if place in result:
                    raise ValueError("Overlapping HTML spans: refuse ambiguous table")
                result[place] = cell["text"]
                if height > 1:
                    next_pending[place] = (cell["text"], height - 1)
            col += width
        expanded.append([result.get(i, "") for i in range(max(result, default=-1) + 1)])
        pending = next_pending
    return expanded


def parse_html(payload):
    parser = EvidenceHTMLParser()
    parser.feed(payload.decode("utf-8", errors="replace"))
    return parser.result()
