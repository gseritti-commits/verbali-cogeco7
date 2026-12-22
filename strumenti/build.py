import base64, json, sys, pathlib
src = pathlib.Path(sys.argv[1]); res = pathlib.Path(sys.argv[2]); out = pathlib.Path(sys.argv[3])
html = (src/"index.html").read_text()
def d(name, mime): return f"data:{mime};base64," + base64.b64encode((res/name).read_bytes()).decode()
ris = {f"img/{n}.png": d(f"{n}.png", "image/png") for n in ["logo", "sette", "sette_tenue"]}
ris.update({f"lib/Montserrat-{n}.ttf": d(f"Montserrat-{n}.ttf", "font/ttf") for n in ["Regular", "Bold"]})
def lib(n):
    t = (res/n).read_text()
    assert "</script" not in t.lower() and "<script" not in t.lower()
    return t
lic = (res/"pdfmake-LICENSE.txt").read_text() + "\n" + (res/"docx-LICENSE.txt").read_text()
scripts = "\n".join([
  "<script>window.RISORSE = " + json.dumps(ris) + ";</script>",
  *[f"<script>\n{(src/n).read_text()}\n</script>" for n in ["comune.js", "correttore.js", "firma.js", "modulo.js", "app.js"]],
  f'<script type="text/plain" id="lib-pdfmake">\n{lib("pdfmake.min.js")}\n</script>',
  f'<script type="text/plain" id="lib-docx">\n{lib("docx.js")}\n</script>',
  "<!-- Licenze delle librerie incluse (pdfmake, docx), entrambe MIT:\n" + lic.replace("--", "- -") + "\n-->",
])
html = html.replace("/*STILE*/", (src/"style.css").read_text()).replace("/*LOGO*/", ris["img/logo.png"]).replace("<!--SCRIPT-->", scripts)
out.write_text(html)
print(out, out.stat().st_size)
