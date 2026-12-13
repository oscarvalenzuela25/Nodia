"""Gated exec for the private Gemini SDK chat process."""

import os
from pathlib import Path
import sys


def main() -> int:
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    from teacher_sdk_launch import await_gate

    if len(sys.argv) != 13 or not sys.argv[1].isdigit():
        return 125
    descriptor = int(sys.argv[1])
    command = sys.argv[2:]
    if (
        not all(os.path.isabs(command[index]) for index in (0, 3, 6, 8))
        or command[1:3] != ["-I", "-B"]
        or command[4] not in ("--observe", "--catalog", "--execute")
        or command[5::2] != ["--profile", "--manifest", "--manifest-sha256"]
        or Path(command[3]).name != "sdk_chat_host.py"
    ):
        os.close(descriptor)
        return 125
    if not await_gate(descriptor):
        return 125
    os.execve(command[0], command, dict(os.environ))
    return 125


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except (OSError, ValueError):
        raise SystemExit(125) from None
