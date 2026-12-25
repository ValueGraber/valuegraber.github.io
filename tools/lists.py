"""รายชื่อหุ้นกลุ่มละไม่เกิน 10 ตัว แยกซิ่ง (race) กับถือยาว (long) → docs/lists.json
verdict.py เรียกทุกวัน: เลือกชุดใหม่วันทำการแรกของเดือน เช็กจุดขายของทุกชุดทุกวัน
กติกาล็อก 24 ธ.ค. 2569 ห้ามแก้โดยไม่ทดสอบใหม่ ทั้งสองกลุ่ม: กำไรบวก หนี้ ≤ 3 เท่า เหนือค่าเฉลี่ย 200 วัน ไม่เกิน 3 ตัวต่อหมวด ซื้อเท่ากันทุกตัว
race: ยอดขายโต ≥ 10% ห่างจุดสูงสุดปีไม่เกิน 15% ผันผวนอันดับ 50–90% เรียงแรงราคา 12 เดือน ขายเมื่อต่ำกว่าสูงสุด 25% หรือครบ 12 เดือน
long: ยอดขายโต ≥ 5% เรียงคะแนนงบ 5 ด่าน ขายเมื่อขาดทุนทั้งปี หนี้ > 4 เท่า ยอดขายลดเกิน 10% หรือครบ 3 ปี
ย้อนหลังเฉลี่ย 4 วันเลือก: race เหนือ S&P 500 2.7% ต่อชุด (2562 มา 1.8%) ชนะ 52% ของชุด = ผ่านเกณฑ์
long เหนือ 6.9% ต่อ 3 ปี แต่ 2562 มาแพ้ 8.1% = ไม่ผ่าน ต้องแสดงผลนี้คู่กับรายชื่อเสมอ ชุดเก่าเพิ่มอย่างเดียว ห้ามแก้ย้อนหลัง"""
import json
from pathlib import Path

try:
    from tools import racer
except ImportError:
    import racer

OUT = Path(__file__).resolve().parent.parent / "docs" / "lists.json"
RULES = {
    "race": ((lambda m: m["ni"] > 0 and m["lev"] <= 3, lambda m: m["rg"] >= 0.10, lambda m: m["ma"] > 1 and m["hi"] >= 0.85, lambda m: 0.5 <= m["vr"] <= 0.9), "m12", 1),
    "long": ((lambda m: m["ni"] > 0 and m["lev"] <= 3, lambda m: m["rg"] >= 0.05, lambda m: m["ma"] > 1), "score", 3),
}


def broken(m):
    if m["ni"] <= 0:
        return "ขาดทุน"
    if m["lev"] > 4:
        return "หนี้มากไป"
    if m["rg"] < -0.1:
        return "ยอดขายลดแรง"
    return None


def choose(F, rows, kind):
    gates, key, _ = RULES[kind]
    left, n, count, out = list(F), [len(F)], {}, []
    for ok in gates:
        left = [s for s in left if ok(F[s])]
        n.append(len(left))
    for s in sorted(left, key=lambda s: (-F[s][key], s)):
        g = rows[s]["sector"]
        if count.get(g, 0) < 3 and len(out) < 10:
            count[g] = count.get(g, 0) + 1
            out.append(s)
    return out, n


def update(M, rows, asof, spy):
    try:
        A = json.loads(OUT.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        A = {"race": [], "long": []}
    if A.get("asOf", "") >= asof:
        return "มีแล้ว"
    F = racer.enrich(M, rows)
    for kind, (_, _, years) in RULES.items():
        for b in A[kind]:
            end = f"{int(b['d'][:4]) + years}{b['d'][4:]}"
            for x in b["it"]:
                if "out" in x or x["s"] not in rows:
                    continue
                p = racer.follow(x, rows[x["s"]])
                if kind == "race":
                    why = "หลุดจุดขาย" if p <= x["top"] * racer.DROP else None
                else:
                    why = broken(M[x["s"]]) if x["s"] in M else None
                    if x["s"] in M:
                        x["rg"], x["lev"] = round(M[x["s"]]["rg"] * 100), round(M[x["s"]]["lev"], 1)
                why = why or ("ครบ 12 เดือน" if years == 1 else "ครบ 3 ปี") if why or asof >= end else None
                if why:
                    x["out"] = {"d": asof, "p": p, "spy": spy, "why": why}
        if len(F) >= 200 and not (A[kind] and A[kind][-1]["m"] >= asof[:7]):
            names, n = choose(F, rows, kind)
            A[kind].append({"m": asof[:7], "d": asof, "spy": spy, "n": n, "it": [
                {"s": s, "p": rows[s]["price"], "top": rows[s]["price"], "l": rows[s]["price"], "c": rows[s].get("marketCapB"),
                 "m12": round(F[s]["m12"] * 100), "rg": round(F[s]["rg"] * 100), "lev": round(F[s]["lev"], 1), "sc": round(F[s]["score"])} for s in names]})
    A["asOf"], A["spy"] = asof, spy
    OUT.write_text(json.dumps(A, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return {k: [x["s"] for x in A[k][-1]["it"]] if A[k] else [] for k in RULES}
