#!/usr/bin/env python3
"""Turn saved FlowForm notification emails into two CSV files.

Usage:  python3 tools/export_signups.py <folder-of-.eml-or-.html-or-.txt-files> [out-folder]

Each Seat of Honor sign-up arrives at hello@seatofhonor.com as an email from FlowForm <forms@flowform.to>
with the subject "Seat of Honor waitlist: new diner sign-up" or "... new restaurant sign-up".
Save those emails (or their HTML) into a folder, then run this script. It writes diners.csv and
restaurants.csv there (or into out-folder). Probe/test rows are skipped.
Both CSVs end with attribution columns: utm_source, utm_medium, utm_campaign, utm_content, referrer
(blank for sign-ups from before those fields existed). No keys needed, nothing is sent.
"""
import csv, email, html, pathlib, re, sys
from email import policy

def body_of(path):
    raw = path.read_bytes()
    if path.suffix.lower() == ".eml":
        msg = email.message_from_bytes(raw, policy=policy.default)
        part = msg.get_body(preferencelist=("html", "plain"))
        return (msg["subject"] or ""), (part.get_content() if part else "")
    return "", raw.decode("utf-8", "replace")

def clean(x):
    return html.unescape(re.sub(r"<[^>]+>", "", x)).strip()

def fields(body):
    out = {}
    start = body.find("background:#f8fafc")
    if start > -1:
        end = body.find("</div>", start)
        body = body[start:end if end > -1 else None]
    # FlowForm HTML: <p ...><span ...>Label</span><span ...>Value</span></p>
    for k, v in re.findall(r"<span[^>]*>(.*?)</span>\s*<span[^>]*>(.*?)</span>", body, re.S | re.I):
        k, v = clean(k), clean(v)
        if k and k.lower() not in out: out[k.lower()] = v
    if not out:  # plain-text fallback: "LabelValue" or "Label: value" lines are unreliable; try "key: value"
        for line in body.splitlines():
            m = re.match(r"\s*([A-Za-z_ ]+?)\s*:\s*(.+)", line)
            if m: out[m.group(1).strip().lower()] = m.group(2).strip()
    return out

# Attribution fields added to both waitlist forms (Dec 2026). FlowForm turns the field
# names into labels, e.g. "utm_source" -> "Utm Source". Older sign-ups lack them.
ATTRIBUTION = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "referrer"]

def norm_key(k):
    return re.sub(r"[\s\-]+", "_", k.strip().lower())

def attribution_of(f):
    """Pull attribution values out of a parsed field dict (keys are removed from f)."""
    found = {}
    for k in list(f):
        nk = norm_key(k)
        if nk in ATTRIBUTION:
            v = f.pop(k)
            if nk not in found or (not found[nk] and v): found[nk] = v
    return found

def main():
    src = pathlib.Path(sys.argv[1]); dst = pathlib.Path(sys.argv[2] if len(sys.argv) > 2 else src)
    dst.mkdir(parents=True, exist_ok=True)
    rows = {"DINER": [], "RESTAURANT": []}
    for p in sorted(src.iterdir()):
        if not p.is_file() or p.suffix.lower() == ".csv": continue
        subj, body = body_of(p)
        f = fields(body)
        kind = f.get("signup type", f.get("signup_type", "")).upper()
        if kind not in rows or "TEST" in kind or "PROBE" in kind: continue
        attr = attribution_of(f)
        row = {k: v for k, v in f.items() if not k.startswith("_")}
        row.update({k: attr.get(k, "") for k in ATTRIBUTION})  # blank for older emails
        rows[kind].append(row)
    for kind, name in (("DINER", "diners.csv"), ("RESTAURANT", "restaurants.csv")):
        data = rows[kind]; cols = []
        for r in data:
            for k in r:
                if k not in cols and k not in ATTRIBUTION: cols.append(k)
        cols += ATTRIBUTION  # always present, always last, in a fixed order
        with open(dst / name, "w", newline="") as fh:
            w = csv.DictWriter(fh, fieldnames=cols); w.writeheader(); w.writerows(data)
        print(f"{name}: {len(data)} rows")

if __name__ == "__main__":
    if len(sys.argv) < 2: sys.exit(__doc__)
    main()
