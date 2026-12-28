#!/usr/bin/env python3
"""
ZLT X28 PRO — Single-Command Automated Unit-Bound OpenWrt Image Builder
=======================================================================
Automates the full pre-flash pipeline for any ZLT X28 PRO verified USB backup:
  1. Grants NTFS read permissions if needed (X28 Flasher runs elevated)
  2. Verifies ARCHIVE.sha256 & partition table integrity
  3. Extracts & audits the unit's stock 4.19.205 kernel + embedded IKCONFIG
     against the reference kernel config (reports exact compatibility)
  4. Saves a SHA-256 verified second backup copy to ~/Documents/ZLT-X28-Backup-<name>
  5. Builds a unit-bound native UBI image in the cached Linux container
     (x28-firmware-tools:ubi, read-only, no network, ~45 seconds — no docker-compose)
  6. Writes built-from.json bound to this unit's boot/lk/tee/rootfs_b chain
  7. Copies & SHA-256 verifies the finished image straight into X28 Flasher's build/ dir
"""

from __future__ import annotations

import argparse
import gzip
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

PROJECT_DIR = Path(__file__).resolve().parent.parent
REPO_DIR = PROJECT_DIR / "x28-flasher-pr155"
DEFAULT_ASSEMBLY = PROJECT_DIR / "firmware" / "x28-assembly-v1.4.0.tar.gz"
FLASHER_BUILD_ROOT = Path.home() / "x28-flasher" / "build"
REF_IKCONFIG = REPO_DIR / "docs" / "firmware" / "kernel-4.19.205-x28.config"


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def audit_kernel(backup_dir: Path) -> dict[str, object]:
    """Extract gzipped Linux kernel from boot_a or boot_b and diff IKCONFIG."""
    boot_img = next(iter(sorted(backup_dir.glob("images/*-boot_b.bin"))), None) or next(
        iter(sorted(backup_dir.glob("images/*-boot_a.bin"))), None
    )
    if not boot_img:
        return {"ok": False, "reason": "No boot_a/boot_b image found in backup"}

    raw = boot_img.read_bytes()
    gz_idx = raw.find(b"\x1f\x8b\x08")
    if gz_idx < 0:
        return {"ok": False, "reason": f"No gzipped kernel found in {boot_img.name}"}

    kernel = gzip.decompress(raw[gz_idx:])
    m_ver = re.search(rb"Linux version 4\.19\.205[^\x00\n]{0,160}", kernel)
    banner = m_ver.group(0).decode("ascii", errors="replace") if m_ver else "unknown"
    k_sha = hashlib.sha256(kernel).hexdigest()

    ik_match = None
    ik_start = kernel.find(b"IKCFG_ST\x1f\x8b\x08")
    ik_end = kernel.find(b"IKCFG_ED")
    if ik_start >= 0 and ik_end > ik_start and REF_IKCONFIG.is_file():
        unit_cfg = gzip.decompress(kernel[ik_start + 8 : ik_end]).decode("utf-8", errors="replace").splitlines()
        ref_cfg = REF_IKCONFIG.read_text(encoding="utf-8", errors="replace").splitlines()
        diffs = [
            (a, b)
            for a, b in zip(ref_cfg, unit_cfg)
            if a != b
        ]
        ik_match = {
            "total_lines": len(ref_cfg),
            "identical_lines": len(ref_cfg) - len(diffs) - abs(len(ref_cfg) - len(unit_cfg)),
            "diff_count": len(diffs) + abs(len(ref_cfg) - len(unit_cfg)),
        }

    return {
        "ok": "4.19.205" in banner,
        "boot_image": boot_img.name,
        "kernel_bytes": len(kernel),
        "kernel_sha256": k_sha,
        "banner": banner,
        "ikconfig": ik_match,
    }


def ensure_docker_image() -> None:
    if not shutil.which("docker") or subprocess.call(
        ["docker", "info"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL
    ):
        raise SystemExit(
            "[!] Docker Desktop (Linux engine) is not running. Start Docker Desktop and re-run."
        )
    has_img = subprocess.run(
        ["docker", "images", "-q", "x28-firmware-tools:ubi"],
        text=True,
        capture_output=True,
        check=True,
    ).stdout.strip()
    if not has_img:
        print("[*] Building x28-firmware-tools:ubi container once (cached for future runs)...")
        subprocess.run(
            [
                "docker", "build", "-t", "x28-firmware-tools:ubi",
                "-f", str(REPO_DIR / "tools" / "firmware" / "Dockerfile"),
                str(REPO_DIR / "tools" / "firmware"),
            ],
            check=True,
        )


def make_second_backup(backup_dir: Path, unit_name: str) -> Path:
    dst = Path.home() / "Documents" / f"ZLT-X28-Backup-{unit_name}"
    src_tar = backup_dir / "complete-captured-partitions.tar"
    want = (backup_dir / "ARCHIVE.sha256").read_text(encoding="utf-8").strip().split()[0].lower()
    if dst.is_dir() and (dst / "complete-captured-partitions.tar").is_file():
        if sha256_file(dst / "complete-captured-partitions.tar") == want:
            print(f"[+] Verified second backup already present: {dst}")
            return dst
        shutil.rmtree(dst)
    print(f"[*] Copying verified second backup to: {dst}")
    shutil.copytree(backup_dir, dst)
    h_dst = sha256_file(dst / "complete-captured-partitions.tar")
    if h_dst != want:
        raise SystemExit(f"Second backup SHA-256 mismatch: got {h_dst}, want {want}")
    print(f"[+] Second backup SHA-256 verified: {h_dst[:16]}... (MATCH=True)")
    return dst


def main() -> int:
    ap = argparse.ArgumentParser(description="Single-command ZLT X28 PRO unit-bound OpenWrt UBI builder")
    ap.add_argument("--backup", type=Path, required=True, help="Path to verified X28 Flasher backup folder")
    ap.add_argument("--name", required=True, help="Short unit slug (e.g. mahdi, office, unit3)")
    ap.add_argument("--assembly", type=Path, default=DEFAULT_ASSEMBLY, help="Path to x28-assembly-vX.Y.Z.tar.gz")
    ap.add_argument("--skip-second-backup", action="store_true", help="Skip copying backup to ~/Documents")
    args = ap.parse_args()

    backup = args.backup.resolve()
    assembly = args.assembly.resolve()
    slug = re.sub(r"[^a-zA-Z0-9_-]+", "-", args.name.strip()).strip("-").lower()
    if not slug:
        raise SystemExit("Invalid --name")

    m_ver = re.search(r"v\d+\.\d+\.\d+", assembly.name)
    rel_tag = m_ver.group(0) if m_ver else "custom"

    sys.path.insert(0, str(REPO_DIR / "tools" / "x28-flasher"))
    sys.path.insert(0, str(REPO_DIR / "tools" / "recovery"))
    sys.path.insert(0, str(REPO_DIR / "tools" / "build"))
    import images
    import wizard

    print(f"\n=== ZLT X28 PRO — Automated Unit-Bound Image Builder ({rel_tag} / {slug}) ===\n")

    print("[1/6] Verifying USB backup integrity (ARCHIVE.sha256 + partition table)...")
    problem = wizard.backup_problem(backup, check_hash=True)
    if problem:
        raise SystemExit(f"Backup check failed: {problem}")
    rootfs_b = next(iter(sorted(backup.glob("images/*-rootfs_b.bin"))), None)
    if not rootfs_b:
        raise SystemExit(f"No rootfs_b image found in {backup / 'images'}")
    record = wizard.stock_record(backup)
    print(f"      rootfs_b={rootfs_b.name} ({record['rootfs_b'][:16]}...)")
    print(f"      boot_b={record['chain']['boot_b'][:16]}  lk_b={record['chain']['lk_b'][:16]}  tee_b={record['chain']['tee_b'][:16]}")

    print("[2/6] Auditing unit's stock 4.19.205 kernel & IKCONFIG compatibility...")
    kinfo = audit_kernel(backup)
    print(f"      Banner: {kinfo.get('banner')}")
    if kinfo.get("ikconfig"):
        ik = kinfo["ikconfig"]
        print(f"      IKCONFIG match: {ik['identical_lines']}/{ik['total_lines']} lines identical (diffs={ik['diff_count']})")
    if not kinfo.get("ok"):
        raise SystemExit(f"Kernel compatibility check failed: {kinfo}")

    if not args.skip_second_backup:
        print("[3/6] Ensuring verified second backup copy in Documents...")
        make_second_backup(backup, slug)
    else:
        print("[3/6] Skipping second backup copy (--skip-second-backup).")

    print("[4/6] Checking Docker & extracting release assembly bundle...")
    ensure_docker_image()
    work = PROJECT_DIR / "build" / f"work-{rel_tag}-{slug}"
    out = PROJECT_DIR / "build" / f"native-ubi-{rel_tag}-{slug}"
    flasher_out = FLASHER_BUILD_ROOT / f"native-ubi-{rel_tag}-{slug}"
    for p in (work, out):
        if p.exists():
            shutil.rmtree(p)
    work.mkdir(parents=True)

    root = images.extract_bundle(assembly, work / f"x28-assembly-{rel_tag}")
    rootfs = sorted(root.glob("openwrt-*-rootfs.tar.gz"))
    ipks = sorted(str(p) for p in root.glob("ipk/*.ipk"))
    inputs = {
        "modern": str(rootfs[0]),
        "overlay": str(root / "overlay"),
        "kmods": str(root / "kmods"),
        "feed": [p for p in ipks if Path(p).name.startswith(images.FEED_PREFIXES + images.PACKAGE_PREFIXES)],
        "extra_ipks": [p for p in ipks if Path(p).name.startswith(images.STAGE_PREFIXES)],
    }

    print("[5/6] Extracting unit's own stock rootfs_b & packaging unit-bound UBI image (~45s)...")
    stock_dir = work / "stock"
    stock_dir.mkdir(parents=True)
    subprocess.run(images.stock_command(rootfs_b, stock_dir, REPO_DIR), check=True)
    stock_tar = stock_dir / "rootfs-b-system.tar.gz"
    if not stock_tar.is_file() or stock_tar.stat().st_size < 10_000_000:
        raise SystemExit("Stock rootfs extraction failed")
    inputs["stock"] = str(stock_tar)

    env = {**os.environ, "X28_OVERLAY": inputs["overlay"]}
    for cmd in images.local_commands(inputs, work, out, REPO_DIR, sys.executable):
        if cmd[:2] == ["docker", "build"]:
            continue
        subprocess.run(cmd, env=env, check=True, stdout=subprocess.DEVNULL)

    (out / "built-from.json").write_text(json.dumps(record, indent=2) + "\n", encoding="utf-8")
    manifest = json.loads((out / "manifest.json").read_text(encoding="utf-8"))

    print(f"[6/6] Staging verified image into X28 Flasher: {flasher_out}")
    if flasher_out.exists():
        shutil.rmtree(flasher_out)
    flasher_out.parent.mkdir(parents=True, exist_ok=True)
    shutil.copytree(out, flasher_out)
    h_dst = sha256_file(flasher_out / "rootfs-a-experimental.bin")
    if h_dst != manifest["padded_sha256"]:
        raise SystemExit(f"SHA-256 mismatch after staging: {h_dst} != {manifest['padded_sha256']}")

    print("\n============================================================")
    print(f"  READY TO FLASH IN X28 FLASHER!")
    print(f"  Image to flash:  {flasher_out}")
    print(f"  Verified backup: {backup}")
    print(f"  UBI SHA-256:     {h_dst}")
    print(f"  SquashFS used:   {manifest['rootfs_bytes_used']:,} / {manifest['rootfs_capacity_bytes']:,} bytes")
    print("============================================================")
    return 0


if __name__ == "__main__":
    sys.exit(main())
