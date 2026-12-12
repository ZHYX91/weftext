"""Only an explicit frontend/doc-only PR may omit native Windows checks."""
import subprocess
from dataclasses import replace
from pathlib import Path
import tempfile
import unittest
from unittest.mock import Mock, patch

import ci_product_scope as scope
import browser_checks as browser


class ScopeTests(unittest.TestCase):
    event = {'pull_request': {'base': {'sha': 'a' * 40}, 'head': {'sha': 'b' * 40}}}

    def test_unit_tests_styles_default_browser_and_documentation_can_use_the_frontend_gate(self):
        self.assertFalse(scope.needs_windows(['app/src/source-search.test.ts', 'app/src/style.css',
            'scripts/test_source_search_pattern_browser.mjs', 'scripts/_browser_runtime.mjs',
            'docs/WORKFLOW.md', 'README.zh-CN.md', 'CONTRIBUTING.md', 'CONTRIBUTING.zh-CN.md',
            'SECURITY.md', 'SECURITY.zh-CN.md']))

    def test_native_dependencies_packaging_ci_contracts_and_unknown_paths_keep_windows(self):
        for path in ('crates/weftext-core/src/lib.rs', 'Cargo.lock', 'app/package-lock.json',
                     'packaging/windows/host-contract.json', '.github/workflows/product.yml',
                     'scripts/mvp.py', 'scripts/browser_checks.py',
                     'scripts/test_capture_workspace_browser.mjs', 'scripts/test_capture_mount_browser.mjs',
                     'scripts/_cli_serve.mjs', 'scripts/new_check.mjs', 'new-file.txt', 'SECURITY.extra.md'):
            with self.subTest(path=path):
                self.assertTrue(scope.needs_windows(['app/src/editor.test.ts', path]))

    def test_production_app_modules_and_bundle_entry_points_keep_windows(self):
        for path in ('app/src/source-search.ts', 'app/src/native-host.ts', 'app/src/types.ts',
                     'app/src/hosted-http-regression.ts', 'app/index.html', 'app/capture.html',
                     'app/hosted.html', 'app/vite.config.ts'):
            with self.subTest(path=path):
                self.assertTrue(scope.needs_windows([path]))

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
            git('mv', 'crates/core/old.rs', 'app/src/new.test.ts')
            git(*identity, 'commit', '-qm', 'move source')
            head = git('rev-parse', 'HEAD')
            with patch.object(scope.subprocess, 'run', side_effect=lambda args, **kwargs:
                              original_run(args, cwd=root, **kwargs)):
                paths = scope.git_changed_paths(base, head)
            self.assertIn('crates/core/old.rs', paths)
            self.assertIn('app/src/new.test.ts', paths)
            self.assertFalse(scope.needs_windows(['app/src/new.test.ts']))
            self.assertTrue(scope.needs_windows(paths))

    def test_reduced_pr_scope_explicitly_does_not_claim_native_acceptance(self):
        reader = Mock(return_value=['app/src/editor.test.ts'])
        required, reason = scope.select_scope('pull_request', self.event, reader)
        self.assertFalse(required)
        self.assertIn('Windows product gate was not run', reason)
        reader.assert_called_once_with('a' * 40, 'b' * 40)

    def test_hosted_knowledge_navigation_options_share_one_explicit_candidate_entry(self):
        checks = [check for check in browser.CHECKS if check.script == 'test_hosted_knowledge_links_browser.mjs']
        self.assertEqual(len(checks), 1)
        check, = checks
        self.assertIs(check.mode, browser.CANDIDATE)
        self.assertEqual(check.required_arguments, ('CLI', 'NEW_OUTPUT'))
        self.assertEqual(check.required_environment, ('WEFTEXT_PYTHON',))
        self.assertEqual(check.options, ('--only-search-preview', '--only-media-navigation'))
        self.assertNotIn(check, browser.load_browser_registry(scope.ROOT).default_checks)

    def test_scope_tracks_a_new_default_check_from_the_same_registry(self):
        with tempfile.TemporaryDirectory(prefix='browser-registry-') as directory:
            root = Path(directory)
            check = browser.BrowserCheck('nested/test_new_browser.mjs', browser.GATE)
            script = root / check.path
            script.parent.mkdir(parents=True)
            script.touch()
            with patch.object(scope, 'ROOT', root), patch.object(browser, 'FRONTEND_HELPERS', ()), \
                    patch.object(browser, 'CHECKS', (check,)):
                self.assertEqual(browser.load_browser_registry(root).default_checks, (check,))
                self.assertFalse(scope.select_scope('pull_request', self.event, Mock(return_value=[check.path]))[0])

    def test_unregistered_missing_duplicate_and_invalid_browser_declarations_fail(self):
        with tempfile.TemporaryDirectory(prefix='browser-registry-') as directory:
            root = Path(directory)
            check = browser.BrowserCheck('test_first_browser.mjs', browser.GATE)
            script = root / check.path
            script.parent.mkdir()
            script.touch()
            nested = script.parent / 'nested/test_new_browser.mjs'
            nested.parent.mkdir()
            nested.touch()
            stale = replace(check, script='test_deleted_browser.mjs')
            cases = (
                ((check,), 'unregistered=.*scripts/nested/test_new_browser.mjs'),
                ((check, stale), 'missing=.*scripts/test_deleted_browser.mjs'),
                ((check, check), 'Duplicate browser check declaration'),
                ((replace(check, mode='unknown'),), 'Invalid browser check declaration'),
                ((replace(check, report_directory='../outside'),), 'Invalid or duplicate browser report directory'),
                ((replace(check, environment=('WEFTEXT_TEST_EXECUTABLE',)),), 'cannot require extra inputs'),
            )
            for checks, message in cases:
                with self.subTest(checks=checks), patch.object(scope, 'ROOT', root), \
                        patch.object(browser, 'CHECKS', checks), patch.object(browser, 'FRONTEND_HELPERS', ()), \
                        self.assertRaisesRegex(ValueError, message):
                    scope.select_scope('push', {}, Mock())


if __name__ == '__main__':
    unittest.main()
