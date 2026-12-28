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
DIST_DIR = ROOT / "dist"

EXEC_PATHS = {
    "etc/init.d/x28-bwlimit",
    "usr/libexec/x28-procstat",
    "usr/bin/x28-adblock-update",
    "usr/bin/x28-pw2-adblock-sync",
    "usr/bin/x28-pw2-daily-update",
    "usr/bin/x28-pw2-bench",
    "usr/bin/x28-pw2-balancer-sync",
    "usr/bin/x28-backup-rotate",
    "usr/bin/x28-diag",
    "usr/bin/x28-quota",
    "usr/bin/x28-rflog",
    "usr/bin/x28-tgbot",
    "usr/bin/x28-guestwifi",
    "usr/bin/x28-bootguard",
    "usr/bin/x28-ota",
    "lib/netifd/proto/x28_mipc.sh",
    "sbin/x28-plmn-scan",
    "sbin/x28-modem-status",
}


def read_version() -> str:
    if len(sys.argv) > 1 and sys.argv[1].strip():
        return sys.argv[1].strip().lstrip("v")
    vf = ASSET_ROOT / "etc" / "x28-suite-version"
    return vf.read_text(encoding="utf-8").strip() if vf.exists() else "1.0.0"


def build(version: str) -> None:
    DIST_DIR.mkdir(parents=True, exist_ok=True)
    tar_name = f"x28-niliacore-suite-{version}.tar.gz"
    tar_path = DIST_DIR / tar_name
    sha_path = DIST_DIR / f"{tar_name}.sha256"

    count = 0
    with tarfile.open(tar_path, "w:gz") as tf:
        for dirpath, _, filenames in os.walk(ASSET_ROOT):
            for fn in sorted(filenames):
                fp = Path(dirpath) / fn
                rel = fp.relative_to(ASSET_ROOT).as_posix()
                # Never overwrite user secrets/configs on OTA extract (tar also excludes etc/config/*)
                if rel.startswith("etc/config/"):
                    continue
                ti = tf.gettarinfo(str(fp), arcname=rel)
                ti.uid = 0
                ti.gid = 0
                ti.uname = "root"
                ti.gname = "root"
                ti.mode = 0o755 if rel in EXEC_PATHS else 0o644
                with open(fp, "rb") as f:
                    tf.addfile(ti, f)
                count += 1

    digest = hashlib.sha256(tar_path.read_bytes()).hexdigest()
    sha_path.write_text(f"{digest}  {tar_name}\n", encoding="utf-8", newline="\n")
    print(f"Built {tar_path} ({count} files, {tar_path.stat().st_size:,} bytes)")
    print(f"SHA-256: {digest}")


if __name__ == "__main__":
    build(read_version())
