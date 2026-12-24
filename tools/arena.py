"""สนามคัดหุ้นเดือนละ 1 ตัว → docs/arena.json (verdict.py เรียกให้ทุกวัน เลือกใหม่เฉพาะวันทำการแรกของเดือน)
กติกาล็อก 24 ธ.ค. 2569 ห้ามแก้โดยไม่ทดสอบใหม่: กำไรบวก ยอดขายไม่ลด หนี้ ≤ 3 เท่า ราคาต่ำกว่ามูลค่า ≥ 25% แล้วเลือกคะแนน 5 ด่านสูงสุด
ไม่ซ้ำใน 12 เดือน ไม่เกิน 3 ตัวต่อหมวด ขายเมื่อราคา ≥ 120% ของมูลค่า หรือพื้นฐานพัง หรือครบ 5 ปี (ดูตอนขึ้นเดือนใหม่)
ย้อนหลัง มิ.ย. 2555 – ต.ค. 2569: 2.97 เท่า เทียบ S&P 500 3.01 เท่า ถือ 3 ปีชนะดัชนี 42% = ไม่ผ่าน จึงต้องแสดงผลนี้คู่กับชื่อหุ้นเสมอ
log เพิ่มอย่างเดียว ห้ามแก้ผู้ชนะย้อนหลัง"""
import json
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "docs" / "arena.json"


def gone(m):
    if m["fair"] <= 0 or 1 / m["fair"] >= 1.2:
        return "ราคาเกินมูลค่าแล้ว"
    if m["ni"] <= 0:
        return "ขาดทุน"
    if m["lev"] > 4:
        return "หนี้มากไป"
    if m["rg"] < -0.1:
        return "ยอดขายลดแรง"
    return None


def update(M, rows, asof, spy):
    """M = ตัวเลขที่ให้คะแนนแล้ว {ชื่อ: ...}, rows = ราคาและหมวดจาก data.json"""
    A = json.loads(OUT.read_text(encoding="utf-8"))
    log, month = A["log"], asof[:7]
    if log and log[-1]["m"] >= month:
        return log[-1]
    for x in log:
        if x["s"] and "out" not in x and x["s"] in rows:
            why = gone(M[x["s"]]) if x["s"] in M else None
            if not why and int(month[:4]) * 12 + int(month[5:]) - int(x["m"][:4]) * 12 - int(x["m"][5:]) >= 60:
                why = "ครบ 5 ปี"
            if why:
                x["out"] = {"d": asof, "p": rows[x["s"]]["price"], "spy": spy, "why": why}
    recent = (A["hist"] + [x["s"] for x in log])[-12:]
    count = {}
    for s in recent:
        if s in rows:
            count[rows[s]["sector"]] = count.get(rows[s]["sector"], 0) + 1
    left, n = list(M), [len(M)]
    for ok in (lambda m: m["ni"] > 0, lambda m: m["rg"] >= 0, lambda m: m["lev"] <= 3, lambda m: m["fair"] >= 4 / 3):
        left = [s for s in left if ok(M[s])]
        n.append(len(left))
    left = [s for s in sorted(left, key=lambda s: (-M[s]["score"], s)) if s not in recent and count.get(rows[s]["sector"], 0) < 3]
    s = left[0] if left else None
    new = {"m": month, "d": asof, "s": s, "n": n, "spy": spy}
    if s:
        new.update(p=rows[s]["price"], fair=round(M[s]["fair"] * rows[s]["price"], 2), sc=round(M[s]["score"]))
    log.append(new)
    OUT.write_text(json.dumps(A, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return new
