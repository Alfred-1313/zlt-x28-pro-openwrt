#!/usr/bin/env python3
"""
Build a SHA-256 verified OTA release tarball for NiliaCore X28 Pro Suite.
Output:
  dist/x28-niliacore-suite-<version>.tar.gz
  dist/x28-niliacore-suite-<version>.tar.gz.sha256
"""
import hashlib
import os
import sys
import tarfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ASSET_ROOT = ROOT / "assets" / "luci-theme-niliacore" / "root"
BWLIMIT_ROOT = ROOT / "assets" / "x28-bwlimit"
NILIA_EXTRA_DIR = ROOT / "assets" / "niliacore-theme"
DIST_DIR = ROOT / "dist"

EXTRA_VIEWS = {
    "15_temperature.js": "www/luci-static/resources/view/status/include/15_temperature.js",
    "20_memory.js": "www/luci-static/resources/view/status/include/20_memory.js",
    "x28-adblock-update": "usr/bin/x28-adblock-update",
    "x28-pw2-adblock-sync": "usr/bin/x28-pw2-adblock-sync",
    "x28-pw2-daily-update": "usr/bin/x28-pw2-daily-update",
    "x28-backup-rotate": "usr/bin/x28-backup-rotate",
}

EXEC_PATHS = {
    "etc/init.d/x28-bwlimit",
    "etc/hotplug.d/iface/96-x28-guestwifi",
    "usr/libexec/x28-procstat",
    "usr/bin/x28-adblock-update",
    "usr/bin/x28-pw2-adblock-sync",
    "usr/bin/x28-pw2-daily-update",
    "usr/bin/x28-pw2-bench",
    "usr/bin/x28-pw2-balancer-sync",
    "usr/bin/x28-backup-rotate",
    "usr/bin/x28-balance",
    "usr/bin/x28-diag",
    "usr/bin/x28-quota",
    "usr/bin/x28-rflog",
    "usr/bin/x28-tgbot",
    "usr/bin/x28-guestwifi",
    "usr/bin/x28-bootguard",
    "usr/bin/x28-ota",
    "usr/bin/x28-wol-sched",
    "usr/bin/x28-safemode",
    "usr/bin/x28-shecan-rescue",
    "usr/bin/x28-ledsched",
    "usr/bin/x28-iperfctl",
    "usr/bin/x28-wg-shunt",
    "usr/bin/x28-routing",
    "www/cgi-bin/x28-lanspeed",
    "lib/netifd/proto/x28_mipc.sh",
    "sbin/x28-plmn-scan",
    "sbin/x28-modem-status",
    "sbin/x28-autotune",
}


def read_version() -> str:
    if len(sys.argv) > 1 and sys.argv[1].strip():
        return sys.argv[1].strip().lstrip("v")
    vf = ASSET_ROOT / "etc" / "x28-suite-version"
    return vf.read_text(encoding="utf-8").strip() if vf.exists() else "1.0.0"


def collect_entries() -> list[tuple[str, Path]]:
    """Collect runtime OTA entries with ASSET_ROOT winning on any path overlap."""
    entries: dict[str, Path] = {}

    def register(rel: str, fp: Path) -> None:
        # Never overwrite user secrets/configs on OTA extract (tar also excludes etc/config/*)
        if rel.startswith("etc/config/"):
            return
        if rel not in entries:
            entries[rel] = fp

    # 1. Primary standalone NiliaCore root (highest precedence)
    for dirpath, _, filenames in os.walk(ASSET_ROOT):
        for fn in sorted(filenames):
            fp = Path(dirpath) / fn
            rel = fp.relative_to(ASSET_ROOT).as_posix()
            register(rel, fp)

    # 2. Bandwidth Limits & QoS runtime files (etc/config/* strictly excluded above)
    if not BWLIMIT_ROOT.exists():
        raise FileNotFoundError(f"Missing x28-bwlimit asset directory: {BWLIMIT_ROOT}")
    for dirpath, _, filenames in os.walk(BWLIMIT_ROOT):
        for fn in sorted(filenames):
            fp = Path(dirpath) / fn
            rel = fp.relative_to(BWLIMIT_ROOT).as_posix()
            register(rel, fp)

    # 3. Extra runtime views & helper scripts from assets/niliacore-theme/
    for src_name, dst_rel in EXTRA_VIEWS.items():
        fp = NILIA_EXTRA_DIR / src_name
        if not fp.exists():
            raise FileNotFoundError(f"Missing extra OTA runtime asset: {fp}")
        register(dst_rel, fp)

    return sorted(entries.items(), key=lambda item: item[0])


def build(version: str) -> None:
    DIST_DIR.mkdir(parents=True, exist_ok=True)
    tar_name = f"x28-niliacore-suite-{version}.tar.gz"
    tar_path = DIST_DIR / tar_name
    sha_path = DIST_DIR / f"{tar_name}.sha256"

    entries = collect_entries()
    with tarfile.open(tar_path, "w:gz") as tf:
        for rel, fp in entries:
            ti = tf.gettarinfo(str(fp), arcname=rel)
            ti.uid = 0
            ti.gid = 0
            ti.uname = "root"
            ti.gname = "root"
            ti.mode = 0o755 if rel in EXEC_PATHS else 0o644
            with open(fp, "rb") as f:
                tf.addfile(ti, f)

    digest = hashlib.sha256(tar_path.read_bytes()).hexdigest()
    sha_path.write_text(f"{digest}  {tar_name}\n", encoding="utf-8", newline="\n")
    print(f"Built {tar_path} ({len(entries)} files, {tar_path.stat().st_size:,} bytes)")
    print(f"SHA-256: {digest}")


if __name__ == "__main__":
    build(read_version())
