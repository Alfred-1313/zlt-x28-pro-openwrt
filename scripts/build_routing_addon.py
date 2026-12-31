"""Build the rolling panel package for existing NiliaCore systems."""
import gzip
import hashlib
import io
from pathlib import Path
import tarfile

BASE = Path(__file__).resolve().parents[1]
ROOT = BASE / "assets/luci-theme-niliacore/root"
EXTRAS = {
    "extras/sysauth.ut": ROOT / "usr/share/ucode/luci/template/themes/niliacore/sysauth.ut",
    "extras/panel_https.py": BASE / "scripts/panel_https.py",
    "extras/panel-login-fa.md": BASE / "docs/panel-login-fa.md",
    "extras/routing-fa.md": BASE / "docs/routing-fa.md",
    "extras/x28_tgbot.default": ROOT / "etc/config/x28_tgbot",
    "extras/update-bench.sh": BASE / "scripts/update-bench.sh",
}
FILES = (
    "usr/bin/x28-routing",
    "usr/share/luci/menu.d/luci-app-x28-routing.json",
    "usr/share/rpcd/acl.d/luci-app-x28-routing.json",
    "www/luci-static/resources/view/x28_suite/routing.js",
    "www/luci-static/niliacore/css/x28-routing.css",
    "www/luci-static/resources/x28/passwall.js",
    "usr/share/ucode/luci/template/themes/niliacore/footer.ut",
    "usr/libexec/rpcd/x28.passwall",
    "usr/lib/lua/x28_pw2.lua",
    "usr/libexec/x28-pw2-guard",
    "www/luci-static/niliacore/css/niliacore.css",
    "usr/lib/lua/x28_versions.lua",
    "usr/lib/lua/x28_vpn.lua",
    "usr/bin/x28-tgbot",
    "usr/bin/x28-balance",
    "usr/bin/x28-pw2-bench",
    "www/luci-static/resources/view/x28_pw2bench/main.js",
    "usr/lib/lua/x28_telegram.lua",
    "usr/share/luci/menu.d/luci-app-x28-suite.json",
    "usr/share/rpcd/acl.d/luci-app-x28-suite.json",
    "www/luci-static/resources/view/x28_suite/telegram.js",
)


def build(output):
    output.mkdir(exist_ok=True, parents=True)
    archive = output / "x28-panel.tar.gz"
    raw = io.BytesIO()
    with tarfile.open(fileobj=raw, mode="w", format=tarfile.USTAR_FORMAT) as tar:
        content = {name: ROOT / name for name in FILES}
        content.update(EXTRAS)
        for name, source in content.items():
            data = source.read_bytes()
            item = tarfile.TarInfo(name)
            item.size = len(data)
            item.mode = 0o755 if name.startswith(("usr/bin/", "usr/libexec/")) else 0o644
            tar.addfile(item, io.BytesIO(data))
    buf = io.BytesIO()
    with gzip.GzipFile(filename="", fileobj=buf, mode="wb", mtime=0) as gz:
        gz.write(raw.getvalue())
    archive.write_bytes(buf.getvalue())
    digest = hashlib.sha256(archive.read_bytes()).hexdigest()
    archive.with_suffix(".gz.sha256").write_bytes(f"{digest}  {archive.name}\n".encode())
    return archive


if __name__ == "__main__":
    print(build(BASE / "dist"))
