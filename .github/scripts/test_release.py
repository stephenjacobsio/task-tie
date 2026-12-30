import unittest
from release import parse_version, stable_aliases, may_advance, inspect_exact


class VersionTests(unittest.TestCase):
    def test_strict_versions(self):
        for version in ("0.6.0", "1.2.3-rc.1", "1.0.0-alpha.beta", "1.0.0-01a"):
            parse_version(version)
        for version in ("01.2.3", "1.02.3", "1.2.03", "1.2", "1.2.3-rc.01", "1.2.3-", "1.2.3+build", "v1.2.3"):
            with self.assertRaises(ValueError, msg=version):
                parse_version(version)

    def test_aliases_only_for_stable(self):
        self.assertEqual(stable_aliases("1.2.3"), ["1.2", "1", "latest"])
        self.assertEqual(stable_aliases("1.3.0-rc.1"), [])

    def test_monotonic_aliases(self):
        self.assertTrue(may_advance(None, "1.2.3"))
        self.assertTrue(may_advance("v1.2.9", "1.10.0"))
        self.assertFalse(may_advance("2.0.0", "1.9.0"))
        self.assertFalse(may_advance("1.2.3", "1.2.3"))

    def test_exact_retry_identity(self):
        class Registry:
            @staticmethod
            def inspect(_):
                return {"version": "1.2.3", "revision": "same", "digest": "digest"}
        self.assertEqual(inspect_exact(Registry(), "1.2.3", "same")["digest"], "digest")
        with self.assertRaises(ValueError):
            inspect_exact(Registry(), "1.2.3", "different")


if __name__ == "__main__":
    unittest.main()
