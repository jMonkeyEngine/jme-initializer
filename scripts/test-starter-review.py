"""Exercise the installed starter review helper against two versions of a game template."""

import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import zipfile


source = Path(__file__).resolve().parents[1] / "skills" / "jmonkeyengine"
with tempfile.TemporaryDirectory() as directory:
    root = Path(directory)
    skill = root / "jmonkeyengine"
    shutil.copytree(source, skill)
    game = root / "My Game"
    game.mkdir()
    bundle = skill / "assets" / "starter.zip"
    original = root / "previous.zip"
    with zipfile.ZipFile(original, "w") as archive:
        archive.writestr("settings.gradle.kts", 'rootProject.name = "My Game"\n')
        archive.writestr("deprecated.txt", "old")
    shutil.copyfile(original, bundle)
    settings = game / "settings.gradle.kts"
    settings.write_text('rootProject.name = "Garden"\n', encoding="utf-8")
    state = game / ".jme-starter.json"

    def run(*args, success=True):
        result = subprocess.run(
            [sys.executable, str(skill / "scripts" / "starter.py"), "--project", str(game), *args],
            capture_output=True, text=True, check=False,
        )
        assert (result.returncode == 0) == success, (args, result.stderr)
        return result.stdout

    assert "Untracked" in run("status")
    run("init")
    first = state.read_bytes()
    (skill / "SKILL.md").write_text("Changed instructions", encoding="utf-8")
    assert "Up to date" in run("status")
    assert not run("diff")
    run("init", success=False)
    assert state.read_bytes() == first

    with zipfile.ZipFile(bundle, "w") as archive:
        archive.writestr("settings.gradle.kts", 'rootProject.name = "My Game"\n// launcher fix\n')
        archive.writestr("platform-ios/new.bin", b"\x00\xff")
    previous = hashlib.sha256(original.read_bytes()).hexdigest()
    current = hashlib.sha256(bundle.read_bytes()).hexdigest()
    assert "Starter review available" in run("status")
    run("diff", "--base", str(bundle), success=False)
    delta = run("diff", "--base", str(original))
    assert "modified settings.gradle.kts" in delta and "game content differs" in delta
    assert "+// launcher fix" in delta and "added platform-ios/new.bin" in delta
    assert "removed deprecated.txt" in delta
    assert settings.read_text(encoding="utf-8") == 'rootProject.name = "Garden"\n'
    assert set(game.iterdir()) == {settings, state} and state.read_bytes() == first
    run("record", "--from-sha", previous, "--to-sha", previous, "--note", "old review", success=False)
    assert state.read_bytes() == first
    note = "Ported launcher fix, preserved title. Skipped iOS for this desktop game."
    settings.write_text('rootProject.name = "Garden"\n// launcher fix\n', encoding="utf-8")
    run("record", "--from-sha", previous, "--to-sha", current, "--note", note)
    assert "Up to date" in run("status")
    history = json.loads(state.read_bytes())
    assert history["original"]["sha256"] == previous
    review, = history["reviews"]
    assert review["starter"]["sha256"] == current and review["note"] == note
    run("record", "--from-sha", previous, "--to-sha", current, "--note", note, success=False)
    state.unlink()
    run("init", "--base", str(original))
    assert state.read_bytes() == first
print("Starter review, selective port, retry and legacy baseline verified.")
