"""Ricostruisce l'app pubblicata (index.html, sw.js, manifest, icone) dai sorgenti.
Uso, dalla cartella principale dell'archivio:  python3 strumenti/crea_app.py
Prima di pubblicare aumenta VER in strumenti/pwa.py e VERSIONE in sorgenti/comune.js."""
import pathlib, subprocess, sys, tempfile
radice = pathlib.Path(__file__).resolve().parent.parent
with tempfile.TemporaryDirectory() as t:
    unico = pathlib.Path(t) / "Verbali offline.html"
    subprocess.run([sys.executable, "-I", str(radice / "strumenti/build.py"), str(radice / "sorgenti"), str(radice / "risorse"), str(unico)], check=True)
    subprocess.run([sys.executable, "-I", str(radice / "strumenti/pwa.py"), str(unico), str(radice / "risorse"), str(radice)], check=True)
print("Fatto: index.html, sw.js, manifest e icone aggiornati nella cartella principale.")
