"""Only an explicit frontend/doc-only PR may omit native Windows checks."""
import subprocess
from pathlib import Path
import tempfile
import unittest
from unittest.mock import Mock, patch

import ci_product_scope as scope


class ScopeTests(unittest.TestCase):
    event = {'pull_request': {'base': {'sha': 'a' * 40}, 'head': {'sha': 'b' * 40}}}

    def test_known_frontend_browser_and_documentation_changes_can_use_the_frontend_gate(self):
        self.assertFalse(scope.needs_windows(['app/src/source-search.ts', 'app/src/style.css',
            'scripts/test_source_search_pattern_browser.mjs', 'scripts/_browser_runtime.mjs',
            'docs/WORKFLOW.md', 'README.zh-CN.md']))

    def test_native_dependencies_packaging_ci_contracts_and_unknown_paths_keep_windows(self):
        for path in ('crates/weftext-core/src/lib.rs', 'Cargo.lock', 'app/package-lock.json',
                     'packaging/windows/host-contract.json', '.github/workflows/product.yml',
                     'app/src/types.ts', 'scripts/mvp.py', 'scripts/new_check.mjs', 'new-file.txt'):
            with self.subTest(path=path):
                self.assertTrue(scope.needs_windows(['app/src/editor.ts', path]))

    def test_empty_or_malformed_paths_keep_windows(self):
        for paths in ([], [''], ['../docs/a.md'], ['docs//a.md'], ['/docs/a.md'], ['docs\\a.md']):
            with self.subTest(paths=paths):
                self.assertTrue(scope.needs_windows(paths))

    def test_push_and_manual_runs_never_infer_a_reduced_scope(self):
        for event_name in ('push', 'workflow_dispatch', ''):
            reader = Mock(side_effect=AssertionError('No diff lookup'))
            required, _ = scope.select_scope(event_name, {}, reader)
            self.assertTrue(required)
            reader.assert_not_called()

    def test_unavailable_or_invalid_pr_diff_keeps_windows(self):
        for event, reader in (({}, Mock()),
                              ({'pull_request': {'base': {'sha': '--bad'}, 'head': {'sha': 'b' * 40}}}, Mock()),
                              (self.event, Mock(side_effect=subprocess.CalledProcessError(1, 'git'))),
                              (self.event, Mock(side_effect=UnicodeDecodeError('utf-8', b'\xff', 0, 1, 'invalid')))):
            with self.subTest(event=event, reader=reader):
                self.assertTrue(scope.select_scope('pull_request', event, reader)[0])

    def test_renamed_native_file_still_contributes_its_deleted_native_path(self):
        original_run = subprocess.run
        with tempfile.TemporaryDirectory(prefix='ci-scope-') as directory:
            root = Path(directory)
            def git(*args):
                return original_run(['git', *args], cwd=root, check=True, capture_output=True).stdout.decode().strip()
            git('init', '--quiet')
            original = root / 'crates/core/old.rs'
            original.parent.mkdir(parents=True)
            original.write_text('// fixture source\n', encoding='utf-8')
            git('add', '--all')
            identity = ('-c', 'user.name=Scope fixture', '-c', 'user.email=scope@example.invalid')
            git(*identity, 'commit', '-qm', 'native source')
            base = git('rev-parse', 'HEAD')
            (root / 'app/src').mkdir(parents=True)
            git('mv', 'crates/core/old.rs', 'app/src/new.ts')
            git(*identity, 'commit', '-qm', 'move source')
            head = git('rev-parse', 'HEAD')
            with patch.object(scope.subprocess, 'run', side_effect=lambda args, **kwargs:
                              original_run(args, cwd=root, **kwargs)):
                paths = scope.git_changed_paths(base, head)
            self.assertIn('crates/core/old.rs', paths)
            self.assertIn('app/src/new.ts', paths)
            self.assertTrue(scope.needs_windows(paths))

    def test_reduced_pr_scope_explicitly_does_not_claim_native_acceptance(self):
        reader = Mock(return_value=['app/src/editor.ts'])
        required, reason = scope.select_scope('pull_request', self.event, reader)
        self.assertFalse(required)
        self.assertIn('native Windows acceptance was not run', reason)
        reader.assert_called_once_with('a' * 40, 'b' * 40)


if __name__ == '__main__':
    unittest.main()
