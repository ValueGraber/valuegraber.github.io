"""
สัญญาณเสริมนอกจาก VI → docs/signals.json (หน้าหาหุ้น: "ทิศทางโลกและสัญญาณเสริม")

ต่อหุ้น (หมุนเวียน ~170 ตัวต่อรอบ ครบทั้ง S&P 500 ราว 3 วัน):
  ev  นักวิเคราะห์ปรับประมาณการกำไรปีหน้า (ตอนนี้เทียบ 90 วันก่อน, จำนวนปรับขึ้น/ลง 30 วัน)
  an  ปรับคำแนะนำ/ราคาเป้าหมาย 60 วัน (ขึ้น/ลง)
  ins คนในบริษัทซื้อหุ้นในตลาด 180 วัน
  nw  โทนหัวข่าว 14 วัน (นับคำบวก/ลบในหัวข่าว แบบหยาบ) + หัวข่าวล่าสุด 3 ข่าว
ทุกตัวทุกรอบ: rs3 = ผลตอบแทน 3 เดือนเทียบ SPY
ภาพใหญ่: ดอกเบี้ย Fed (NY Fed), เงินเฟ้อ CPI และว่างงาน (BLS), พันธบัตร 10 ปีและส่วนต่าง 10 ปี−3 เดือน (Yahoo),
         กองทุนรายกลุ่ม (XLK ฯลฯ) เทียบ SPY, ประเด็นข่าวที่พูดถึงมากขึ้น

รัน:  python signals.py          (หมุนเวียน 170 ตัว)
      python signals.py --all    (ทุกตัว)
"""
import io
import json
import math
import re
import sys
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path

import pandas as pd
import requests
import yfinance as yf

ROOT = Path(__file__).parent
DATA = ROOT / "docs" / "data.json"
OUT = ROOT / "docs" / "signals.json"
BATCH = 170
SECTOR_ETF = {
    "เทคโนโลยี": "XLK", "สุขภาพ": "XLV", "การเงิน": "XLF", "สินค้าฟุ่มเฟือย": "XLY", "สื่อสาร": "XLC",
    "อุตสาหกรรม": "XLI", "สินค้าจำเป็น": "XLP", "พลังงาน": "XLE", "สาธารณูปโภค": "XLU", "อสังหาฯ": "XLRE", "วัตถุดิบ": "XLB",
}
MARKET_NEWS = ["SPY", "QQQ", "^GSPC", "GLD", "USO", "TLT", "UUP", "EEM", "FXI", "SMH"]
POS = set("beat beats surge surges soar soars jump jumps rally rallies record upgrade upgraded upgrades raises raised raise strong strength "
          "growth gain gains rise rises rising tops outperform outperforms bullish boost boosts wins win approval approved expands expansion "
          "profit profits rebound rebounds climbs climb buyback breakthrough optimism upbeat higher".split())
NEG = set("miss misses missed plunge plunges fall falls falling drop drops slump slumps downgrade downgraded downgrades weak weakness "
          "loss losses lawsuit sues probe investigation recall layoffs layoff warning warns warn bearish decline declines sink sinks "
          "tumble tumbles fraud bankruptcy delay delays halt halts slashes lowers lower lowered concern concerns fears fear crash selloff "
          "sell-off cuts slowdown recession tariff tariffs".split())
THEMES = [  # key, Thai label, regex on the headline
    ("ai", "AI และชิป", r"\bAI\b|artificial intelligence|\bchips?\b|semiconductor|nvidia|data cent(er|re)"),
    ("rate", "ดอกเบี้ยและ Fed", r"\bFed\b|federal reserve|powell|rate cuts?|rate hikes?|interest rates?|\byields?\b|treasur"),
    ("infl", "เงินเฟ้อ", r"inflation|\bCPI\b|\bPCE\b|consumer prices"),
    ("trade", "การค้าและภาษีนำเข้า", r"tariffs?|trade (war|deal|talks)|export controls?|sanctions?|import"),
    ("oil", "น้ำมันและพลังงาน", r"\boil\b|crude|opec|natural gas|energy prices"),
    ("china", "จีน", r"china|chinese|beijing|yuan"),
    ("slow", "เศรษฐกิจชะลอและการจ้างงาน", r"recession|slowdown|layoffs?|jobless|unemployment|payrolls?|jobs report"),
    ("earn", "งบและแนวโน้มกำไรบริษัท", r"earnings|guidance|outlook|quarterly results|revenue"),
    ("geo", "สงครามและการเมือง", r"\bwar\b|election|geopolit|middle east|ukraine|russia|israel|iran|taiwan|congress|shutdown"),
    ("crypto", "คริปโต", r"bitcoin|crypto|ethereum"),
    ("gold", "ทองคำ", r"\bgold\b|bullion"),
]


def log(*a):
    print(*a, flush=True)


def num(x):
    try:
        v = float(x)
        return None if math.isnan(v) or math.isinf(v) else v
    except (TypeError, ValueError):
        return None


def rnd(x, d=2):
    v = num(x)
    return None if v is None else round(v, d)


def yahoo(sym):
    return sym.replace(".", "-")


def tone(title):
    w = re.findall(r"[a-z][a-z\-]*", title.lower())
    p = sum(1 for x in w if x in POS)
    n = sum(1 for x in w if x in NEG)
    return 0 if p == n else (1 if p > n else -1)


def news_items(tk):
    """yfinance news, old and new formats → [(title, publisher, url, date)]"""
    out = []
    try:
        raw = yf.Ticker(tk).news or []
    except Exception:  # noqa: BLE001
        return out
    for it in raw:
        c = it.get("content") if isinstance(it.get("content"), dict) else None
        if c:
            t = c.get("title")
            pub = (c.get("provider") or {}).get("displayName", "")
            url = ((c.get("canonicalUrl") or {}).get("url")) or ((c.get("clickThroughUrl") or {}).get("url")) or ""
            d = (c.get("pubDate") or c.get("displayTime") or "")[:10]
        else:
            t = it.get("title")
            pub = it.get("publisher", "")
            url = it.get("link", "")
            ts = it.get("providerPublishTime")
            d = datetime.fromtimestamp(ts, timezone.utc).strftime("%Y-%m-%d") if ts else ""
        if t and re.match(r"\d{4}-\d{2}-\d{2}", d or ""):
            out.append((t.strip()[:140], pub[:40], url, d))
    return out


def est(tk):
    """ประมาณการกำไรปีหน้า: เปลี่ยนไปกี่ % ใน 90 วัน และจำนวนปรับขึ้น/ลง 30 วัน"""
    o = {}
    try:
        tr = tk.eps_trend
        if tr is not None and not tr.empty:
            row = tr.loc["+1y"] if "+1y" in tr.index else tr.loc["0y"]
            cur, old = num(row.get("current")), num(row.get("90daysAgo"))
            if cur is not None and old and abs(old) > 0.01:
                o["d90"] = rnd((cur / old - 1) * 100, 1)
    except Exception:  # noqa: BLE001
        pass
    try:
        rv = tk.eps_revisions
        if rv is not None and not rv.empty:
            row = rv.loc["+1y"] if "+1y" in rv.index else rv.loc["0y"]
            o["u30"] = int(num(row.get("upLast30days")) or 0)
            o["d30"] = int(num(row.get("downLast30days")) or 0)
    except Exception:  # noqa: BLE001
        pass
    return o or None


def analysts(tk, since):
    try:
        ud = tk.upgrades_downgrades
    except Exception:  # noqa: BLE001
        return None
    if ud is None or ud.empty:
        return None
    ud = ud.copy()
    idx = pd.to_datetime(ud.index, errors="coerce", utc=True)
    ud = ud[idx >= pd.Timestamp(since, tz="UTC")]
    o = {"u": 0, "d": 0, "tu": 0, "td": 0}
    for _, r in ud.iterrows():
        a = str(r.get("Action", "")).lower()
        if a == "up":
            o["u"] += 1
        elif a == "down":
            o["d"] += 1
        c, p = num(r.get("currentPriceTarget")), num(r.get("priorPriceTarget"))
        if c and p:
            if c > p * 1.005:
                o["tu"] += 1
            elif c < p * 0.995:
                o["td"] += 1
    return o


def insiders(tk, since):
    try:
        it = tk.insider_transactions
    except Exception:  # noqa: BLE001
        return None
    if it is None or it.empty:
        return {"b": 0, "bv": 0, "s": 0, "n": 0}
    dcol = "Start Date" if "Start Date" in it.columns else None
    if dcol:
        it = it[pd.to_datetime(it[dcol], errors="coerce") >= pd.Timestamp(since)]
    txt = (it.get("Text", pd.Series("", index=it.index)).fillna("").astype(str) + " " +
           it.get("Transaction", pd.Series("", index=it.index)).fillna("").astype(str)).str.lower()
    buy = it[txt.str.contains("purchase")]
    sell = it[txt.str.contains("sale")]
    who = buy["Insider"].nunique() if "Insider" in buy.columns else len(buy)
    bv = float(pd.to_numeric(buy.get("Value", pd.Series(dtype=float)), errors="coerce").fillna(0).sum())
    return {"b": int(len(buy)), "bv": int(bv), "s": int(len(sell)), "n": int(who)}


UA = {"User-Agent": "Mozilla/5.0 ValueGrab (github.com/ValueGraber)"}


def nyfed_effr():
    """อัตราดอกเบี้ยนโยบายจริงรายวัน (EFFR) จาก NY Fed ไม่ต้องใช้คีย์"""
    try:
        r = requests.get("https://markets.newyorkfed.org/api/rates/unsecured/effr/last/260.json", timeout=40, headers=UA)
        r.raise_for_status()
        rows = r.json().get("refRates", [])
        s = pd.Series({pd.Timestamp(x["effectiveDate"]): float(x["percentRate"]) for x in rows if x.get("percentRate") is not None}).sort_index()
        return s if len(s) > 20 else None
    except Exception as e:  # noqa: BLE001
        log(f"  NY Fed EFFR: {e}")
        return None


def bls(ids):
    """CPI และอัตราว่างงานรายเดือนจาก BLS API v2 (ไม่ใช้คีย์ ได้วันละ 25 ครั้ง)"""
    y = datetime.now(timezone.utc).year
    try:
        r = requests.post("https://api.bls.gov/publicAPI/v2/timeseries/data/", timeout=40, headers={**UA, "Content-Type": "application/json"},
                          data=json.dumps({"seriesid": ids, "startyear": str(y - 2), "endyear": str(y)}))
        r.raise_for_status()
        out = {}
        for ser in r.json().get("Results", {}).get("series", []):
            pts = {pd.Timestamp(f"{x['year']}-{x['period'][1:]}-01"): float(x["value"]) for x in ser.get("data", [])
                   if x.get("period", "").startswith("M") and x["period"] != "M13" and x.get("value") not in (None, "-")}
            if pts:
                out[ser["seriesID"]] = pd.Series(pts).sort_index()
        return out
    except Exception as e:  # noqa: BLE001
        log(f"  BLS: {e}")
        return {}


def back(s, days):
    """ค่าใน series ณ ราว `days` วันก่อนจุดล่าสุด"""
    t = s.index[-1] - pd.Timedelta(days=days)
    s2 = s[s.index <= t]
    return float(s2.iloc[-1]) if len(s2) else None


def macro(C):
    m = {}
    f = nyfed_effr()
    if f is not None:
        m["fed"] = {"v": rnd(f.iloc[-1]), "d6": rnd(f.iloc[-1] - (back(f, 182) or f.iloc[0])), "at": f.index[-1].strftime("%Y-%m-%d")}
    B = bls(["CUUR0000SA0", "LNS14000000"])
    c = B.get("CUUR0000SA0")
    if c is not None and len(c) > 19:
        yoy = ((c / c.shift(12) - 1) * 100).dropna()
        m["cpi"] = {"v": rnd(yoy.iloc[-1], 1), "d6": rnd(yoy.iloc[-1] - (back(yoy, 182) or yoy.iloc[0]), 1), "at": yoy.index[-1].strftime("%Y-%m")}
    u = B.get("LNS14000000")
    if u is not None and len(u) > 13:
        m["unemp"] = {"v": rnd(u.iloc[-1], 1), "low12": rnd(u.iloc[-13:-1].min(), 1), "at": u.index[-1].strftime("%Y-%m")}
    y = C["^TNX"].dropna() if "^TNX" in C else None
    if y is not None and len(y) > 70:
        m["y10"] = {"v": rnd(y.iloc[-1]), "d3": rnd(y.iloc[-1] - y.iloc[-64]), "at": y.index[-1].strftime("%Y-%m-%d")}
        b3 = C["^IRX"].dropna() if "^IRX" in C else None
        if b3 is not None and len(b3) > 70:
            cv = (y - b3).dropna()
            m["curve"] = {"v": rnd(cv.iloc[-1]), "d3": rnd(cv.iloc[-1] - cv.iloc[-64]), "at": cv.index[-1].strftime("%Y-%m-%d"), "k": "3m"}
    return m


def closes(tickers):
    df = yf.download(tickers, period="1y", interval="1d", auto_adjust=True, progress=False, threads=True, group_by="column")
    if df is None or df.empty:
        return pd.DataFrame()
    c = df["Close"] if "Close" in df else df
    if isinstance(c, pd.Series):
        c = c.to_frame(tickers[0])
    return c


def ret(s, days):
    s = s.dropna()
    if len(s) < days + 1:
        return None
    return float(s.iloc[-1] / s.iloc[-1 - days] - 1) * 100


def main():
    full = "--all" in sys.argv
    data = json.loads(DATA.read_text(encoding="utf-8"))
    rows = data.get("stocks", [])
    syms = [r["symbol"] for r in rows]
    sector = {r["symbol"]: r.get("sector") for r in rows}
    try:
        old = json.loads(OUT.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        old = {}
    S = {k: v for k, v in (old.get("s") or {}).items() if k in sector}
    today = datetime.now(timezone.utc).date()

    # ราคา 1 ปี: หุ้นทุกตัว + กองทุนรายกลุ่ม + SPY (ครั้งเดียว)
    etfs = list(SECTOR_ETF.values())
    tick = [yahoo(s) for s in syms] + etfs + ["SPY", "^TNX", "^IRX"]
    log(f"ดึงราคา {len(tick)} ตัว")
    C = closes(tick)
    spy = C["SPY"] if "SPY" in C else None
    spy3 = ret(spy, 63) if spy is not None else None
    secs = []
    for th, e in SECTOR_ETF.items():
        if e not in C:
            continue
        s = C[e].dropna()
        if len(s) < 200:
            continue
        r3 = ret(s, 63)
        secs.append({"k": th, "etf": e, "r1": rnd(ret(s, 21), 1), "r3": rnd(r3, 1),
                     "rs3": rnd(r3 - spy3, 1) if r3 is not None and spy3 is not None else None,
                     "up200": bool(s.iloc[-1] > s.iloc[-200:].mean())})
    for s in syms:
        y = yahoo(s)
        if y in C and spy3 is not None:
            r3 = ret(C[y], 63)
            if r3 is not None:
                S.setdefault(s, {})["rs3"] = rnd(r3 - spy3, 1)

    # หมุนเวียน: ตัวที่ยังไม่เคยดึงก่อน แล้วตัวที่เก่าที่สุด
    order = sorted(syms, key=lambda s: (S.get(s, {}).get("at") or "0000"))
    todo = order if full else order[:BATCH]
    since60 = (today - timedelta(days=60)).isoformat()
    since180 = (today - timedelta(days=180)).isoformat()
    since14 = (today - timedelta(days=14)).isoformat()
    pool, ok = [], 0
    for i, s in enumerate(todo):
        tk = yf.Ticker(yahoo(s))
        o = S.setdefault(s, {})
        got = False
        e = est(tk)
        if e:
            o["ev"] = e
            got = True
        a = analysts(tk, since60)
        if a is not None:
            o["an"] = a
            got = True
        ins = insiders(tk, since180)
        if ins is not None:
            o["ins"] = ins
            got = True
        nw = news_items(yahoo(s))
        pool += nw
        rec = [x for x in nw if x[3] >= since14]
        if nw:
            tones = [tone(x[0]) for x in rec]
            o["nw"] = {"n": len(rec), "t": rnd(sum(tones) / len(tones), 2) if tones else None,
                       "h": [[x[0], x[1], x[2], x[3], tone(x[0])] for x in sorted(nw, key=lambda x: x[3], reverse=True)[:3]]}
            got = True
        if got:
            o["at"] = today.isoformat()
            ok += 1
        if (i + 1) % 25 == 0:
            log(f"  {i + 1}/{len(todo)} (ได้ข้อมูล {ok})")
        time.sleep(0.3)
    log(f"สัญญาณรายตัว {ok}/{len(todo)}")

    # ประเด็นข่าว: นับหัวข่าว 7 วันล่าสุดเทียบ 7 วันก่อนหน้า
    for t in MARKET_NEWS:
        pool += news_items(t)
        time.sleep(0.3)
    seen, uniq = set(), []
    for x in pool:
        if x[0] not in seen:
            seen.add(x[0])
            uniq.append(x)
    d7 = (today - timedelta(days=7)).isoformat()
    themes = []
    for key, th, rx in THEMES:
        r = re.compile(rx, re.I)
        hit = [x for x in uniq if r.search(x[0])]
        now = [x for x in hit if x[3] >= d7]
        prev = [x for x in hit if since14 <= x[3] < d7]
        tn = [tone(x[0]) for x in now]
        themes.append({"k": key, "th": th, "n": len(now), "n0": len(prev),
                       "tone": rnd(sum(tn) / len(tn), 2) if tn else None,
                       "h": [[x[0], x[1], x[2], x[3]] for x in sorted(now, key=lambda x: x[3], reverse=True)[:3]]})
    themes.sort(key=lambda t: t["n"], reverse=True)
    TH = [x for x in (old.get("thist") or []) if x.get("d") != today.isoformat()][-29:]
    if len(uniq) >= 30:
        TH.append({"d": today.isoformat(), "N": len(uniq), "c": {t["k"]: t["n"] for t in themes}})
    for t in themes:
        t["sh"] = rnd(t["n"] / len(uniq) * 100, 1) if uniq else None
        prev = [x["c"].get(t["k"], 0) / x["N"] * 100 for x in TH[:-1][-14:] if x.get("N")]
        if len(prev) >= 3 and t["sh"] is not None:
            base = sum(prev) / len(prev)
            t["tr"] = rnd(t["sh"] / base - 1, 2) if base > 0 else None

    out = {
        "updated": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "asOf": data.get("asOf"),
        "macro": {**(old.get("macro") or {}), **macro(C)},
        "spy": {"r1": rnd(ret(spy, 21), 1) if spy is not None else None, "r3": rnd(spy3, 1)},
        "sectors": sorted(secs, key=lambda x: -(x["rs3"] or -99)) or old.get("sectors", []),
        "themes": themes if len(uniq) >= 30 else old.get("themes", themes),
        "news": len(uniq),
        "thist": TH,
        "s": S,
    }
    OUT.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    log(f"เขียน {OUT} แล้ว ({len(S)} ตัว, หัวข่าว {len(uniq)})")


if __name__ == "__main__":
    main()
