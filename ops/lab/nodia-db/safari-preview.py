"""Check the immutable preview before opening it in the runner's native Safari."""

import hashlib
import json
import os
from pathlib import Path
import re
import subprocess

PICKER = Path(__file__).with_name("safari-picker.swift")
ARCHIVE = Path(__file__).resolve().parents[3] / ".tmp/nodia-db-fixtures/legacy-backup.zip"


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


def main():
    required("RUNNER_ENVIRONMENT", "github-hosted")
    required("RUNNER_OS", "macOS")
    origin = preview()
    if not ARCHIVE.is_file() or ARCHIVE.is_symlink():
        raise FileNotFoundError(ARCHIVE)
    digest = hashlib.sha256(ARCHIVE.read_bytes()).hexdigest()
    print("Synthetic disk ZIP", ARCHIVE.name, ARCHIVE.stat().st_size, digest, flush=True)
    subprocess.run(["open", "-a", "Safari", origin + "/"], check=True)
    subprocess.run(["swift", str(PICKER), origin, str(ARCHIVE)], check=True, timeout=180)
    if hashlib.sha256(ARCHIVE.read_bytes()).hexdigest() != digest:
        raise RuntimeError("Source ZIP changed")
    with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as report:
        report.write("Safari en macOS · ZIP sintético seleccionado dos veces en el panel "
                     "nativo del editor. Se verificaron tres elementos únicos y sus "
                     "rutas y títulos tras recargar. El ZIP original se conservó.\n\n"
                     f"Preview {origin} · SHA-256 del ZIP `{digest}`\n")


if __name__ == "__main__":
    main()
