"""Attach the pilot's own cgroup and retain referenced SDK owner generations."""

import argparse
import hashlib
from importlib.util import module_from_spec, spec_from_loader
import os
from pathlib import Path
import stat
from uuid import UUID


def load_host_helper():
    source = Path(__file__).resolve().parents[2] / "docs/evidence/scripts/attach-nodia-gemini-login-cgroup.py"
    expected = "e8b525c777446c69e0c67a90db29c0932a565b288cca7f88c422d28032c6a463"
    if os.geteuid() != 0 or source.resolve() != source:
        raise RuntimeError("root_or_host_helper_invalid")
    fd = os.open(source, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
    with os.fdopen(fd, "rb") as stream:
        info = os.fstat(stream.fileno())
        if not stat.S_ISREG(info.st_mode) or info.st_uid != 0 or info.st_mode & 0o022 or info.st_size > 65536:
            raise RuntimeError("host_helper_invalid")
        raw = stream.read(65537)
    if hashlib.sha256(raw).hexdigest() != expected:
        raise RuntimeError("host_helper_pin_mismatch")
    spec = spec_from_loader("nodia_pinned_cgroup_attacher", loader=None)
    helper = module_from_spec(spec)
    exec(compile(raw, str(source), "exec"), helper.__dict__)
    return helper


def sdk_root_references(pid: int, helper) -> set:
    directory = os.open(f"/proc/{pid}/root", os.O_RDONLY | os.O_DIRECTORY)
    try:
        for component in ("app", "session_state", "sdk_chat", "owners"):
            try:
                child = os.open(component, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW, dir_fd=directory)
            except FileNotFoundError:
                return set()
            os.close(directory)
            directory = child
        info = os.fstat(directory)
        helper.require(info.st_uid == helper.UID and not info.st_mode & 0o077, "sdk_journal_directory_unsafe")
        names = os.listdir(directory)
        helper.require(len(names) <= 128, "sdk_journal_too_large")
        references = set()
        for name in names:
            if not name.endswith(".json"):
                continue
            operation = name[:-5]
            helper.require(str(UUID(operation)) == operation, "sdk_journal_filename_invalid")
            fd = os.open(name, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK, dir_fd=directory)
            with os.fdopen(fd, encoding="utf-8") as stream:
                info = os.fstat(stream.fileno())
                helper.require(
                    stat.S_ISREG(info.st_mode) and info.st_uid == helper.UID and not info.st_mode & 0o077
                    and info.st_nlink == 1 and 0 < info.st_size <= 4096,
                    "sdk_journal_file_unsafe",
                )
                raw = stream.read(4097)
            helper.require(len(raw.encode()) == info.st_size, "sdk_journal_file_changed")
            record = helper.strict_json(raw)
            helper.require(
                isinstance(record, dict) and record.get("operation_ref") == operation
                and record.get("action") in ("observe", "catalog", "execute"),
                "sdk_journal_owner_invalid",
            )
            root = record.get("root")
            helper.require(
                isinstance(root, dict) and set(root) == {"boot", "device", "parent_inode"}
                and str(UUID(root["boot"])) == root["boot"]
                and helper.numeric(root["device"]) and helper.numeric(root["parent_inode"]),
                "sdk_journal_root_invalid",
            )
            if record.get("closure") is None:
                references.add(helper.tuple_key(root))
        return references
    finally:
        os.close(directory)


def main() -> None:
    import json

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--container-name", required=True)
    parser.add_argument("--state-directory", type=Path, required=True)
    arguments = parser.parse_args()
    helper = load_host_helper()
    login_references = helper.journal_references

    def referenced_generations(pid: int) -> set:
        references = login_references(pid) | sdk_root_references(pid, helper)
        helper.require(len(references) <= helper.MAX_GENERATIONS, "journal_generations_full")
        return references

    helper.journal_references = referenced_generations
    print(json.dumps(helper.attach(arguments.container_name, arguments.state_directory), sort_keys=True))


if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        # The attacher can fail closed without revealing host paths or journals.
        import json
        import sys

        print(json.dumps({"status": "failed", "code": str(error) if isinstance(error, RuntimeError) else type(error).__name__}),
              file=sys.stderr)
        raise SystemExit(1) from None
