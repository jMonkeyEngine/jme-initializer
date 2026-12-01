import fcntl
import hashlib
import json
import os
from pathlib import Path
import runpy
import shlex
import subprocess
import sys
import tarfile
import tempfile


def verified_archive(bundle, entry):
    archive = bundle / entry["file"]
    digest = hashlib.sha256()
    with archive.open("rb") as source:
        for chunk in iter(lambda: source.read(1024 * 1024), b""):
            digest.update(chunk)
    if digest.hexdigest() != entry["sha256"]:
        raise ValueError(f"SHA-256 mismatch for {archive.name}. Restore the game package.")
    return archive


def unpack_archive(archive, destination):
    destination.mkdir(parents=True)
    subprocess.run([
        "tar", "-xf", str(archive), "-C", str(destination), "--strip-components=1",
        "--no-same-owner", "--no-same-permissions",
    ], check=True)


def prepare_bundle(bundle, installation, runtime_name, entries):
    with tempfile.TemporaryDirectory(dir=installation.parent) as temp:
        target = Path(temp) / "installation"
        target.mkdir()
        with tarfile.open(verified_archive(bundle, entries["umu"])) as archive:
            with archive.extractfile("umu/umu-run") as source:
                (target / "umu-run").write_bytes(source.read())
        runtime = target / "umu" / runtime_name
        unpack_archive(verified_archive(bundle, entries["runtime"]), runtime)
        if not (runtime / "mtree.txt.gz").is_file() or not (runtime / "_v2-entry-point").is_file():
            raise ValueError(f"Invalid bundled Steam Linux Runtime: {runtime_name}")
        (runtime / "umu").symlink_to("_v2-entry-point")
        if "proton" in entries:
            proton = target / "proton"
            unpack_archive(verified_archive(bundle, entries["proton"]), proton)
            if not (proton / "proton").is_file() or not (proton / "toolmanifest.vdf").is_file():
                raise ValueError("Invalid bundled Proton distribution")
        target.rename(installation)


def windows_path(path):
    return "Z:" + str(path).replace("/", "\\")


def java_arguments(root, java, arguments):
    native_path = windows_path(root / "natives")
    options = [option.replace("<natives>", native_path) for option in java["options"]]
    ini = root / java["ini"]
    if ini.is_file():
        options.extend(option for option in ini.read_text(encoding="utf-8").splitlines()
                       if option and not option.startswith("#"))
    overrides = shlex.split(os.environ.get("PACKAGER_JVM_OPTIONS", ""))
    return [arguments[0], *options, f"-Dapp.dir={windows_path(root)}", *overrides,
            "-jar", windows_path(root / "game-release.jar"), *arguments[1:]]


def run_bundled(arguments):
    bundle = Path(__file__).resolve().parent
    manifest = json.loads((bundle / "bundle.json").read_bytes())
    runtime_name = manifest["runtime"]
    entries = manifest["archives"]
    if "java" in manifest:
        arguments = java_arguments(bundle.parent, manifest["java"], arguments)
    cache = Path(os.environ.get("XDG_CACHE_HOME") or Path.home() / ".cache").resolve()
    cache = cache / "jmonkeyengine-umu"
    cache.mkdir(mode=0o700, parents=True, exist_ok=True)
    bundle_identity = json.dumps([runtime_name, entries], sort_keys=True).encode("utf-8")
    key = hashlib.sha256(bundle_identity).hexdigest()
    installation = cache / key

    with (cache / f"{key}.lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        if not installation.is_dir():
            prepare_bundle(bundle, installation, runtime_name, entries)
        os.environ["UMU_FOLDERS_PATH"] = str(installation)
        os.environ["UMU_RUNTIME_UPDATE"] = "0"
        os.environ["GAMEID"] = "umu-default"
        os.environ["STORE"] = "none"
        for variable in ("UMU_NO_RUNTIME", "UMU_NO_PROTON", "RUNTIMEPATH"):
            os.environ.pop(variable, None)

        main = load_umu(installation / "umu-run", arguments)
        from umu import umu_run
        from umu.umu_proton import _get_umu_runtime_tool
        from umu.umu_runtime import create_shim
        from umu.umu_util import has_runtime_installed, write_install_marker

        runtime = installation / "umu" / runtime_name
        if "proton" in entries:
            os.environ["PROTONPATH"] = str(installation / "proton")
            os.environ["PROTON_VERB"] = "waitforexitandrun"
            os.environ["PROTONFIXES_DISABLE"] = "1"
            os.environ["PROTONFIXES_DISABLE_UPSCALERS"] = "1"
        else:
            # Use UMU's native passthrough tool as a local path to skip release discovery.
            _get_umu_runtime_tool({}, f"umu-{runtime_name}")
        if umu_run.resolve_runtime().variant != runtime_name:
            raise ValueError("The bundled compatibility tool requires a different Steam Linux Runtime")

        shim = installation / "umu" / "umu-shim"
        if not shim.is_file():
            create_shim(shim)
        if not has_runtime_installed(runtime):
            write_install_marker(runtime)

    # UMU 1.4.4 checks the remote version even with updates disabled. We have
    # already provisioned its runtime and marker from the verified local bundle.
    umu_run.setup_umu = lambda path, version, pools: None
    umu_run.write_install_marker = lambda path: None
    return main()


def load_umu(launcher, arguments):
    sys.argv = [str(launcher), *arguments]
    sys.path.insert(0, sys.argv[0])
    return runpy.run_path(sys.argv[0])["main"]


# Forward startup exceptions from the zipapp as an unsuccessful launch.
if __name__ == "__main__":
    mode, *arguments = sys.argv[1:]
    sys.exit(run_bundled(arguments) if mode == "--bundled" else load_umu(mode, arguments)())
