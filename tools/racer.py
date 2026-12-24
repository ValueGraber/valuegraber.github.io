"""ผู้ชนะสายกึ่งซิ่งเดือนละ 1 ตัว → docs/racer.json (verdict.py เรียกทุกวัน เลือกใหม่วันทำการแรกของเดือน เช็กจุดขายทุกวัน)
กติกาล็อก 24 ธ.ค. 2569 ห้ามแก้โดยไม่ทดสอบใหม่: กำไรบวก หนี้ ≤ 3 เท่า ยอดขายโต ≥ 10% ราคาเหนือค่าเฉลี่ย 200 วัน ห่างจุดสูงสุดปีไม่เกิน 15%
ผันผวนอันดับ 50–90% ของสนาม แล้วเลือกแรงราคา 12 เดือน (เว้นเดือนล่าสุด) สูงสุด ไม่ซ้ำใน 12 เดือน ไม่เกิน 3 ตัวต่อหมวด
ขายเมื่อปิดต่ำกว่าราคาสูงสุดตั้งแต่ซื้อ 25% หรือครบ 12 เดือน
ย้อนหลัง มิ.ย. 2555 – พ.ย. 2568 154 ไม้: กำไร 60% ชนะ S&P 500 49% เฉลี่ยเหนือดัชนี 7.8% ต่อไม้ เลื่อนวันเลือก 5/10/15 วันทำการเหลือ 2.9/2.0/2.4%
= ไม่ผ่านครบทุกเกณฑ์ จึงต้องแสดงผลนี้คู่กับชื่อหุ้นเสมอ log เพิ่มอย่างเดียว ห้ามแก้ผู้ชนะย้อนหลัง"""
import json
from bisect import bisect_left
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "docs" / "racer.json"
DROP = 0.75
GATES = (
    lambda m: m["ni"] > 0 and m["lev"] <= 3,
    lambda m: m["rg"] >= 0.10,
    lambda m: m["ma"] > 1 and m["hi"] >= 0.85,
    lambda m: 0.5 <= m["vr"] <= 0.9,
)


def follow(x, r):
    """ปรับราคาสูงสุดของไม้ที่ยังถือ x["c"] = มูลค่าบริษัทวันก่อน ใช้แยกการแตกหุ้นออกจากราคาร่วงจริง"""
    p, cap = r["price"], r.get("marketCapB")
    if x.get("l") and x.get("c") and cap:
        k = p / x["l"]
        if (k < 0.7 or k > 1.4) and 0.85 < cap / x["c"] < 1.15:
            x["p"], x["top"] = round(x["p"] * k, 2), round(x["top"] * k, 2)
    x["top"] = max(x["top"], p)
    x["l"], x["c"] = p, cap or x.get("c")
    return p


def enrich(M, rows):
    """เติมแรงราคา ระยะจากจุดสูงสุด เส้น 200 วัน และอันดับความผันผวน เฉพาะตัวที่ราคาครบ"""
    F = {s: {**m, "m12": rows[s]["m12"], "hi": rows[s]["hi"], "ma": rows[s]["price"] / rows[s]["ma200"]}
         for s, m in M.items() if rows[s].get("m12") is not None and rows[s].get("hi") and rows[s].get("ma200")}
    vols = sorted(m["vol"] for m in F.values())
    for m in F.values():
        m["vr"] = bisect_left(vols, m["vol"]) / len(vols)
    return F


def watch(x, r, asof, spy):
    p = follow(x, r)
    why = "หลุดจุดขาย" if p <= x["top"] * DROP else "ครบ 12 เดือน" if asof >= f"{int(x['d'][:4]) + 1}{x['d'][4:]}" else None
    if why:
        x["out"] = {"d": asof, "p": p, "spy": spy, "why": why}


def update(M, rows, asof, spy):
    """M = ตัวเลขงบ {ชื่อ: ...} จาก verdict_core, rows = ราคา ma200 m12 hi และหมวดจาก data.json"""
    A = json.loads(OUT.read_text(encoding="utf-8"))
    log, month = A["log"], asof[:7]
    if A.get("asOf", "") >= asof:
        return log[-1] if log else None
    for x in log:
        if x["s"] and "out" not in x and x["s"] in rows:
            watch(x, rows[x["s"]], asof, spy)
    F = enrich(M, rows)
    if len(F) >= 200 and not (log and log[-1]["m"] >= month):  # ข้อมูลราคาไม่ครบ = ยังไม่เลือก ลองใหม่วันถัดไป
        recent = (A["hist"] + [x["s"] for x in log])[-12:]
        count = {}
        for s in recent:
            if s in rows:
                count[rows[s]["sector"]] = count.get(rows[s]["sector"], 0) + 1
        left, n = list(F), [len(F)]
        for ok in GATES:
            left = [s for s in left if ok(F[s])]
            n.append(len(left))
        left = [s for s in sorted(left, key=lambda s: (-F[s]["m12"], s)) if s not in recent and count.get(rows[s]["sector"], 0) < 3]
        s = left[0] if left else None
        new = {"m": month, "d": asof, "s": s, "n": n, "spy": spy}
        if s:
            p, m = rows[s]["price"], F[s]
            new.update(p=p, top=p, l=p, c=rows[s].get("marketCapB"), m12=round(m["m12"] * 100), rg=round(m["rg"] * 100), lev=round(m["lev"], 1))
        log.append(new)
    A["asOf"] = asof
    OUT.write_text(json.dumps(A, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return log[-1] if log else None
