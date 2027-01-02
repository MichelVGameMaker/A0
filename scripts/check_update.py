"""Real service worker, isolated loopback origin and synthetic session."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import re
from threading import Thread
from urllib.parse import urlsplit


def check_update(browser):
    root = Path(__file__).resolve().parents[1]
    worker = (root / "sw.js").read_text()
    version = re.search(r"CACHE_VERSION = '(v\d+)'", worker)[1]
    phase = "initial"

    class Handler(SimpleHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def end_headers(self):
            self.send_header("Cache-Control", "no-store")
            super().end_headers()

        def do_GET(self):
            path = urlsplit(self.path).path
            if phase == "upgrade" and path in ("/", "/index.html"):
                html = (root / "index.html").read_text().replace(
                    f'id="appVersion">{version}<', 'id="appVersion">v100000<')
                self.send_response(200)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.end_headers()
                self.wfile.write(html.encode())
            elif path == "/sw.js":
                source = worker if phase == "initial" else worker.replace(
                    "CACHE_VERSION = '" + version + "'", "CACHE_VERSION = 'v99999'")
                if phase == "upgrade":
                    source = source.replace("v99999", "v100000")
                self.send_response(200)
                self.send_header("Content-Type", "text/javascript")
                self.end_headers()
                self.wfile.write(source.encode())
            elif phase == "interrupted" and path == "/style.css":
                self.send_error(503)
            else:
                super().do_GET()

    with ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=root)) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        context = browser.new_context(viewport={"width": 390, "height": 844})
        try:
            page = context.new_page()
            page.set_default_timeout(20000)
            page.goto(f"http://127.0.0.1:{server.server_port}/")
            page.wait_for_selector("#screenSessions .day-cell.selected")
            page.wait_for_function("!!navigator.serviceWorker.controller")
            page.evaluate("""async () => {
                await db.saveSession({date:'2020-01-02', comments:'test A0', exercises:[]});
                localStorage.setItem('test-update','ok');
            }""")
            def update(title, expected):
                page.evaluate("App.openApplication()")
                page.click("#btnSettingsUpdate")
                page.click("#dlgConfirm [data-action=confirm]")
                page.wait_for_selector(f'#dlgConfirm[open] #dlgConfirmTitle:text-is("{title}")')
                assert expected in page.inner_text('#dlgConfirm [data-role=confirm-message]')
                assert page.is_hidden('#dlgConfirm [data-action=cancel]')
                page.click('#dlgConfirm [data-action=confirm]')
                page.wait_for_selector('#dlgConfirm', state="hidden")

            # v97 asks for a recalculation but does not store a previous version.
            page.evaluate("localStorage.setItem('ormRecalcPending','1')")
            page.reload()
            page.wait_for_selector('#dlgConfirm[open] #dlgConfirmTitle:text-is("Application rechargée")')
            assert version in page.inner_text('#dlgConfirm [data-role=confirm-message]')
            page.click('#dlgConfirm [data-action=confirm]')
            page.wait_for_selector('#dlgConfirm', state="hidden")
            update("Application à jour", version)
            phase = "interrupted"
            update("Échec de la mise à jour", version)
            result = page.evaluate("""async () => {
                const reg = await navigator.serviceWorker.ready;
                await reg.update();
                const sw = reg.installing;
                if (!sw) return 'failed';
                return new Promise(resolve => {
                    const check = () => {
                        if (['redundant','activated'].includes(sw.state)) resolve(sw.state);
                    };
                    sw.addEventListener('statechange',check);
                    check();
                });
            }""")
            assert result in ("redundant", "failed"), result
            assert await_style(page)
            # Simulate a damaged old shell. The new worker must restore it unaided.
            phase = "repair"
            page.evaluate(r"""async name => {
                const cache = await caches.open(name);
                for (const key of await cache.keys()) {
                    if (/\/(style\.css|init\.js)$/.test(new URL(key.url).pathname))
                        await cache.put(key, new Response('', {status:503}));
                }
            }""", "a0-cache-" + version)
            page.reload(wait_until="commit")
            page.wait_for_selector("#screenSessions .day-cell.selected")
            assert await_style(page)
            phase = "upgrade"
            update("Mise à jour réussie", "v100000")
            assert page.text_content("#appVersion") == "v100000"
            context.set_offline(True)
            page.reload()
            page.wait_for_selector("#screenSessions .day-cell.selected")
            assert await_style(page)
            assert page.is_hidden("#dlgConfirm")
            assert page.evaluate("localStorage.getItem('test-update')") == "ok"
            assert page.evaluate("async () => (await db.getSession('20200102')).comments_session_global") == "test A0"
        finally:
            context.close()
            server.shutdown()
    print("A0 · installation interrompue, récupération automatique et séance hors ligne vérifiées")


def await_style(page):
    return page.evaluate("""async () => {
        const response = await fetch(document.querySelector('link[rel=stylesheet]').href);
        return response.ok && getComputedStyle(document.documentElement)
            .getPropertyValue('--control-h').trim() === '44px';
    }""")
