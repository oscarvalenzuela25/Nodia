"""Exercise the public Nodia DB preview in an isolated native Safari session."""

import base64
import http.client
import json
import os
from pathlib import Path
import re
import subprocess
import tempfile
import time
from urllib.parse import quote

ARCHIVE = Path(__file__).resolve().parents[3] / ".tmp/nodia-db-fixtures/legacy-backup.zip"
ELEMENT = "element-6066-11e4-a52e-4f735466cecf"
PORT = 4444
DOCUMENTS = {
    "Levantamiento de campo": "/diagrams/a7f84031-db86-43ab-9d51-9095f060095c",
    "Muestras antiguas": "/diagrams/legacy-diagram-number-42",
    "Revisión de sitio": "/templates/ec19309b-48fc-4b90-a429-09d157166d02",
}


def required(name, pattern):
    value = os.environ[name]
    if not re.fullmatch(pattern, value):
        raise ValueError(name)
    return value


def preview():
    deployment = required("DEPLOYMENT", r"[a-f0-9]{8}")
    host = f"{deployment}.nodia-db-editor.pages.dev"
    expected = {
        "source_sha": required("SOURCE_SHA", r"[a-f0-9]{40}"),
        "ci_run_id": required("CI_RUN_ID", r"[1-9][0-9]{0,19}"),
        "ci_run_attempt": required("CI_RUN_ATTEMPT", r"[1-9][0-9]{0,19}"),
    }
    # Use the runner's system certificate store and reject any redirect.
    response = subprocess.check_output([
        "curl", "--disable", "--silent", "--show-error", "--fail",
        "--max-time", "20", "--max-filesize", "1024", "--write-out", "%{http_code}",
        f"https://{host}/nodia-db-build.json",
    ])
    if response[-3:] != b"200" or json.loads(response[:-3]) != expected:
        raise RuntimeError("Preview build identity mismatch")
    print(host, expected, flush=True)
    return f"https://{host}"


def request(method, path, payload=None):
    connection = http.client.HTTPConnection("127.0.0.1", PORT, timeout=45)
    try:
        body = None if payload is None else json.dumps(payload)
        connection.request(method, path, body, {"Content-Type": "application/json"})
        response = connection.getresponse()
        value = json.loads(response.read())["value"]
        if response.status != 200:
            raise RuntimeError(f"{method} {path}: {value['error']} {value['message']}")
        return value
    finally:
        connection.close()


def wait_for(label, read):
    until = time.monotonic() + 20
    while time.monotonic() < until:
        result = read()
        if result:
            return result
        time.sleep(0.25)
    raise TimeoutError(label)


def exercise(session, origin, archive):
    root = "/session/" + session["sessionId"]
    capabilities = session["capabilities"]
    print(capabilities["browserName"], capabilities["browserVersion"], flush=True)
    if capabilities["browserName"].lower() != "safari":
        raise RuntimeError("Expected native Safari")

    def post(endpoint, **payload):
        return request("POST", root + endpoint, payload)

    def js(script, *args):
        return post("/execute/sync", script=script, args=list(args))

    def find(selector, text="", label=""):
        return wait_for(text or label or selector, lambda: js("""
            return Array.from(document.querySelectorAll(arguments[0])).find(el =>
              !el.disabled && (el.type === 'file' || el.getClientRects().length) &&
              (!arguments[1] || el.textContent.trim() === arguments[1]) &&
              (!arguments[2] || el.getAttribute('aria-label') === arguments[2])
            ) || null;
        """, selector, text, label))

    def element(selector, text="", label=""):
        return "/element/" + quote(find(selector, text, label)[ELEMENT], safe="")

    def click(text):
        post(element("button", text) + "/click")

    def notice(message):
        wait_for(message, lambda: js("""
            return document.querySelector('[role=dialog]')?.innerText.includes(arguments[0]);
        """, message))

    def inventory():
        actual = js("""
            return Array.from(document.querySelectorAll('[role=dialog] button[aria-label^="Abrir "]:not(:disabled)'),
              b => b.getAttribute('aria-label').slice(6));
        """)
        return sorted(actual) == sorted(DOCUMENTS)

    # Separate a driver that can only see file metadata from an application error.
    post("/url", url=origin + "/")
    if js("return location.origin") != origin:
        raise RuntimeError("Unexpected redirect")
    control = js("""
        const input = document.createElement('input');
        input.type = 'file';
        input.id = 'safari-file-preflight';
        document.body.appendChild(input);
        return input;
    """)
    post("/element/" + quote(control[ELEMENT], safe="") + "/value", text=str(archive))
    wait_for("Safari file selection", lambda: js("""
        return document.getElementById('safari-file-preflight')?.files.length === 1;
    """))
    js("""
        const file = document.getElementById('safari-file-preflight').files[0];
        file.arrayBuffer().then(data => window.readResult = data.byteLength,
                                error => window.readResult = error.name);
    """)
    result = wait_for("Safari file preflight", lambda: js("return window.readResult || null"))
    print("Native file control:", result, flush=True)
    driver_blocked = result == "NotReadableError"
    if driver_blocked:
        print("::warning::SafariDriver returned NotReadableError on an independent file input. "
              "Testing ZIP handling with synthetic bytes only. Native file selection remains unverified.")
    elif result != archive.stat().st_size:
        raise RuntimeError("SafariDriver cannot read the local test archive")

    post("/url", url=origin + "/")
    if js("return location.origin") != origin:
        raise RuntimeError("Unexpected redirect")
    js("localStorage.setItem('app_language','es')")
    post("/refresh")
    click("Mis diagramas")
    notice("Todavía no hay diagramas guardados")
    if js("return typeof window.showDirectoryPicker === 'function'"):
        raise RuntimeError("Safari now offers directory selection; review fallback coverage")
    notice("Este navegador no permite conectar carpetas")
    for message in ("3 importados", "Esta importación ya se aplicó"):
        if js("return location.origin") != origin:
            raise RuntimeError("Unexpected file input origin")
        upload = find('[role=dialog] input[type=file][accept*=".zip"]')
        if driver_blocked:
            # Only exercise the editor with the fixed synthetic fixture. Do not simulate
            # picker success or substitute bytes after an application failure.
            js("""
                const input = arguments[0];
                const bytes = Uint8Array.from(atob(arguments[1]), c => c.charCodeAt(0));
                const transfer = new DataTransfer();
                transfer.items.add(new File([bytes], "legacy-backup.zip", {type: "application/zip"}));
                input.files = transfer.files;
                input.dispatchEvent(new Event("change", {bubbles: true}));
            """, upload, base64.b64encode(archive.read_bytes()).decode("ascii"))
        else:
            post("/element/" + quote(upload[ELEMENT], safe="") + "/value", text=str(archive))
        click("Aplicar importación")
        notice(message)
        click("Volver a Mis diagramas")
        wait_for("Three unique documents", inventory)
        print(message, flush=True)

    for title, route in DOCUMENTS.items():
        post(element("button", label="Abrir " + title) + "/click")
        find("h1", title)
        post("/refresh")
        find("h1", title)
        if js("return location.origin + location.pathname") != origin + route:
            raise RuntimeError(f"Unexpected route for {title}")
        print("Reopened", route, flush=True)
        click("Mis diagramas")
        wait_for("Reopened library", inventory)

    if "GITHUB_STEP_SUMMARY" in os.environ:
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as report:
            report.write(f"Safari {capabilities['browserVersion']} · ZIP sintético restaurado dos veces. "
                         "Tres identidades únicas verificadas tras recargar.\n\n")
            report.write("Selector nativo pendiente por NotReadableError en el control independiente. "
                         "Se usó un File sintético en memoria.\n" if driver_blocked else
                         "Archivo seleccionado y leído desde disco mediante SafariDriver.\n")


def main():
    origin = preview()
    if not ARCHIVE.is_file():
        raise FileNotFoundError(ARCHIVE)
    driver = subprocess.Popen(["/usr/bin/safaridriver", "-p", str(PORT)])
    try:
        def ready():
            if driver.poll() is not None:
                raise RuntimeError("SafariDriver exited")
            try:
                return request("GET", "/status")["ready"]
            except ConnectionRefusedError:
                return False

        wait_for("SafariDriver ready", ready)
        session = request("POST", "/session", {"capabilities": {"alwaysMatch": {"browserName": "safari"}}})
        try:
            downloads = Path.home() / "Downloads"
            downloads.mkdir(exist_ok=True)
            with tempfile.TemporaryDirectory(dir=downloads) as directory:
                archive = Path(directory).resolve() / ARCHIVE.name
                archive.write_bytes(ARCHIVE.read_bytes())
                exercise(session, origin, archive)
        finally:
            request("DELETE", "/session/" + session["sessionId"])
    finally:
        driver.terminate()
        driver.wait(timeout=10)


if __name__ == "__main__":
    main()
