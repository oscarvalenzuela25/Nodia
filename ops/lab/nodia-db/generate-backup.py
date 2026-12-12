import json
from pathlib import Path
from zipfile import ZIP_STORED, ZipFile, ZipInfo


FIXTURES = Path(__file__).resolve().parent
OUTPUT_DIRECTORY = FIXTURES.parents[2] / ".tmp" / "nodia-db-fixtures"
ARCHIVE_DATE = (2026, 12, 11, 12, 0, 0)


def read_fixture(relative_path):
    return json.loads((FIXTURES / relative_path).read_text(encoding="utf-8"))


def archive_record(storage_record):
    record = storage_record.copy()
    record["relationships"] = record.pop("references")
    record["subjectAreas"] = record.pop("areas")
    return record


def backup_entries():
    folder_record = read_fixture("folder/Levantamiento de campo.json")
    diagram = {
        **folder_record,
        "id": 41,
        "diagramId": "a7f84031-db86-43ab-9d51-9095f060095c",
        "gistId": "",
        "loadedFromGistId": "",
    }

    historical = read_fixture("drawdb-numeric.ddb")
    legacy_diagram = {
        "id": 42,
        "name": historical["title"],
        "lastModified": "2026-12-11T11:00:00.000Z",
        "tables": historical["tables"],
        "references": historical["relationships"],
        "notes": historical["notes"],
        "areas": historical["subjectAreas"],
        "pan": {"x": 0, "y": 0},
        "zoom": 1,
    }

    template = {
        "id": 7,
        "templateId": "ec19309b-48fc-4b90-a429-09d157166d02",
        "title": "Revisión de sitio",
        "custom": 1,
        "database": "generic",
        "tables": historical["tables"][:1],
        "references": [],
        "notes": [],
        "areas": [],
    }

    return {
        "diagrams/": None,
        f'diagrams/{diagram["name"]}({diagram["id"]}).json': archive_record(diagram),
        f'diagrams/{legacy_diagram["name"]}({legacy_diagram["id"]}).json': archive_record(legacy_diagram),
        "templates/": None,
        f'templates/{template["title"]}({template["id"]}).json': archive_record(template),
    }


def write_archive(path):
    with ZipFile(path, "w") as archive:
        for name, record in backup_entries().items():
            info = ZipInfo(name, date_time=ARCHIVE_DATE)
            info.create_system = 3
            mode = 0o40755 if record is None else 0o100644
            info.external_attr = mode << 16
            if record is None:
                info.external_attr |= 0x10
            payload = "" if record is None else json.dumps(record, ensure_ascii=False, indent=2)
            archive.writestr(info, payload.encode("utf-8"), compress_type=ZIP_STORED)


if __name__ == "__main__":
    OUTPUT_DIRECTORY.mkdir(parents=True, exist_ok=True)
    output = OUTPUT_DIRECTORY / "legacy-backup.zip"
    write_archive(output)
    print(output)
