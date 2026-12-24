"""สนามแข่งสด: ผลตอบแทนรวมปันผลของสินทรัพย์หลักทุกกลุ่ม เทียบ S&P 500 → docs/race.json
scanner.py เรียกให้ทุกวันหลังตลาดปิด รันเองได้: python tools/race.py
คิดจากราคาปรับปันผลใหม่ทุกครั้ง จุดเริ่มแข่ง BASE ล็อกไว้ ห้ามเลื่อนให้ผลดูดี
ใช้ yfinance ถ้ามี (ใน GitHub Actions) ถ้าไม่มีหรือดึงไม่ได้ใช้ Yahoo chart API ตรง"""
import json
import time
import urllib.request
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "docs" / "race.json"
BASE = "2026-12-23"
SYMS = ["SPY", "VT", "QQQ", "AVUV", "MTUM", "SPMO", "GDE", "EFA", "EEM", "THD", "VNQ", "TLT", "GLD", "SLV", "DBC", "BTC-USD", "ETH-USD", "SSO", "DBMF"]


def stats(series, spy):
    """series, spy: {YYYY-MM-DD: adjusted close}. Everything is read on SPY's last date."""
    last = max(spy)
    days = sorted(d for d in series if d <= last)
    if len(days) < 260:
        return None
    end = series[days[-1]]
    at = lambda d: next((series[x] for x in reversed(days) if x <= d), None)
    ago = lambda n: (date.fromisoformat(last) - timedelta(days=n)).isoformat()
    ret = lambda d: (lambda p: round((end / p - 1) * 100, 1) if p else None)(at(d))
    year = [series[d] for d in days if d > ago(365)]
    per = [series[d] for d in days[-200:]]
    out = {"p": round(end, 2), "m1": ret(ago(30)), "m3": ret(ago(91)), "y1": ret(ago(365)), "b": ret(BASE), "dd": round((end / max(year) - 1) * 100, 1), "up": end > sum(per) / len(per)}
    p5 = at(ago(1826))
    out["y5"] = round(((end / p5) ** 0.2 - 1) * 100, 1) if p5 else None
    return out


def from_yf(start):
    import yfinance as yf
    df = yf.download(SYMS, start=start, interval="1d", auto_adjust=True, progress=False, threads=True, group_by="column")["Close"]
    return {s: {i.strftime("%Y-%m-%d"): float(v) for i, v in df[s].dropna().items()} for s in SYMS if s in df}


def from_api(start):
    p1 = int(datetime.fromisoformat(start).replace(tzinfo=timezone.utc).timestamp())
    out = {}
    for s in SYMS:
        try:
            u = f"https://query1.finance.yahoo.com/v8/finance/chart/{s}?period1={p1}&period2={int(time.time())}&interval=1d&events=div"
            j = json.loads(urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0"}), timeout=20).read())["chart"]["result"][0]
            c = (j["indicators"].get("adjclose") or [{}])[0].get("adjclose") or j["indicators"]["quote"][0]["close"]
            out[s] = {datetime.fromtimestamp(t, timezone.utc).strftime("%Y-%m-%d"): x for t, x in zip(j["timestamp"], c) if x}
        except Exception as e:  # noqa: BLE001 - one missing asset must not stop the rest
            print("race:", s, type(e).__name__)
    return out


def main():
    start = (min(date.today(), date.fromisoformat(BASE)) - timedelta(days=1900)).isoformat()
    if date.today() > date.fromisoformat(BASE):
        start = min(start, (date.today() - timedelta(days=1900)).isoformat())
    data = {}
    for f in (from_yf, from_api):
        try:
            data = f(start)
        except Exception as e:  # noqa: BLE001
            print("race:", f.__name__, type(e).__name__)
        if len(data.get("SPY", {})) > 260:
            break
    spy = data.get("SPY", {})
    rows = {s: r for s in SYMS if (r := stats(data.get(s, {}), spy) if data.get(s) else None)} if len(spy) > 260 else {}
    if "SPY" not in rows or len(rows) < len(SYMS) * 0.6:
        print("race: ข้อมูลไม่พอ ไม่เขียนทับไฟล์เดิม")
        return
    OUT.write_text(json.dumps({"asOf": max(spy), "base": BASE, "r": rows}, separators=(",", ":")), encoding="utf-8", newline="\n")
    print("race:", max(spy), len(rows), "ตัว")


if __name__ == "__main__":
    main()
