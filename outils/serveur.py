"""Sert l'application sur ce PC uniquement (127.0.0.1), pour l'essayer sans la mettre en ligne."""
import http.server, functools, pathlib, sys, webbrowser, subprocess, os
PORT = 8137
class H(http.server.SimpleHTTPRequestHandler):
    # Les types du registre Windows sont parfois faux : on les fixe ici.
    extensions_map = {"": "application/octet-stream", ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml",
                      ".wasm": "application/wasm", ".png": "image/png", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json", ".txt": "text/plain; charset=utf-8"}
    def end_headers(self):
        self.send_header("Cache-Control", "no-cache"); super().end_headers()
    def log_message(self, *a): pass
url = f"http://localhost:{PORT}/"
def ouvrir():
    for base in ("ProgramFiles(x86)", "ProgramFiles"):
        e = pathlib.Path(os.environ.get(base, ""), "Microsoft/Edge/Application/msedge.exe")
        if e.exists(): return subprocess.Popen([str(e), "--app=" + url])
    webbrowser.open(url)
class S(http.server.ThreadingHTTPServer):
    allow_reuse_address = False
    request_queue_size = 128  # la page demande beaucoup de fichiers à la fois
try: s = S(("127.0.0.1", PORT), functools.partial(H, directory=str(pathlib.Path(__file__).parent.parent)))
except OSError: s = None  # déjà lancé : on ouvre juste la fenêtre
if "--sans-fenetre" not in sys.argv: ouvrir()
if s:
    print("Échec et Libre est ouvert. Ferme cette fenêtre noire quand tu as fini de jouer.")
    try: s.serve_forever()
    except KeyboardInterrupt: pass
