#!/usr/bin/env python3
"""Turn saved FormSubmit notification emails into two CSV files.

Usage:  python3 tools/export_signups.py <folder-of-.eml-or-.html-or-.txt-files> [out-folder]

Each Seat of Honor sign-up arrives as an email from submissions@formsubmit.co with the subject
"Seat of Honor waitlist: new diner sign-up" or "... new restaurant sign-up". This script reads those
messages, pulls out the field table, and writes diners.csv and restaurants.csv (test rows skipped).
It needs no keys and sends nothing anywhere.
"""
import csv, email, html, pathlib, re, sys
from email import policy

def body_of(path):
    raw = path.read_bytes()
    if path.suffix.lower() == ".eml":
        msg = email.message_from_bytes(raw, policy=policy.default)
        part = msg.get_body(preferencelist=("html", "plain"))
        return (msg["subject"] or ""), (part.get_content() if part else "")
    text = raw.decode("utf-8", "replace")
    return "", text

def fields(body):
    out = {}
    # FormSubmit "table" template: <th>key</th><td>value</td>
    for k, v in re.findall(r"<t[hd][^>]*>(.*?)</t[hd]>\s*<td[^>]*>(.*?)</td>", body, re.S | re.I):
        k = html.unescape(re.sub(r"<[^>]+>", "", k)).strip()
        v = html.unescape(re.sub(r"<[^>]+>", "", v)).strip()
        if k: out[k] = v
    if not out:  # plain-text fallback: "key: value" lines
        for line in body.splitlines():
            m = re.match(r"\s*([A-Za-z_ ]+?)\s*:\s*(.+)", line)
            if m: out[m.group(1).strip()] = m.group(2).strip()
    return out

def main():
    src = pathlib.Path(sys.argv[1]); dst = pathlib.Path(sys.argv[2] if len(sys.argv) > 2 else "exports")
    dst.mkdir(parents=True, exist_ok=True)
    rows = {"DINER": [], "RESTAURANT": []}
    for p in sorted(src.iterdir()):
        if not p.is_file(): continue
        subj, body = body_of(p)
        f = fields(body)
        kind = f.get("signup_type", "").upper()
        if kind not in rows or "TEST" in subj.upper(): continue
        f = {k: v for k, v in f.items() if not k.startswith("_")}
        rows[kind].append(f)
    for kind, name in (("DINER", "diners.csv"), ("RESTAURANT", "restaurants.csv")):
        data = rows[kind]
        cols = []
        for r in data:
            for k in r:
                if k not in cols: cols.append(k)
        with open(dst / name, "w", newline="") as fh:
            w = csv.DictWriter(fh, fieldnames=cols); w.writeheader(); w.writerows(data)
        print(f"{name}: {len(data)} rows")

if __name__ == "__main__":
    if len(sys.argv) < 2: sys.exit(__doc__)
    main()
