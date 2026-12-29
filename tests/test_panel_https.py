"""Offline regression tests with a synthetic router address."""
from datetime import datetime, timezone
from ipaddress import IPv4Address
from pathlib import Path
from unittest import TestCase

from cryptography import x509
from cryptography.hazmat.primitives.serialization import load_der_private_key
from cryptography.x509.oid import ExtendedKeyUsageOID

from scripts.panel_https import issue_panel_certificate


class LoginTests(TestCase):
    def test_single_host_leaf(self):
        address = "192.168.24.1"
        der, private = issue_panel_certificate(address)
        certificate = x509.load_der_x509_certificate(der)
        key = load_der_private_key(private, password=None)
        self.assertEqual(certificate.public_key().public_numbers(), key.public_key().public_numbers())
        self.assertLess(certificate.not_valid_before_utc, datetime.now(timezone.utc))
        self.assertGreater(certificate.not_valid_after_utc, datetime.now(timezone.utc))
        ext = certificate.extensions.get_extension_for_class
        self.assertEqual(list(ext(x509.SubjectAlternativeName).value), [x509.IPAddress(IPv4Address(address))])
        self.assertFalse(ext(x509.BasicConstraints).value.ca)
        self.assertFalse(ext(x509.KeyUsage).value.key_cert_sign)
        self.assertEqual(list(ext(x509.ExtendedKeyUsage).value), [ExtendedKeyUsageOID.SERVER_AUTH])
        self.assertNotEqual(issue_panel_certificate(address)[0], der)

    def test_non_lan_addresses(self):
        for host in ("example.org", "127.0.0.1", "8.8.8.8", "0.0.0.0", "192.0.2.1"):
            with self.assertRaises(ValueError):
                issue_panel_certificate(host)

    def test_native_forms(self):
        templates = list((Path(__file__).resolve().parents[1] / "assets").rglob("sysauth.ut"))
        self.assertGreaterEqual(len(templates), 3)
        for template in templates:
            html = template.read_text(encoding="utf8")
            self.assertIn('autocomplete="on" method="post"', html)
            self.assertIn('autocomplete="username"', html)
            self.assertIn('autocomplete="current-password"', html)
            self.assertIn("field.type = 'password'", html)
            self.assertIn("form.addEventListener('submit', freezeLogin)", html)
            self.assertNotIn("navigator.credentials.store", html)
