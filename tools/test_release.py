"""Regression checks for the release export boundary and reproducibility."""
import hashlib
import json
from pathlib import Path
import shutil
import tempfile
import unittest
import zipfile

import build_release
from check_release import ROOT, SKILLS, VERSION, check, expected_files


class ReleaseTests(unittest.TestCase):
    def test_unknown_file_is_rejected_without_reading(self):
        with tempfile.TemporaryDirectory() as tmp:
            target = Path(tmp)
            for name in expected_files():
                dest = target / name
                dest.parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(ROOT / name, dest)
            # Invalid UTF-8 proves the unknown file does not enter text validation.
            (target / 'private-sentinel.bin').write_bytes(b'\xff\xfe')
            errors = check(target)
            self.assertEqual(errors, ['unexpected file (not read or packaged): private-sentinel.bin'])

    def test_reproducible_exports_and_complete_standalone_skills(self):
        with tempfile.TemporaryDirectory() as tmp:
            first, second = Path(tmp) / 'one', Path(tmp) / 'two'
            build_release.build(first)
            build_release.build(second)
            self.assertEqual({p.name: p.read_bytes() for p in first.iterdir()},
                             {p.name: p.read_bytes() for p in second.iterdir()})
            with zipfile.ZipFile(first / f'law-firm-skills-plugin-{VERSION}.zip') as archive:
                names = set(archive.namelist())
                self.assertIn('plugin.json', names)
                self.assertIn('README.md', names)
                self.assertIn('skills/law-firm-setup/SKILL.md', names)
                self.assertIn('assets/listings/daily-plan.png', names)
                readme = archive.read('README.md').decode('utf-8')
                self.assertIn("Published by Sam Mollaei. Law Firm Skills is not a law firm and doesn't provide legal services.", readme)
                self.assertIn("Output is AI-generated and is not legal advice. A licensed attorney must review it before anyone relies on it.", readme)
                self.assertFalse(any(n.startswith(('docs/', 'evals/', 'tools/', 'law-firm-skills/')) for n in names))
                self.assertNotIn('.claude-plugin/marketplace.json', names)
                scripts = sorted(name for name in names if name.endswith(('.mjs', '.py', '.sh', '.exe', '.bin')))
                self.assertEqual(scripts, [
                    'skills/profit-plan/scripts/calculate.mjs',
                    'skills/profit-plan/scripts/calculate.test.mjs',
                    'skills/scale-plan/scripts/calculate.mjs',
                    'skills/scale-plan/scripts/calculate.test.mjs',
                ])
                for name in names:
                    self.assertLessEqual(archive.getinfo(name).file_size, 256 * 1024, name)
                    self.assertIn(name, expected_files())
                    self.assertEqual(archive.read(name), (ROOT / name).read_bytes())
            for skill in SKILLS:
                prefix = f'skills/{skill}/'
                required = {skill + '/' + name.removeprefix(prefix) for name in expected_files() if name.startswith(prefix)}
                with zipfile.ZipFile(first / f'{skill}.zip') as archive:
                    self.assertEqual(set(archive.namelist()), required)
            manifest = json.loads((first / 'manifest.json').read_text())
            for name, digest in manifest['artifacts'].items():
                self.assertEqual(hashlib.sha256((first / name).read_bytes()).hexdigest(), digest)

    def test_license_drift_and_trailing_blank_line_are_rejected(self):
        with tempfile.TemporaryDirectory() as tmp:
            target = Path(tmp)
            for name in expected_files():
                dest = target / name
                dest.parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(ROOT / name, dest)
            (target / 'skills/verify/LICENSE').write_text(
                (target / 'LICENSE').read_text(encoding='utf-8') + '\n', encoding='utf-8')
            (target / 'skills/law-firm-setup/LICENSE').write_text('MIT\n', encoding='utf-8')
            errors = check(target)
            self.assertEqual(errors, [
                'license must end with a single newline (copy root LICENSE): skills/verify/LICENSE',
                'license mismatch with root LICENSE (copy root LICENSE): skills/law-firm-setup/LICENSE',
            ])

    def test_output_inside_source_or_existing_directory_is_refused(self):
        with self.assertRaises(ValueError):
            build_release.build(ROOT / 'dist')
        with tempfile.TemporaryDirectory() as tmp, self.assertRaises(ValueError):
            build_release.build(tmp)


if __name__ == '__main__':
    unittest.main()
