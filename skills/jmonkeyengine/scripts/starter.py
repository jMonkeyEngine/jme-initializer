"""Track the bundled jMonkeyEngine starter and show upstream changes for review."""

import argparse
import difflib
import hashlib
import io
import json
from pathlib import Path
import re
import sys
import urllib.request
import zipfile


BUNDLE = Path(__file__).resolve().parents[1] / "assets" / "starter.zip"
REPOSITORY = "jMonkeyEngine/jme-initializer"


def identity(data):
    header = f"blob {len(data)}\0".encode("ascii")
    return {
        "sha256": hashlib.sha256(data).hexdigest(),
        "gitBlob": hashlib.sha1(header + data).hexdigest(),
    }


def previous_archive(previous, local_file):
    if local_file:
        data = local_file.read_bytes()
    else:
        blob = previous["gitBlob"]
        if not re.fullmatch(r"[a-f0-9]{40}", blob):
            raise ValueError("Invalid starter Git blob ID")
        request = urllib.request.Request(
            f"https://api.github.com/repos/{REPOSITORY}/git/blobs/{blob}",
            headers={"Accept": "application/vnd.github.raw+json",
                     "User-Agent": "jMonkeyEngine-Initializer"},
        )
        with urllib.request.urlopen(request, timeout=30) as response:
            data = response.read()
    if identity(data) != previous:
        raise ValueError("Previous ZIP does not match the recorded starter")
    return data


def game_file_status(project, name, before, after):
    path = (project / name).resolve()
    if project not in path.parents:
        return "outside game tree"
    if not path.is_file():
        return "no file at starter path"
    with path.open("rb") as stream:
        limit = max(len(before or b""), len(after or b""))
        content = stream.read(limit + 1)
    if content == after:
        return "game content matches new starter"
    if content == before:
        return "game content matches previous starter"
    return "game content differs"


def show_changes(before, after, project):
    with zipfile.ZipFile(io.BytesIO(before)) as old, zipfile.ZipFile(io.BytesIO(after)) as new:
        old_files = {f.filename: f for f in old.infolist() if not f.is_dir()}
        new_files = {f.filename: f for f in new.infolist() if not f.is_dir()}
        for name in sorted(old_files.keys() | new_files.keys()):
            left = old.read(name) if name in old_files else None
            right = new.read(name) if name in new_files else None
            modes = [(files[name].external_attr >> 16) if name in files else 0
                     for files in (old_files, new_files)]
            if left == right and modes[0] == modes[1]:
                continue
            change = "added" if left is None else "removed" if right is None else "modified"
            game_status = game_file_status(project, name, left, right)
            print(f"{change} {name} ({modes[0]:o} -> {modes[1]:o}, {game_status})")
            if left == right:
                continue
            try:
                texts = [(data or b"").decode("utf-8") for data in (left, right)]
            except UnicodeDecodeError:
                continue
            if any("\0" in text for text in texts):
                continue
            for line in difflib.unified_diff(
                texts[0].splitlines(), texts[1].splitlines(), f"old/{name}", f"new/{name}", lineterm=""
            ):
                print(line)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--project", type=Path, default=Path.cwd(), help="game project root")
    commands = parser.add_subparsers(dest="command", required=True)
    init = commands.add_parser("init", help="record the ZIP actually used to create the game")
    init.add_argument("--base", type=Path, help="known original ZIP for an existing game")
    commands.add_parser("status", help="compare installed and last reviewed starter")
    diff = commands.add_parser("diff", help="show changes since the last reviewed starter")
    diff.add_argument("--base", type=Path, help="use a local copy of the previous ZIP")
    record = commands.add_parser("record", help="finish a review and save its decisions")
    record.add_argument("--from-sha", required=True)
    record.add_argument("--to-sha", required=True)
    record.add_argument("--note", required=True, help="adopted, verified, skipped or deferred changes")
    args = parser.parse_args()
    state = args.project / ".jme-starter.json"
    current_data = BUNDLE.read_bytes()
    current = identity(current_data)
    if args.command in ("status", "diff"):
        if not state.exists() and args.command == "status":
            print("Untracked project. Establish its original starter before recording a baseline.")
            return
        previous = reviewed_starter(read_state(state))
        if args.command == "status":
            print("Up to date." if previous == current else "Starter review available.")
            print(f"Reviewed {previous['sha256']}\nInstalled {current['sha256']}")
        elif previous != current:
            show_changes(previous_archive(previous, args.base), current_data, args.project.resolve())
        return

    # Serialize writers and publish a complete file, even if a review is retried.
    temporary = state.with_suffix(".json.tmp")
    staged = temporary.open("x", encoding="utf-8")
    try:
        with staged:
            if args.command == "init":
                if state.exists():
                    raise ValueError("Starter already tracked. Run status.")
                baseline = current
                if args.base:
                    data = args.base.read_bytes()
                    with zipfile.ZipFile(io.BytesIO(data)) as archive:
                        archive.getinfo("settings.gradle.kts")
                    baseline = identity(data)
                document = {"original": baseline, "reviews": []}
            else:
                document = read_state(state)
                previous = reviewed_starter(document)
                if (previous["sha256"], current["sha256"]) != (args.from_sha, args.to_sha):
                    raise ValueError("The starter or review state changed. Run status and review again.")
                if previous == current or not args.note.strip():
                    raise ValueError("Recording requires a changed starter and a review note.")
                document["reviews"].append({"starter": current, "note": args.note.strip()})
            json.dump(document, staged, indent=2)
            staged.write("\n")
        temporary.replace(state)
    except BaseException:
        temporary.unlink(missing_ok=True)
        raise


def read_state(path):
    return json.loads(path.read_text(encoding="utf-8"))


def reviewed_starter(state):
    reviews = state["reviews"]
    return reviews[-1]["starter"] if reviews else state["original"]


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, KeyError, zipfile.BadZipFile) as error:
        sys.exit(str(error))
