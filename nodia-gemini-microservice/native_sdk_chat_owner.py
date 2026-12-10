"""Own SDK chat subprocesses inside a journaled, attested cgroup."""

import asyncio
from collections.abc import Awaitable, Callable
import os
from pathlib import Path
import shutil
import sys
from typing import Literal, TypeVar
from uuid import uuid4

from pydantic import model_validator

from login_cgroups import LoginCgroups, boot_id, supervisor_alive, supervisor_certificate
from native_attempts import ReconcileAttempt
from owned_process import OwnedProcessOwner
from private_state_json import read_private_json
from service_errors import ServiceError
from teacher_sdk_owner import ContainmentProof, SupervisorProof, TeacherSDKParentRootProof, _private_directory

Action = Literal["observe", "catalog", "execute"]
Result = TypeVar("Result")
MAX_HOST_FRAME = 262144
_JOURNAL_LIMIT = 4096


class OwnerRecord(ReconcileAttempt):
    action: Action
    owner: SupervisorProof
    root: TeacherSDKParentRootProof
    containment: ContainmentProof | None = None
    supervisor: SupervisorProof | None = None
    closure: Literal["kernel_empty", "attested_root", "old_boot"] | None = None

    @model_validator(mode="after")
    def verify_binding(self):
        if self.root.boot != self.owner.boot:
            raise ValueError("Owner boot mismatch")
        if self.containment is not None and (
            self.containment.name != self.operation_ref.replace("-", "")
            or not all(getattr(self.root, key) == getattr(self.containment, key)
                       for key in ("boot", "device", "parent_inode"))
        ):
            raise ValueError("Containment mismatch")
        if self.supervisor is not None and (
            self.containment is None
            or not all(getattr(self.owner, key) == getattr(self.supervisor, key)
                       for key in ("boot", "namespace", "uid"))
        ):
            raise ValueError("Supervisor mismatch")
        if self.closure == "kernel_empty" and self.supervisor is None:
            raise ValueError("Unattached process has no kernel-empty receipt")
        return self


def _fault(code: str = "sdk_process_closure_unknown") -> ServiceError:
    return ServiceError(code, "La propiedad o el cierre del proceso SDK requieren verificación.", 409)


def sync_directory(path: Path) -> None:
    if os.name != "nt":
        descriptor = os.open(path, os.O_RDONLY | os.O_DIRECTORY)
        try:
            os.fsync(descriptor)
        finally:
            os.close(descriptor)


def write_private_record(path: Path, raw: bytes, *, exclusive: bool = False) -> None:
    if len(raw) > _JOURNAL_LIMIT:
        raise _fault("sdk_process_journal_invalid")
    temporary = path if exclusive else path.with_name(uuid4().hex + ".tmp")
    descriptor = os.open(temporary, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    try:
        with os.fdopen(descriptor, "wb") as stream:
            stream.write(raw)
            stream.flush()
            os.fsync(stream.fileno())
        if not exclusive:
            os.replace(temporary, path)
        sync_directory(path.parent)
    finally:
        if not exclusive:
            temporary.unlink(missing_ok=True)


async def _drain_stderr(stream: asyncio.StreamReader) -> None:
    size = 0
    while part := await stream.read(4096):
        size += len(part)
        if size > 16384:
            raise _fault("sdk_process_output_limit")


class SdkChatProcessOwner(OwnedProcessOwner):
    def __init__(self, directory: Path, workdir: Path, *, containment: LoginCgroups | None = None):
        super().__init__()
        self.directory = directory
        self.workdir = workdir
        self.containment = containment if containment is not None else LoginCgroups()
        self.launcher = Path(__file__).with_name("sdk_chat_launch.py")
        self._operation: str | None = None
        self._operation_task: asyncio.Task | None = None
        self._references: dict[asyncio.subprocess.Process, str] = {}

    def _prepare_directories(self) -> None:
        for directory in (self.directory, self.workdir):
            directory.mkdir(mode=0o700, exist_ok=True, parents=True)
            _private_directory(directory)

    def idle_root(self) -> os.stat_result:
        if self._closed or self._operation is not None or self._spawns or self._processes:
            raise _fault()
        self._prepare_directories()
        for index, path in enumerate(self.directory.glob("*.json")):
            if index >= 64:
                raise _fault("sdk_process_journal_capacity")
            record = self.read(path.stem)
            if record is None or record.closure is None:
                raise _fault()
            if record.action != "execute":
                # A previous observation may have cleared its profile marker
                # immediately before the durable closed owner could be removed.
                self.forget(record)
        return self.containment._root()

    def read(self, operation: str) -> OwnerRecord | None:
        try:
            value = read_private_json(self.directory, operation + ".json")
            if value is None:
                return None
            record = OwnerRecord.model_validate(value)
            if operation != record.operation_ref:
                raise ValueError("Owner filename mismatch")
            return record
        except (OSError, ValueError, RecursionError):
            raise _fault("sdk_process_journal_invalid") from None

    def _write(self, record: OwnerRecord, previous: OwnerRecord | None = None) -> None:
        if previous is not None and self.read(record.operation_ref) != previous:
            raise _fault("sdk_process_journal_changed")
        valid = OwnerRecord.model_validate(record.model_dump())
        write_private_record(
            self.directory / (valid.operation_ref + ".json"),
            valid.model_dump_json().encode(),
            exclusive=previous is None,
        )

    def _command(self, command: list[str], action: Action) -> None:
        if (
            sys.platform != "linux" or self._closed or self._operation is not None
            or len(command) != 11 or command[1:3] != ["-I", "-B"] or command[4] != "--" + action
            or command[5::2] != ["--profile", "--manifest", "--manifest-sha256"]
            or Path(command[3]).name != "sdk_chat_host.py"
            or any(not Path(command[index]).is_absolute() for index in (0, 3, 6, 8))
        ):
            raise _fault("sdk_process_unavailable")

    async def run(
        self, reference: ReconcileAttempt, action: Action, command: list[str],
        initial: bytes, timeout: float,
        exchange: Callable[[asyncio.StreamReader, asyncio.StreamWriter], Awaitable[Result]],
    ) -> Result:
        self._command(command, action)
        root = self.idle_root()
        record = OwnerRecord(
            **reference.model_dump(), action=action,
            owner=SupervisorProof.model_validate(supervisor_certificate(os.getpid())),
            root=TeacherSDKParentRootProof(boot=boot_id(), device=root.st_dev, parent_inode=root.st_ino),
        )
        self._write(record)
        self._operation = reference.operation_ref
        self._operation_task = asyncio.current_task()
        process = None
        read_fd, write_fd = None, None
        tasks = []
        try:
            proof = ContainmentProof.model_validate(self.containment.create(reference.operation_ref.replace("-", "")))
            contained = record.model_copy(update={"containment": proof})
            self._write(contained, record)
            work = self.workdir / reference.operation_ref
            work.mkdir(mode=0o700)
            _private_directory(work)
            read_fd, write_fd = os.pipe()
            args = [str(Path(sys.executable).resolve()), "-I", "-B", str(self.launcher), str(read_fd), *command]
            env = {"HOME": str(work), "USERPROFILE": str(work), "TMPDIR": str(work),
                   "PATH": "/usr/local/bin:/usr/bin:/bin", "LANG": "C.UTF-8"}
            async with asyncio.timeout(timeout):
                process, cancelled = await self._spawn_owned(
                    args,
                    dict(cwd=work, env=env, stdin=asyncio.subprocess.PIPE, stdout=asyncio.subprocess.PIPE,
                         stderr=asyncio.subprocess.PIPE, start_new_session=True, pass_fds=(read_fd,),
                         limit=MAX_HOST_FRAME + 1),
                    timeout,
                    on_owned=lambda child: self._references.__setitem__(child, reference.operation_ref),
                )
                if cancelled:
                    raise asyncio.CancelledError()
                self.containment.attach(proof.model_dump(), process.pid)
                attached = contained.model_copy(
                    update={"supervisor": SupervisorProof.model_validate(supervisor_certificate(process.pid))}
                )
                self._write(attached, contained)
                os.write(write_fd, b"1")
                os.close(write_fd)
                write_fd = None
                os.close(read_fd)
                read_fd = None

                async def talk() -> Result:
                    try:
                        process.stdin.write(initial)
                        await process.stdin.drain()
                        return await exchange(process.stdout, process.stdin)
                    finally:
                        process.stdin.close()

                io = asyncio.create_task(talk())
                stderr = asyncio.create_task(_drain_stderr(process.stderr))
                wait = asyncio.create_task(process.wait())
                tasks = [io, stderr, wait]
                output, _, code = await asyncio.gather(*tasks)
                if code != 0:
                    raise _fault("sdk_process_failed")
                return output
        finally:
            for descriptor in (write_fd, read_fd):
                if descriptor is not None:
                    os.close(descriptor)
            try:
                if process is not None:
                    await self._finish_process(process, tasks)
            finally:
                self._operation = None
                self._operation_task = None

    async def _shutdown_owned(self, process: asyncio.subprocess.Process) -> bool:
        operation = self._references.get(process)
        record = self.read(operation) if operation is not None else None
        if record is None or record.containment is None or record.supervisor is None:
            return False  # A late unbound launcher can only exit through gate EOF.
        if not await self.containment.close(record.containment.model_dump(), timeout=2):
            return False
        try:
            await asyncio.wait_for(process.wait(), 0.5)
            tasks = self._io_tasks.get(process, ())
            if tasks:
                for task in tasks:
                    if not task.done():
                        task.cancel()
                _, pending = await asyncio.wait(tasks, timeout=self._DRAIN_SECONDS)
                if pending:
                    return False
                for task in tasks:
                    self._observe_task(task)
            self._write(record.model_copy(update={"closure": "kernel_empty"}), record)
        except (OSError, TimeoutError, ValueError, ServiceError):
            return False
        self._io_tasks.pop(process, None)
        self._references.pop(process, None)
        self._processes.discard(process)
        return True

    def closed_record(self, reference: ReconcileAttempt, action: Action) -> OwnerRecord | None:
        record = self.read(reference.operation_ref)
        if record is None:
            return None
        if any(getattr(record, key) != value for key, value in reference.model_dump().items()) or record.action != action:
            raise _fault("native_proof_mismatch")
        if self._operation == reference.operation_ref or reference.operation_ref in self._references.values():
            return None
        if record.closure is not None:
            return record
        try:
            closure = None
            if boot_id() != record.owner.boot:
                closure = "old_boot"
            elif self.containment.known_closed(record.root.model_dump()):
                closure = "attested_root"
            elif (
                record.supervisor is not None and record.containment is not None
                and supervisor_alive(record.owner.model_dump()) is False
                and self.containment.populated(record.containment.model_dump()) is False
            ):
                closure = "kernel_empty"
            if closure is not None:
                closed = record.model_copy(update={"closure": closure})
                self._write(closed, record)
                return closed
        except (OSError, ValueError, ServiceError):
            pass
        return None

    def forget(self, record: OwnerRecord) -> None:
        if record.closure is None or self.read(record.operation_ref) != record:
            raise _fault()
        work = self.workdir / record.operation_ref
        if work.exists() or work.is_symlink():
            _private_directory(work)
            shutil.rmtree(work)
        if record.containment is not None:
            self.containment.remove(record.containment.model_dump())
        (self.directory / (record.operation_ref + ".json")).unlink()
        sync_directory(self.directory)

    async def close(self) -> None:
        self._closed = True
        operation = self._operation_task
        if operation is not None and not operation.done() and operation is not asyncio.current_task():
            if not operation.cancelling():
                operation.cancel()
            deadline = asyncio.get_running_loop().time() + self._SPAWN_SECONDS + self._TERMINATE_SECONDS + self._DRAIN_SECONDS
            await self._wait_owned(operation, deadline)
            if operation.done():
                self._observe_task(operation)
        if self._spawns or self._processes or self._shutdowns or self._io_tasks:
            raise _fault()
