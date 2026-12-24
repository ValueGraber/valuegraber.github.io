"""คำตัดสินหุ้นรายตัวจากงบ SEC → docs/verdict.json (งบที่ย่อแล้วเก็บใน docs/fund.json)
scanner.py เรียกทุกวันหลังตลาดปิด รันเองได้: python tools/verdict.py [จำนวนบริษัทที่ดึงงบใหม่สูงสุด]
ราคาและความผันผวนมาจาก docs/data.json งบดึงใหม่เมื่อเก่ากว่า 6 วัน เริ่มจากตัวที่เพิ่งประกาศงบ ดึงไม่ได้ใช้ของเดิม"""
import csv
import gzip
import io
import json
import sys
import time
import urllib.request
from datetime import date
from pathlib import Path

try:
    from tools import arena, lists, racer, verdict_core as V
except ImportError:
    import arena
    import lists
    import racer
    import verdict_core as V

DOCS = Path(__file__).resolve().parent.parent / "docs"
CSV_URL = "https://raw.githubusercontent.com/datasets/s-and-p-500-companies/main/data/constituents.csv"
SKIP = ("การเงิน", "อสังหา")


def get(url):
    r = urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0", "Accept-Encoding": "gzip"}), timeout=60)
    b = r.read()
    return gzip.decompress(b) if r.headers.get("Content-Encoding") == "gzip" else b


def facts(cik):
    g = json.loads(get(f"https://data.sec.gov/api/xbrl/companyfacts/CIK{cik:010d}.json"))["facts"].get("us-gaap", {})
    out = {}
    for k, tags in V.TAG.items():
        for i, t in enumerate(tags):
            for u in g.get(t, {}).get("units", {}).values():
                out.setdefault(k, []).extend([i, x.get("start", ""), x["end"], x["val"], x["filed"], x["accn"]] for x in u if x["end"] >= "2020-01-01")
    return out


def read(name):
    try:
        return json.loads((DOCS / name).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}


def main(limit=140, vols=None):
    data, fund = read("data.json"), read("fund.json")
    for r in data["stocks"]:
        r["vol"] = (vols or {}).get(r["symbol"]) or r.get("vol")
    today = date.fromisoformat(data["asOf"])
    day = today.toordinal()
    rows = {r["symbol"]: r for r in data["stocks"] if r.get("price") and not any(w in (r.get("sector") or "") for w in SKIP)}
    cik, f = fund.get("cik", {}), fund.get("f", {})
    if any(s not in cik for s in rows):
        try:
            cik.update({r["Symbol"]: int(r["CIK"]) for r in csv.DictReader(io.StringIO(get(CSV_URL).decode()))})
        except Exception as e:  # noqa: BLE001
            print("verdict: cik", type(e).__name__)
    def due(s):
        t = f.get(s, {}).get("t", 0)
        ed = rows[s].get("earningsDate")
        fresh = bool(ed) and 0 <= day - date.fromisoformat(ed).toordinal() <= 6 and t < day
        return (0 if fresh else 1, t)
    todo = [s for s in sorted(rows, key=due) if s in cik and (due(s)[0] == 0 or day - f.get(s, {}).get("t", 0) > 6)][:limit]
    fail = 0
    for s in todo:
        try:
            b, why = V.base(facts(cik[s]), day)
            f[s] = {"t": day, "b": b, "w": why}
        except Exception as e:  # noqa: BLE001 - one missing company must not stop the rest
            fail += 1
            if fail > 8 and fail > len(todo) / 3:
                print("verdict: SEC ไม่ตอบ ใช้งบเดิม", type(e).__name__)
                break
        time.sleep(0.15)
    M, no = {}, {}
    for s, r in rows.items():
        c = f.get(s) or {}
        b, vol, cap = c.get("b"), r.get("vol"), r.get("marketCapB")
        if not b:
            no[s] = c.get("w") or "ยังไม่มีงบ"
        elif day - b["end"] > 230:
            no[s] = "งบเก่าเกินไป"
        elif not vol:
            no[s] = "ประวัติราคาสั้นไป"
        else:
            m = V.apply(b, r["price"], vol)
            if cap and not 0.7 < m["cap"] / 1e9 / cap < 1.43:
                no[s] = "จำนวนหุ้นใน SEC กับราคาไม่ตรงกัน"
            else:
                M[s] = m
    if len(M) < 200:
        print("verdict: ใช้ได้แค่", len(M), "ตัว ไม่เขียนทับของเดิม")
        return
    V.score(M)
    ok = V.pick(M, {s: r["sector"] for s, r in rows.items()})
    out = {}
    for s, m in M.items():
        w = V.why_not(m)
        out[s] = {"b": int(not w), "w": w, "sc": round(m["score"]), "fair": round(m["fair"] * rows[s]["price"], 2),
                  "at": round(m["fair"] * rows[s]["price"] / (1 + V.RULE["mos"]), 2), "y": round(m["y"] * 100, 1), "lev": None if m["lev"] == 99 else round(m["lev"], 1), "rg": round(m["rg"] * 100, 1), "end": date.fromordinal(m["end"]).isoformat()}
    out.update({s: {"b": 0, "w": [w]} for s, w in no.items()})
    # จดตัวที่ผ่านครบทุกข้อพร้อมราคาและ S&P 500 วันแรกที่ผ่าน เพื่อวัดผลจริงต่อไป (เพิ่มอย่างเดียว)
    log = read("verdict.json").get("log", [])
    spy = (data.get("spy") or [{}])[-1].get("close")
    try:
        print("arena:", arena.update(M, rows, data["asOf"], spy))
    except Exception as e:  # noqa: BLE001 - สนามพังต้องไม่ทำให้คำตัดสินหาย
        print("arena:", type(e).__name__, e)
    try:
        print("racer:", racer.update(M, rows, data["asOf"], spy))
    except Exception as e:  # noqa: BLE001
        print("racer:", type(e).__name__, e)
    try:
        print("lists:", lists.update(M, rows, data["asOf"], spy))
    except Exception as e:  # noqa: BLE001
        print("lists:", type(e).__name__, e)
    seen = {(x["s"]) for x in log}
    log += [{"s": s, "d": data["asOf"], "p": rows[s]["price"], "spy": spy} for s in ok if s not in seen]
    (DOCS / "fund.json").write_text(json.dumps({"cik": {s: cik[s] for s in rows if s in cik}, "f": {s: f[s] for s in rows if s in f}}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    (DOCS / "verdict.json").write_text(json.dumps({"asOf": data["asOf"], "n": len(M), "ok": ok, "log": log, "s": out}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print("verdict:", data["asOf"], "ตรวจ", len(M), "ตัว ผ่านครบ", ok, "ดึงงบใหม่", len(todo) - fail)


if __name__ == "__main__":
    main(int(sys.argv[1]) if len(sys.argv) > 1 else 140)
