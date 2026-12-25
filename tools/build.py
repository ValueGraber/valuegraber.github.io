"""Build docs/index.html from src/template.html + src/calcs.js (the /*CALCS*/ placeholder)."""
from pathlib import Path
R = Path(__file__).resolve().parent.parent
t = (R / "src/template.html").read_text(encoding="utf-8")
c = (R / "src/calcs.js").read_text(encoding="utf-8")
assert "/*CALCS*/" in t
for k, f in (("/*SPOTCORE*/", "spot-core.js"), ("/*SPOT*/", "spot.js"), ("/*TRADE*/", "trade.js"), ("/*OPTIONS*/", "options.js"), ("/*GTRADE*/", "gtrade.js"), ("/*SWING*/", "swing.js"), ("/*BTCOI*/", "btcoi.js"), ("/*WDCA*/", "wdca.js"), ("/*XSIG*/", "xsig.js"), ("/*BUY*/", "buy.js"), ("/*LISTS*/", "lists.js"), ("/*DESK*/", "desk.js"), ("/*MIX*/", "mix.js"), ("/*WIN*/", "win.js"), ("/*PANEL*/", "panel.js")):
    assert k in t
    t = t.replace(k, (R / "src" / f).read_text(encoding="utf-8").replace("if (typeof module !== 'undefined') module.exports = SPC;", ""))
import hashlib, json
out = t.replace("/*CALCS*/", c)
ver = hashlib.sha1(out.encode("utf-8")).hexdigest()[:10]
assert "/*BUILD*/" in out
(R / "docs/index.html").write_text(out.replace("/*BUILD*/", ver), encoding="utf-8", newline="\n")
(R / "docs/version.json").write_text(json.dumps({"v": ver}), encoding="utf-8")
print("built docs/index.html", len(t) // 1024, "KB template")
