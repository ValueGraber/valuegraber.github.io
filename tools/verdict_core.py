"""กฎ "ซื้อ / ไม่ซื้อ" หุ้นรายตัวจากงบ SEC ใช้ไฟล์เดียวกันทั้งทดสอบย้อนหลังและใช้จริง ห้ามแก้ตัวเลขเกณฑ์โดยไม่ทดสอบใหม่
F = {ช่อง: [[ลำดับแท็ก, เริ่ม, สิ้นสุด, ค่า, วันที่ยื่น, เลขเอกสาร], ...]} ใช้เฉพาะแถวที่ยื่นแล้ว ณ วันตัดสิน"""
from datetime import date

RULE = {"score": 70, "mos": 1 / 3, "lev": 3.0, "r": 0.09, "gmax": 0.05, "gt": 0.025, "n": 10, "sec": 2}
TAG = {
    "cfo": ["NetCashProvidedByUsedInOperatingActivitiesContinuingOperations", "NetCashProvidedByUsedInOperatingActivities"],
    # เงินลงทุน: ใช้ capex ถ้ามี ไม่มีใช้ capalt + capog (บริษัทน้ำมันแยกค่าขุดเจาะไว้อีกช่อง) ไม่มีเลย = ไม่ตัดสิน
    "capex": ["PaymentsToAcquirePropertyPlantAndEquipment", "PaymentsToAcquireProductiveAssets"],
    "capalt": ["PaymentsToAcquireOtherPropertyPlantAndEquipment", "PaymentsToAcquireOtherProductiveAssets", "PaymentsForCapitalImprovements", "PaymentsForConstructionInProcess", "PaymentsToAcquireMachineryAndEquipment", "PaymentsForProceedsFromProductiveAssets"],
    "capog": ["PaymentsToAcquireOilAndGasPropertyAndEquipment", "PaymentsToExploreAndDevelopOilAndGasProperties"],
    "sbc": ["ShareBasedCompensation", "AllocatedShareBasedCompensationExpense"],
    "ni": ["NetIncomeLoss", "ProfitLoss"],
    "rev": ["RevenueFromContractWithCustomerExcludingAssessedTax", "Revenues", "SalesRevenueNet", "RevenueFromContractWithCustomerIncludingAssessedTax", "SalesRevenueGoodsNet"],
    "op": ["OperatingIncomeLoss"],
    "pre": ["IncomeLossFromContinuingOperationsBeforeIncomeTaxesExtraordinaryItemsNoncontrollingInterest", "IncomeLossFromContinuingOperationsBeforeIncomeTaxesMinorityInterestAndIncomeLossFromEquityMethodInvestments"],
    "int": ["InterestExpense", "InterestExpenseNonoperating", "InterestExpenseDebt"],
    "da": ["DepreciationDepletionAndAmortization", "DepreciationAmortizationAndAccretionNet", "DepreciationAndAmortization"],
    "sh": ["WeightedAverageNumberOfDilutedSharesOutstanding"],
    "assets": ["Assets"], "cash": ["CashAndCashEquivalentsAtCarryingValue"],
    "ltd": ["LongTermDebtNoncurrent", "LongTermDebtAndCapitalLeaseObligations", "LongTermDebt"],
    "std": ["DebtCurrent", "LongTermDebtCurrent", "LongTermDebtAndCapitalLeaseObligationsCurrent", "ShortTermBorrowings"],
}
_C = {}


def dd(s):
    if s not in _C:
        _C[s] = date.fromisoformat(s).toordinal()
    return _C[s]


def _known(rows, day):
    """{ลำดับแท็ก: {(เริ่ม, สิ้นสุด): ค่าที่ยื่นล่าสุดไม่เกินวันตัดสิน}}"""
    out = {}
    for i, a, b, v, filed, _ in rows or []:
        if dd(filed) <= day:
            m = out.setdefault(i, {})
            k = (dd(a) if a else None, dd(b))
            if k not in m or m[k][1] <= filed:
                m[k] = (v, filed)
    return out


def ttm(rows, day, endmax=10**9):
    """(ค่า 12 เดือนล่าสุด, วันสิ้นสุด)"""
    best = None
    for i, m in sorted(_known(rows, day).items()):
        ann = [k for k in m if k[0] and 350 <= k[1] - k[0] <= 380 and k[1] <= endmax]
        if not ann:
            continue
        a = max(ann, key=lambda k: k[1])
        v, end = m[a][0], a[1]
        ys = [k for k in m if k[0] and abs(k[0] - a[1]) <= 10 and 75 <= k[1] - k[0] <= 290 and k[1] <= endmax]
        for y in sorted(ys, key=lambda k: -k[1]):
            p = [k for k in m if k[0] and abs(k[0] - a[0]) <= 10 and abs((k[1] - k[0]) - (y[1] - y[0])) <= 10]
            if p:
                v, end = m[a][0] + m[y][0] - m[p[0]][0], y[1]
                break
        if best is None or end > best[1] + 20:
            best = (v, end)
    return best


def annuals(rows, day):
    """ค่ารายปี {วันสิ้นปีบัญชี: ค่า} จากแท็กที่ใหม่สุด เติมปีเก่าจากแท็กอื่น"""
    out = {}
    for i, m in sorted(_known(rows, day).items()):
        for k, v in m.items():
            if k[0] and 350 <= k[1] - k[0] <= 380 and not any(abs(e - k[1]) < 20 for e in out):
                out[k[1]] = v[0]
    return out


def inst(rows, day, at=None, tol=20):
    best = None
    for i, m in sorted(_known(rows, day).items()):
        for k, v in m.items():
            if at is not None and abs(k[1] - at) > tol:
                continue
            if best is None or k[1] > best[1]:
                best = (v[0], k[1])
    return best


def shares(rows, day):
    """(จำนวนหุ้นล่าสุด, เปลี่ยนจากปีก่อนในเอกสารเดียวกัน, วันที่ยื่น)"""
    rs = [r for r in rows or [] if r[1] and dd(r[4]) <= day and r[3] > 0]
    if not rs:
        return None
    last = max(rs, key=lambda r: (r[2], r[4], r[1]))
    n = dd(last[2]) - dd(last[1])
    old = [r for r in rs if r[5] == last[5] and abs(dd(last[2]) - dd(r[2]) - 365) <= 12 and abs(dd(r[2]) - dd(r[1]) - n) <= 12]
    return last[3], (last[3] / old[0][3] - 1 if old else None), dd(last[4])


def dcf(f, g):
    r, gt, v = RULE["r"], RULE["gt"], 0
    for y in range(1, 11):
        f *= 1 + g
        v += f / (1 + r) ** y
    return v + f * (1 + gt) / (r - gt) / (1 + r) ** 10


def base(F, day):
    """ตัวเลขจากงบล้วนๆ ไม่ใช้ราคา (เก็บไว้ใช้ซ้ำได้หลายวัน) หรือ (None, เหตุผล) ถ้างบไม่ครบ"""
    t = {k: ttm(F.get(k), day) for k in ("cfo", "capex", "capalt", "capog", "sbc", "ni", "rev", "op", "pre", "int", "da")}
    a, s = inst(F.get("assets"), day), shares(F.get("sh"), day)
    if not (t["cfo"] and t["ni"] and t["rev"] and a and s and s[1] is not None):
        return None, "งบใน SEC ไม่ครบ"
    end = a[1]
    if day - end > 230 or any(end - t[k][1] > 100 for k in ("cfo", "ni", "rev")):
        return None, "งบเก่าเกินไป"
    if abs(s[1]) > 0.3:
        return None, "จำนวนหุ้นเปลี่ยนมากผิดปกติ"
    x = lambda k: t[k][0] if t[k] and end - t[k][1] <= 100 else 0
    live = lambda k: t[k] and end - t[k][1] <= 100
    if not (live("capex") or live("capalt") or live("capog")):
        return None, "ไม่มีตัวเลขเงินลงทุนใน SEC"
    fcf = t["cfo"][0] - (x("capex") if live("capex") else x("capalt") + x("capog"))
    net = fcf - x("sbc")
    a0 = inst(F.get("assets"), day, a[1] - 365)
    r0 = ttm(F.get("rev"), day, t["rev"][1] - 350)
    if not a0 or not r0 or r0[0] <= 0 or t["rev"][0] <= 0:
        return None, "งบใน SEC ไม่ครบ"
    ya, ca, c2, c3, sa, ra = (annuals(F.get(k), day) for k in ("cfo", "capex", "capalt", "capog", "sbc", "rev"))
    near = lambda m, e: next((v for k, v in m.items() if abs(k - e) < 20), 0)
    cap = {e: near(ca, e) or near(c2, e) + near(c3, e) for e in ya}
    yrs = [v - cap[e] - near(sa, e) for e, v in sorted(ya.items())[-3:] if cap[e]]
    es = sorted(ra)
    g = 0.0
    if len(es) >= 4 and ra[es[-4]] > 0 and ra[es[-1]] > 0:
        g = max(0.0, min(RULE["gmax"], (ra[es[-1]] / ra[es[-4]]) ** (1 / 3) - 1))
    low = min(net, sum(yrs) / len(yrs)) if yrs else net
    ltd, std, cash = (inst(F.get(k), day, a[1]) for k in ("ltd", "std", "cash"))
    debt = (ltd[0] if ltd else (abs(x("int")) / 0.05)) + (std[0] if std else 0) - (cash[0] if cash else 0)
    op = x("op") or (x("pre") + abs(x("int")))
    ebitda = op + x("da")
    return {
        "n": s[0], "nd": s[2], "net": net, "sh": s[1], "acc": (t["ni"][0] - fcf) / a[0], "ag": max(-0.05, a[0] / a0[0] - 1),
        "lev": (0 if debt <= 0 else 99) if ebitda <= 0 else max(0, debt / ebitda), "rg": t["rev"][0] / r0[0] - 1, "ni": t["ni"][0],
        "val": dcf(low, g) if low > 0 else 0, "end": a[1],
    }, None


def apply(b, price, vol, splits=()):
    """ใส่ราคาและความผันผวนวันนี้ลงบนตัวเลขงบ"""
    n = b["n"]
    for d, k in splits:
        if d > b["nd"]:
            n *= k
    cap = price * n
    return {**b, "vol": vol, "cap": cap, "y": b["net"] / cap, "fair": b["val"] / cap}


def score(M):
    """คะแนน 5 ด่านแบบเปอร์เซ็นไทล์ในสนาม {ชื่อ: ตัวเลข} → เพิ่ม p, score"""
    n = len(M)
    for k, up in (("y", 1), ("sh", 0), ("vol", 0), ("acc", 0), ("ag", 0)):
        vals = sorted(m[k] for m in M.values())
        import bisect
        for m in M.values():
            lo, hi = bisect.bisect_left(vals, m[k]), bisect.bisect_right(vals, m[k])
            p = 100 * (lo + hi) / 2 / n
            m.setdefault("p", []).append(p if up else 100 - p)
    for m in M.values():
        m["score"] = sum(m["p"]) / 5


def why_not(m):
    """เหตุผลที่ไม่ซื้อ เรียงตามความสำคัญ ว่าง = ผ่านทุกข้อ"""
    o = []
    if m["ni"] <= 0:
        o.append("ขาดทุน")
    if m["fair"] < 1 + RULE["mos"]:
        o.append("แพง")
    if m["lev"] > RULE["lev"]:
        o.append("หนี้มาก")
    if m["rg"] < 0:
        o.append("ยอดขายลด")
    if m["score"] < RULE["score"]:
        o.append("คุณภาพไม่ถึง")
    return o


def pick(M, sector):
    cnt, out = {}, []
    for s in sorted((s for s in M if not why_not(M[s])), key=lambda s: (-M[s]["score"], s)):
        if cnt.get(sector[s], 0) < RULE["sec"] and len(out) < RULE["n"]:
            cnt[sector[s]] = cnt.get(sector[s], 0) + 1
            out.append(s)
    return out
