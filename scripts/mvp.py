"""Build/check the product or generate an unsigned, qualified Windows candidate."""
import argparse
from contextlib import ExitStack
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
from time import perf_counter_ns
import tomllib
from uuid import uuid4

from artifact_lifecycle import ArtifactInvocation, frozen_owner_source, plan_retirement
from cargo_cache import CargoCache, digest_json, stream_owned_process, target_lock
from build_receipt import (PACKAGE_CHECK_GROUPS, NpmTool, QualifiedArtifacts, RECEIPT, load_receipt,
                           publish_receipt, qualify, selected_node, verify_qualified)
from package_inputs import (BuildArtifacts, collect_artifact, dependency_licenses, read_checked,
                            require_checkout, sha256, snapshot, validate_target)
from windows_package import artifact_catalog, load_contract, msix_version, package_windows, pe_info, sdk_tools
from windows_materials import freeze_materials

ROOT = Path(__file__).resolve().parents[1]
MONOTONIC_PERMIT_TEST = ('reminder_device_state::integration_tests::capacity::'
                         'reminder_64_member_permit_checks_within_its_real_monotonic_lifetime')
CHECK_GROUPS = ('source', 'scripts', 'frontend', 'browser', 'cli', 'rust', 'http')
# These exercise the actual development UI with injected Core fixtures. Scripts
# requiring a compiled candidate or a dedicated environment remain explicit.
BROWSER_CHECK_SCRIPTS = (
    'test_local_link_diagnostic_jump_browser.mjs',
    'test_local_link_navigation_browser.mjs',
    'test_outline_search_browser.mjs',
    'test_source_composition_browser.mjs',
    'test_source_history_browser.mjs',
    'test_reading_edit_switch_browser.mjs',
    'test_citation_live_selection_browser.mjs',
    'test_selection_review_browser.mjs',
    'test_home_inbox_browser.mjs',
    'test_source_goto_line_browser.mjs',
    'test_table_boundary_app_browser.mjs',
    'test_work_panel_app_browser.mjs',
    'test_work_panel_browser.mjs',
    'test_narrow_inspector_reader_browser.mjs',
    'test_source_search_pattern_browser.mjs',
    'test_query_controls_browser.mjs',
    'test_ui_locale_components_browser.mjs',
    'test_capture_startup_locale_browser.mjs',
)
CHECK_SCRIPTS = [
    'test_mvp.py', 'test_commit_delivery.py', 'test_local_features.py', 'test_outputs.py',
    'test_v05_completion.py', 'test_review_interchange.py', 'test_hosted.py',
    'test_hosted_editor.py', 'test_hosted_fields.py', 'test_hosted_review.py', 'test_hosted_office.py', 'test_hosted_citations_outputs.py',
    'test_v061_authoring.py', 'test_everyday.py', 'test_query_organization.py',
    'test_hierarchical_tags.py', 'test_link_diagnostics.py', 'test_v061_processing.py',
    'test_v061_processing_integration.py', 'test_recognition.py', 'test_hosted_owner_backup.py',
    'test_hosted_content_import.py', 'test_hosted_query.py', 'test_hosted_providers.py',
    'test_hosted_scopes.py', 'test_hosted_library.py', 'test_hosted_media.py',
    'test_hosted_resource_collections.py', 'test_hosted_definition.py', 'test_hosted_history.py',
    'test_hosted_navigation_fragments.py', 'test_hosted_structure.py',
    'test_hosted_knowledge_links.py', 'test_hosted_navigation_registry.py',
    'test_sync.py', 'test_sync_compound.py', 'test_sync_revalidation.py',
    'test_sync_structure.py', 'test_sync_placement.py', 'test_sync_retirement.py',
    'test_sync_history.py', 'test_remote_sync.py',
]


def run(*args, capture=False, env=None, cwd=ROOT):
    command = [str(value) for value in args]
    if capture:
        return subprocess.run(command, cwd=cwd, check=True, capture_output=True,
                              text=True, encoding='utf-8', env=env).stdout

    def display_output(line):
        binary = getattr(sys.stdout, 'buffer', None)
        if binary is not None:
            binary.write(line)
        else:
            sys.stdout.write(line.decode('utf-8', errors='replace'))
        sys.stdout.flush()

    code = stream_owned_process(command, cwd, env, display_output)
    if code:
        raise subprocess.CalledProcessError(code, command)
    return None


def metadata(cwd, env, full=False):
    args = ['cargo', 'metadata', '--locked', '--format-version', '1']
    if full:
        args.append('--offline')
    else:
        args.append('--no-deps')
    return json.loads(run(*args, capture=True, cwd=cwd, env=env))


def build(release, *, package_input=False, linker=None, windows_sdk=None):
    environment = dict(os.environ)
    npm = NpmTool.discover(environment)
    environment = npm.environment(environment)
    initial = metadata(ROOT, environment)
    target = validate_target(ROOT, initial['target_directory'])
    with ArtifactInvocation(ROOT, target, operation='package-build' if package_input else 'build') as invocation:
        print(f'Artifact invocation: {invocation.path}', flush=True)
        return _build(release, package_input=package_input, linker=linker, windows_sdk=windows_sdk,
                      environment=environment, npm=npm, target=target, invocation=invocation)


def _build(release, *, package_input, linker, windows_sdk, environment, npm, target, invocation):
    environment['CARGO_TARGET_DIR'] = str(target)
    if windows_sdk is not None:
        environment['WEFTEXT_WINDOWS_SDK_BIN'] = str(Path(windows_sdk).absolute())
    if package_input:
        environment['CARGO_BUILD_TARGET'] = 'x86_64-pc-windows-msvc'
    frozen = snapshot(ROOT, [target])
    source_root = ROOT
    package_root = None
    if package_input:
        # A before/after comparison of an edited checkout alone is not an atomic
        # source snapshot. Package builds use an owned, fixed public-source copy.
        # npm config get treats values containing a hyphenated UUID as secrets;
        # --prefix makes its default globalconfig inherit this owned path. Keep
        # UUID uniqueness without triggering redaction of nonsecret path values.
        package_root = invocation.create_directory('package-inputs', uuid4().hex)
        source_root = package_root / 'source'
        source_root.mkdir()
        for name, data in frozen.items():
            path = source_root / name
            path.parent.mkdir(parents=True, exist_ok=True)
            with path.open('xb') as stream:
                stream.write(data)
    contract = load_contract(frozen['packaging/windows/host-contract.json'])
    linker_version = None
    linker_bytes = None
    if linker is not None:
        from windows_trust import file_version
        linker = Path(linker).absolute()
        if linker.name.lower() != 'link.exe':
            raise ValueError('The packaging linker must be an explicit installed MSVC link.exe')
        linker_bytes = read_checked(linker, linker.parent)
        if pe_info(linker_bytes)['machine'] != 0x8664:
            raise ValueError('Use the actual x64 MSVC linker for the x64 package build')
        linker_version = file_version(linker)
        environment['CARGO_TARGET_X86_64_PC_WINDOWS_MSVC_LINKER'] = str(linker)
    qualification = qualify(source_root, environment, npm) if os.name == 'nt' else None
    run(*npm.command('--prefix', 'app', 'ci', '--ignore-scripts'), cwd=source_root, env=environment)
    run(*npm.command('--prefix', 'app', 'run', 'build'), cwd=source_root, env=environment)
    frontend = snapshot(source_root / 'app/dist')
    local_metadata = metadata(source_root, environment)
    app_manifest = source_root / 'crates/weftext-app/Cargo.toml'
    package_id = next(package['id'] for package in local_metadata['packages']
                      if Path(package['manifest_path']) == app_manifest)
    args = ['cargo', 'build', '--locked', '-p', 'weftext-app', '--bins',
            '--message-format=json-render-diagnostics']
    if package_input:
        args.extend(['--target', 'x86_64-pc-windows-msvc'])
    if release:
        args.append('--release')
    paths, participants = {}, set()
    def compiled(message):
        collect_artifact(message, package_id, contract['roles'], paths)
        participants.add(message['package_id'])
    # Keep the product target lock through qualification and copying, so another
    # product invocation cannot replace mutable Cargo outputs before freezing.
    with CargoCache(source_root, target, environment) as cache:
        cache.run(args, on_message=compiled)
        if set(paths) != {'desktop', 'cli'}:
            raise ValueError('Cargo did not report both real Weftext desktop and CLI executables')
        binaries = {role: read_checked(path, target) for role, path in paths.items()}
        complete_metadata = metadata(source_root, environment, full=True)
        if validate_target(source_root, complete_metadata['target_directory']) != target:
            raise ValueError('Cargo target directory changed during the build')
        if snapshot(source_root, [target]) != frozen or snapshot(source_root / 'app/dist') != frontend:
            raise ValueError('Build inputs changed during compilation; originals retained, package refused')
        if linker is not None and read_checked(linker, linker.parent) != linker_bytes:
            raise ValueError('MSVC linker changed during the build')
        catalog_path = catalog = None
        if os.name == 'nt':
            catalog = artifact_catalog(frozen, binaries, contract)
            artifact_root = invocation.create_directory('frozen-artifacts')
            if package_root is not None:
                invocation.add_reference(artifact_root, package_root)
            paths = {}
            for role, policy in contract['roles'].items():
                path = artifact_root / policy['filename']
                with path.open('xb') as stream:
                    stream.write(binaries[role])
                paths[role] = path
            catalog_path = artifact_root / 'artifact-catalog.json'
            with catalog_path.open('xb') as stream:
                stream.write(catalog)
    if qualification is not None and digest_json(qualify(source_root, environment, npm)) != digest_json(qualification):
        raise ValueError('Build tools or declared configuration changed during compilation')
    artifact_type = QualifiedArtifacts if catalog_path is not None else BuildArtifacts
    qualified = {} if catalog_path is None else {
        'receipt_path': catalog_path.parent / RECEIPT, 'qualification': qualification}
    result = artifact_type(source_root, paths, binaries, frozen, frontend, complete_metadata,
                            frozenset(participants), target, 'release' if release else 'debug', linker_version,
                            {key: environment[key] for key in ('CARGO_TARGET_DIR', 'CARGO_BUILD_TARGET',
                             'CARGO_TARGET_X86_64_PC_WINDOWS_MSVC_LINKER', 'WEFTEXT_WINDOWS_SDK_BIN') if key in environment},
                            catalog_path, catalog, **qualified)
    if isinstance(result, QualifiedArtifacts):
        publish_receipt(result)
        invocation.bind_receipt(result.receipt_path.parent, result.receipt_path)
        print(f'Build input receipt: {result.receipt_path}', flush=True)
    for role, path in paths.items():
        print(f'Built {role}: {path} (SHA-256 {sha256(binaries[role])})', flush=True)
    if catalog_path is not None:
        print(f'Artifact catalog: {catalog_path}', flush=True)
    if package_input:
        print(f'Frozen package source: {source_root}')
    return result


def selected_groups(values=None):
    if values is None:
        return CHECK_GROUPS
    if not values or any(value not in CHECK_GROUPS for value in values):
        raise ValueError('Select at least one known check group')
    return tuple(group for group in CHECK_GROUPS if group in values)


def installed_browser(environment):
    explicit = environment.get('WEFTEXT_BROWSER_EXECUTABLE')
    if explicit:
        path = Path(explicit)
        if not path.is_absolute() or not path.is_file():
            raise ValueError('WEFTEXT_BROWSER_EXECUTABLE must name an installed absolute Chrome/Chromium executable')
        return path.resolve()
    for name in ('google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser'):
        path = shutil.which(name, path=environment.get('PATH'))
        if path:
            return Path(path).resolve()
    if os.name == 'nt':
        for name in ('PROGRAMFILES', 'PROGRAMFILES(X86)', 'LOCALAPPDATA'):
            root = environment.get(name)
            if root:
                path = Path(root) / 'Google/Chrome/Application/chrome.exe'
                if path.is_file():
                    return path.resolve()
    raise ValueError('Browser checks need installed Chrome/Chromium; set WEFTEXT_BROWSER_EXECUTABLE to its absolute path')


def browser_report_directory(root, environment):
    explicit = environment.get('WEFTEXT_BROWSER_REPORT')
    if not explicit:
        return Path(tempfile.mkdtemp(prefix='weftext-browser-'))
    directory = Path(explicit)
    if not directory.is_absolute() or directory.resolve().is_relative_to(root.resolve()):
        raise ValueError('WEFTEXT_BROWSER_REPORT must be a new absolute directory outside the source tree')
    directory.mkdir(parents=True, exist_ok=False)
    return directory.resolve()


def run_browser_checks(node, root, environment, report):
    for script in BROWSER_CHECK_SCRIPTS:
        component_reports = {'test_work_panel_browser.mjs': 'work-panel',
                             'test_query_controls_browser.mjs': 'query-controls',
                             'test_ui_locale_components_browser.mjs': 'locale-components',
                             'test_source_composition_browser.mjs': 'source-composition',
                             'test_source_history_browser.mjs': 'source-history'}
        output = [report / component_reports[script]] if script in component_reports else []
        command = [str(value) for value in (node, 'scripts/' + script, *output)]
        stem = Path(script).stem
        stdout, stderr = report / (stem + '.stdout.log'), report / (stem + '.stderr.log')
        fact_path = report / (stem + '.json')
        fact = {'script': script, 'exitCode': None, 'stdout': stdout.name, 'stderr': stderr.name}
        try:
            with stdout.open('xb') as out, stderr.open('xb') as err:
                result = subprocess.run(command, cwd=root, env=environment, stdout=out, stderr=err)
            fact['exitCode'] = result.returncode
        except OSError as error:
            fact['startupError'] = str(error)
            raise
        finally:
            with fact_path.open('x', encoding='utf-8') as stream:
                json.dump(fact, stream, ensure_ascii=False)
                stream.write('\n')
            for path, stream in ((stdout, sys.stdout), (stderr, sys.stderr)):
                if not path.exists():
                    continue
                binary = getattr(stream, 'buffer', None)
                if binary is not None:
                    stream.flush()
                    with path.open('rb') as original:
                        shutil.copyfileobj(original, binary)
                    binary.flush()
                else:
                    stream.write(path.read_text(encoding='utf-8', errors='replace'))
                    stream.flush()
        print(f'{script}: exit {result.returncode}; evidence {fact_path}', flush=True)
        result.check_returncode()


def check(artifacts=None, groups=None, *, cli_check=None):
    groups = selected_groups(groups)
    if cli_check is not None and ('cli' not in groups or not callable(cli_check)):
        raise ValueError('The internal CLI check requires a callable and the CLI group')
    summary = {'schema': 'weftext-check-timings/v1', 'selectedGroups': list(groups), 'stages': []}
    if isinstance(artifacts, QualifiedArtifacts) and artifacts.receipt_path is not None:
        summary['batchId'] = artifacts.receipt_path.parent.name
    started = perf_counter_ns()
    with ExitStack() as lifecycle:
        primary = None
        try:
            _check(artifacts, groups, lifecycle, summary, cli_check)
        except BaseException as error:
            primary = error
            raise
        finally:
            # Persist the stage results before the invocation becomes eligible
            # for retirement. Its terminal lifecycle result is separate.
            summary.update(status='failed' if primary is not None else 'passed',
                           elapsedMs=(perf_counter_ns() - started) / 1_000_000)
            try:
                encoded = json.dumps(summary, ensure_ascii=True)
                if 'checkRoot' in summary:
                    with (Path(summary['checkRoot']) / 'check-timings.json').open('x', encoding='utf-8') as stream:
                        stream.write(encoded + '\n')
                print('Product check timings: ' + encoded, flush=True)
            except Exception as error:
                if primary is None:
                    raise
                primary.add_note(f'Product check timing evidence also failed: {type(error).__name__}')
    if groups == CHECK_GROUPS:
        print('Full product checks passed on the current frozen artifacts.', flush=True)
    elif groups == PACKAGE_CHECK_GROUPS:
        print('Windows package checks passed on the current frozen artifacts.', flush=True)
    else:
        print('Partial checks passed (partial; no whole-product acceptance): ' + ', '.join(groups), flush=True)


def _check(artifacts, groups, lifecycle, summary, cli_check):
    root = ROOT if artifacts is None else artifacts.source_root
    environment = dict(os.environ)
    if artifacts is not None:
        environment.update(artifacts.build_environment)
        environment['WEFTEXT_TEST_EXECUTABLE'] = str(artifacts.paths['cli'])
    npm = None
    if 'browser' in groups:
        environment['WEFTEXT_BROWSER_EXECUTABLE'] = str(installed_browser(environment))
    if any(group in groups for group in ('frontend', 'browser')) or isinstance(artifacts, QualifiedArtifacts):
        npm = NpmTool.discover(environment)
        environment = npm.environment(environment)
    node = None
    if 'scripts' in groups:
        node = npm.node if npm is not None else selected_node(environment)
        environment['PATH'] = str(node.parent) + os.pathsep + environment.get('PATH', '')
    if artifacts is None and any(group in groups for group in ('cli', 'rust', 'http')):
        raise ValueError('CLI, Rust and HTTP groups require qualified product artifacts')

    def checked(*args, **kwargs):
        return run(*args, cwd=root, env=environment, **kwargs)

    check_root = None
    if artifacts is not None or any(group in groups for group in ('scripts', 'cli')):
        target = (artifacts.target_directory if artifacts is not None else
                  validate_target(root, metadata(root, environment)['target_directory']))
        with target_lock(target):
            source_owner = ROOT
            if artifacts is not None and artifacts.catalog_path is not None:
                source_owner = frozen_owner_source(target, artifacts.catalog_path.parent) or ROOT
            invocation = lifecycle.enter_context(ArtifactInvocation(source_owner, target, operation='check'))
            print(f'Artifact invocation: {invocation.path}', flush=True)
            check_root = invocation.create_directory('checks')
            summary['checkRoot'] = str(check_root)
            if artifacts is not None:
                if artifacts.catalog_path is not None:
                    invocation.add_reference(check_root, artifacts.catalog_path.parent, allow_unknown=True)
                else:
                    invocation.retain(check_root, 'unfrozen-build-inputs; verify consumers before retirement')
        print(f'Product check root: {check_root}', flush=True)

    def source():
        checked(sys.executable, 'scripts/check.py', '--models')

    def scripts():
        checked(sys.executable, 'scripts/test_cargo_cache.py', '--fixture-root', check_root / 'cargo-inputs')
        checked(sys.executable, 'scripts/test_windows_package.py')
        checked(sys.executable, 'scripts/test_prepare_windows_package.py')
        checked(sys.executable, 'scripts/test_ci_windows_package.py')
        checked(sys.executable, 'scripts/test_ci_product_scope.py')
        checked(sys.executable, 'scripts/test_artifact_lifecycle.py')
        checked(sys.executable, 'scripts/test_linux_controlled_serve.py')
        checked(sys.executable, 'scripts/test_linux_controlled_probe.py')
        checked(sys.executable, 'scripts/test_build_receipt.py')
        checked(sys.executable, 'scripts/test_mvp_entry.py')
        checked(sys.executable, 'scripts/test_cli_contract_support.py')
        checked(sys.executable, 'scripts/test_cli_serve.py')
        checked(sys.executable, 'scripts/test_owned_worker_observer.py')
        checked(node, '--test', 'scripts/test_cli_serve.mjs')
        checked(sys.executable, 'scripts/recognition/test_schemes.py')
        checked(sys.executable, '-S', 'scripts/recognition/test_docx_reader.py')
        checked(sys.executable, '-S', 'scripts/recognition/test_product_worker_transport.py')
        checked(sys.executable, '-S', 'scripts/recognition/test_runtime_qualification.py')
        checked(sys.executable, 'resources/fonts/verify.py')

    def frontend():
        if artifacts is None:
            checked(*npm.command('--prefix', 'app', 'ci', '--ignore-scripts'))
        checked(*npm.command('--prefix', 'app', 'test'))
        if artifacts is None:
            checked(*npm.command('--prefix', 'app', 'run', 'build'))

    def browser():
        if artifacts is None and 'frontend' not in groups:
            checked(*npm.command('--prefix', 'app', 'ci', '--ignore-scripts'))
        report = browser_report_directory(root, environment)
        print(f'Development browser evidence: {report}', flush=True)
        print('Injected Core fixtures; no installed-desktop or native-IME acceptance.', flush=True)
        run_browser_checks(npm.node, root, environment, report)

    def formatting():
        checked('cargo', 'fmt', '--all', '--', '--check')

    def cli():
        if cli_check is not None:
            cli_check(artifacts)
        else:
            checked(sys.executable, 'scripts/test_cli_contract.py',
                    '--gui-executable', artifacts.paths['desktop'], '--cli-executable', artifacts.paths['cli'],
                    '--test-root', check_root / 'cli', '--output-dir', check_root / 'cli-results')

    def rust():
        with CargoCache(root, artifacts.target_directory, environment) as cache:
            def cargo(stage, *arguments):
                timed(stage, lambda: cache.run(['cargo', *arguments]), parent='rust-checks')

            cargo('clippy', 'clippy', '--locked', '--workspace', '--all-targets',
                  '--message-format=json-render-diagnostics', '--', '-D', 'warnings')
            cargo('workspace-tests', 'test', '--locked', '--workspace', '--exclude', 'weftext-app',
                  '--message-format=json-render-diagnostics', '--', '--exact', '--skip', MONOTONIC_PERMIT_TEST)
            # This real five-second permit is an isolated timing baseline;
            # retain all assertions and run it before App's complete tests.
            cargo('monotonic-permit-test', 'test', '--locked', '-p', 'weftext-core', '--lib',
                  '--message-format=json-render-diagnostics', '--', MONOTONIC_PERMIT_TEST,
                  '--exact', '--test-threads=1')
            # App fixtures have independent Core/HTTP owners but share the
            # process-wide producer registry drained by LocalService shutdown.
            # Serialize fixtures, retaining each test's own runtime concurrency.
            cargo('app-tests', 'test', '--locked', '-p', 'weftext-app',
                  '--message-format=json-render-diagnostics', '--', '--test-threads=1')

    def http():
        for script in CHECK_SCRIPTS:
            timed(script, lambda: checked(sys.executable, 'scripts/' + script, artifacts.paths['cli']),
                  parent='http')

    def verify():
        if isinstance(artifacts, QualifiedArtifacts):
            verify_qualified(artifacts, environment, npm)
        elif artifacts is not None:
            artifacts.verify_inputs(root)

    def timed(stage, action, *, parent=None):
        started = perf_counter_ns()
        record = {'stage': stage}
        if parent is not None:
            record['parent'] = parent
        summary['stages'].append(record)
        primary = None
        try:
            action()
        except BaseException as error:
            primary = error
            raise
        finally:
            record.update(elapsedMs=(perf_counter_ns() - started) / 1_000_000,
                          status='failed' if primary is not None else 'passed')
            try:
                print('Product check stage: ' + json.dumps(record), flush=True)
            except Exception as error:
                if primary is None:
                    raise
                primary.add_note(f'Product check stage output also failed: {type(error).__name__}')

    # One step list owns both full and partial execution. Rust formatting retains
    # its original position before CLI; Clippy/tests retain their position after.
    steps = (('source', 'source', source), ('scripts', 'scripts', scripts), ('frontend', 'frontend', frontend),
             ('browser', 'browser', browser), ('rust', 'rust-format', formatting), ('cli', 'cli', cli),
             ('rust', 'rust-checks', rust), ('http', 'http', http))
    # No work runs between a successful post-check and the next selected stage.
    # The same verification guards both sides, including the final check return.
    if artifacts is not None:
        timed('verify-initial', verify)
    for group, stage, step in steps:
        if group not in groups:
            continue
        primary = None
        try:
            timed(stage, step)
        except BaseException as error:
            primary = error
            raise
        finally:
            if artifacts is not None:
                try:
                    timed('verify-after-' + stage, verify)
                except Exception as error:
                    if primary is None:
                        raise
                    primary.add_note(f'Post-group frozen input verification also failed: {type(error).__name__}')


def main(argv=None, *, package_cli_check=None):
    parser = argparse.ArgumentParser(allow_abbrev=False)
    parser.add_argument('action', choices=['build', 'check', 'package', 'retirement-plan'])
    parser.add_argument('--release', action='store_true', help='Use the optimized Rust profile')
    parser.add_argument('--group', action='append', choices=CHECK_GROUPS,
                        help='Repeat to select groups; check defaults to all, including development browser checks')
    parser.add_argument('--artifacts', type=Path, help='Absolute receipt for frozen artifacts from this exact source root; check only, never reuses PASS')
    parser.add_argument('--windows-sdk', type=Path, help='x64 Windows SDK bin directory; package only')
    parser.add_argument('--offline-materials', type=Path, help='Directory containing exact repository-locked offline installers')
    parser.add_argument('--msvc-linker', type=Path, help='Installed x64 MSVC link.exe used explicitly by the package build')
    parser.add_argument('--run', dest='retirement_runs', action='append', type=Path,
                        help='Exact lifecycle record to consider; retirement-plan only')
    parser.add_argument('--current-receipt', type=Path, help='Explicit current frozen candidate receipt; retirement-plan only')
    parser.add_argument('--previous-receipt', type=Path, help='Explicit previous verified candidate receipt; retirement-plan only')
    parser.add_argument('--keep-run', action='append', type=Path, help='Preserve this exact lifecycle record; retirement-plan only')
    parser.add_argument('--keep-receipt', action='append', type=Path, help='Preserve this exact artifact receipt; retirement-plan only')
    args = parser.parse_args(argv)
    if package_cli_check is not None and (args.action != 'package' or not callable(package_cli_check)):
        raise ValueError('The internal package CLI check requires a package action and a callable')
    if args.action == 'retirement-plan':
        if (not args.retirement_runs or args.release or args.group is not None or args.artifacts is not None
                or any((args.windows_sdk, args.offline_materials, args.msvc_linker))):
            parser.error('retirement-plan requires --run and accepts only retirement selection options')
        keep = {path: 'explicit-retention' for path in (args.keep_receipt or [])}
        if args.current_receipt is not None:
            keep[args.current_receipt] = 'current'
        if args.previous_receipt is not None:
            if args.previous_receipt == args.current_receipt:
                parser.error('Current and previous frozen candidates must be different receipts')
            keep[args.previous_receipt] = 'previous-verified'
        result = plan_retirement(args.retirement_runs, keep_receipts=keep,
                                 keep_runs={path: 'explicit-retention' for path in (args.keep_run or [])})
        print(json.dumps(result, ensure_ascii=False, indent=2), flush=True)
        return result
    if any((args.retirement_runs, args.current_receipt, args.previous_receipt, args.keep_run, args.keep_receipt)):
        parser.error('Retirement selection options are accepted only for retirement-plan')
    if args.action != 'check' and (args.group is not None or args.artifacts is not None):
        parser.error('--group and --artifacts are accepted only for check; package always builds and checks fully')
    groups = selected_groups(args.group)
    tools = materials = contract = None
    if args.action == 'package':
        if os.name != 'nt' or not all((args.windows_sdk, args.offline_materials, args.msvc_linker)):
            parser.error('package requires Windows, --windows-sdk, --offline-materials and --msvc-linker')
        require_checkout(ROOT)
        contract = load_contract(read_checked(ROOT / 'packaging/windows/host-contract.json', ROOT))
        version = tomllib.loads(read_checked(ROOT / 'crates/weftext-app/Cargo.toml', ROOT).decode('utf-8'))['package']['version']
        msix_version(version)
        tools = sdk_tools(args.windows_sdk)
        materials = freeze_materials(ROOT, args.offline_materials, contract)
    elif any((args.windows_sdk, args.offline_materials, args.msvc_linker)):
        parser.error('Windows packaging inputs are accepted only for package')
    if args.artifacts is not None:
        environment = dict(os.environ)
        npm = NpmTool.discover(environment)
        environment = npm.environment(environment)
        initial = metadata(ROOT, environment)
        environment['CARGO_TARGET_DIR'] = str(validate_target(ROOT, initial['target_directory']))
        complete = metadata(ROOT, environment, full=True)
        artifacts = load_receipt(args.artifacts, ROOT, complete,
                                 'release' if args.release else 'debug', environment, npm)
    elif args.action == 'check' and not any(group in groups for group in ('cli', 'rust', 'http')):
        artifacts = None
    else:
        artifacts = build(args.release, package_input=args.action == 'package', linker=args.msvc_linker,
                          windows_sdk=args.windows_sdk)
    if args.action == 'package':
        dependency_licenses(artifacts.source_root, artifacts.metadata, artifacts.built_package_ids)
    if args.action == 'check':
        check(artifacts, groups)
    if args.action == 'package':
        source = artifacts.source_root
        if load_contract(artifacts.source['packaging/windows/host-contract.json']) != contract:
            raise ValueError('Host contract changed after package preflight')
        if sha256(artifacts.source['packaging/windows/offline-materials.json']) != materials['lockSha256']:
            raise ValueError('Offline material lock changed after package preflight')
        version = tomllib.loads(artifacts.source['crates/weftext-app/Cargo.toml'].decode('utf-8'))['package']['version']
        check_options = {'cli_check': package_cli_check} if package_cli_check is not None else {}
        package_windows(source, artifacts, version, contract, materials, tools, output_root=ROOT,
                        before_finalize=lambda: check(artifacts, PACKAGE_CHECK_GROUPS, **check_options))
    return artifacts


if __name__ == '__main__':
    main()
