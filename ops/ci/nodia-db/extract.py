"""Read a verified Actions ZIP into a new private directory without restoring links or permissions."""

import io
import json
from pathlib import Path
import re
import stat
import sys
from zipfile import ZIP_DEFLATED, ZIP_STORED, ZipFile


def validate(entries, limits):
    if not 1 <= len(entries) <= limits["entries"]:
        raise ValueError("entry count")
    seen = set()
    total = 0
    directories = {"site", "site/assets", "site/licenses"}
    for item in entries:
        name = item.filename
        if item.orig_filename != name or not name.isascii() or len(name) > 240:
            raise ValueError("invalid path")
        key = name.removesuffix("/").lower()
        if key in seen or item.flag_bits & 1 or item.compress_type not in (ZIP_STORED, ZIP_DEFLATED):
            raise ValueError("duplicate, encrypted or unsupported entry")
        seen.add(key)
        kind = stat.S_IFMT(item.external_attr >> 16)
        if item.external_attr & 0x400:  # Windows reparse point.
            raise ValueError("invalid attributes")
        if item.is_dir():
            if name[:-1] not in directories or kind not in (0, stat.S_IFDIR) or item.file_size:
                raise ValueError("invalid directory")
            continue
        if kind not in (0, stat.S_IFREG) or item.external_attr & 0x10:
            raise ValueError("invalid file type")
        if name != "manifest.json":
            parent, _, leaf = name.rpartition("/")
            if parent not in directories or not re.fullmatch(r"[\w-][\w.-]*[\w-]", leaf):
                raise ValueError("invalid site path")
            if re.fullmatch(r"CON|PRN|AUX|NUL|COM[0-9]|LPT[0-9]", leaf.split(".")[0].upper()):
                raise ValueError("invalid device name")
        limit = limits["manifest"] if name == "manifest.json" else limits["file"]
        total += item.file_size
        if not 0 < item.file_size <= limit or total > limits["total"] + limits["manifest"]:
            raise ValueError("size limit")


def extract(root, limits):
    with ZipFile(io.BytesIO(sys.stdin.buffer.read())) as archive:
        entries = archive.infolist()
        validate(entries, limits)
        for item in entries:
            if item.is_dir():
                continue
            target = root / item.filename
            target.parent.mkdir(parents=True, exist_ok=True)
            with archive.open(item) as source, target.open("xb") as destination:
                count = 0
                while chunk := source.read(128 * 1024):
                    count += len(chunk)
                    if count > item.file_size:
                        raise ValueError("size mismatch")
                    destination.write(chunk)
                if count != item.file_size:
                    raise ValueError("incomplete file")


if __name__ == "__main__":
    extract(Path(sys.argv[1]), json.loads(sys.argv[2]))
