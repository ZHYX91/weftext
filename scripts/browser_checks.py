"""Classify every browser script and define the development browser gate."""
from dataclasses import dataclass
from enum import Enum
from pathlib import Path
import re


class BrowserMode(Enum):
    FRONTEND_GATE = ('Locked app dependencies and installed Chrome/Chromium', (), ())
    EXPLICIT_FRONTEND = ('App dependencies, Playwright and compatible Chromium', (), ())
    EXPLICIT_FRONTEND_REPORT = ('App dependencies, Playwright and compatible Chromium', ('NEW_OUTPUT',), ())
    EXPLICIT_FRONTEND_REPORT_ENV = ('App dependencies, Playwright and installed Chrome', (),
                                    ('WEFTEXT_BROWSER_REPORT',))
    CANDIDATE = ('Candidate CLI, Playwright and compatible Chromium', ('CLI', 'NEW_OUTPUT'), ())
    CANDIDATE_WITH_RECEIPT = ('Candidate CLI with adjacent catalog and build receipt, Playwright and compatible Chromium',
                              ('ABSOLUTE_CLI', 'ABSOLUTE_NEW_OUTPUT'), ())
    CAPTURE_CANDIDATE = ('Candidate CLI with adjacent catalog and build receipt, app dependencies, Playwright and Chrome',
                         (), ('WEFTEXT_TEST_EXECUTABLE', 'WEFTEXT_BROWSER_REPORT'))

    def __init__(self, prerequisites, arguments, environment):
        self.prerequisites = prerequisites
        self.arguments = arguments
        self.environment = environment


@dataclass(frozen=True)
class BrowserCheck:
    script: str
    mode: BrowserMode
    report_directory: str | None = None
    options: tuple[str, ...] = ()
    environment: tuple[str, ...] = ()
    prerequisites: tuple[str, ...] = ()

    @property
    def path(self):
        return 'scripts/' + self.script

    @property
    def required_arguments(self):
        return ('ABSOLUTE_NEW_OUTPUT',) if self.report_directory else self.mode.arguments

    @property
    def required_environment(self):
        return self.mode.environment + self.environment

    def default_arguments(self, report):
        return (report / self.report_directory,) if self.report_directory else ()


GATE = BrowserMode.FRONTEND_GATE
FRONTEND = BrowserMode.EXPLICIT_FRONTEND
FRONTEND_REPORT = BrowserMode.EXPLICIT_FRONTEND_REPORT
FRONTEND_REPORT_ENV = BrowserMode.EXPLICIT_FRONTEND_REPORT_ENV
CANDIDATE = BrowserMode.CANDIDATE
CANDIDATE_WITH_RECEIPT = BrowserMode.CANDIDATE_WITH_RECEIPT
CAPTURE_CANDIDATE = BrowserMode.CAPTURE_CANDIDATE
PYTHON = ('WEFTEXT_PYTHON',)

# The gate consumes its entries in declaration order. Explicit workflows keep
# their own prerequisites and never enter the default gate.
CHECKS = (
    BrowserCheck('test_local_link_diagnostic_jump_browser.mjs', GATE, options=('switch|edit',)),
    BrowserCheck('test_local_link_navigation_browser.mjs', GATE),
    BrowserCheck('test_outline_search_browser.mjs', GATE),
    BrowserCheck('test_source_composition_browser.mjs', GATE, report_directory='source-composition'),
    BrowserCheck('test_source_history_browser.mjs', GATE, report_directory='source-history'),
    BrowserCheck('test_reading_edit_switch_browser.mjs', GATE),
    BrowserCheck('test_citation_live_selection_browser.mjs', GATE),
    BrowserCheck('test_selection_review_browser.mjs', GATE),
    BrowserCheck('test_home_inbox_browser.mjs', GATE),
    BrowserCheck('test_source_goto_line_browser.mjs', GATE, options=('--baseline',)),
    BrowserCheck('test_table_boundary_app_browser.mjs', GATE),
    BrowserCheck('test_work_panel_app_browser.mjs', GATE),
    BrowserCheck('test_work_panel_browser.mjs', GATE, report_directory='work-panel'),
    BrowserCheck('test_narrow_inspector_reader_browser.mjs', GATE),
    BrowserCheck('test_system_theme_browser.mjs', GATE, report_directory='system-theme'),
    BrowserCheck('test_source_search_pattern_browser.mjs', GATE),
    BrowserCheck('test_query_controls_browser.mjs', GATE, report_directory='query-controls'),
    BrowserCheck('test_ui_locale_components_browser.mjs', GATE, report_directory='locale-components'),
    BrowserCheck('test_recognition_browser.mjs', GATE, report_directory='recognition'),
    BrowserCheck('test_capture_startup_locale_browser.mjs', GATE),
    BrowserCheck('test_capture_recovery_browser.mjs', GATE, report_directory='capture-recovery'),

    BrowserCheck('test_capture_fields_browser.mjs', FRONTEND_REPORT_ENV),
    BrowserCheck('test_capture_mount_browser.mjs', FRONTEND_REPORT_ENV),
    BrowserCheck('test_everyday_picker_composition_browser.mjs', FRONTEND),
    BrowserCheck('test_knowledge_graph_browser.mjs', FRONTEND_REPORT),
    BrowserCheck('test_library_style_reset_focus_browser.mjs', FRONTEND, options=('--baseline',)),
    BrowserCheck('test_local_history_focus_browser.mjs', FRONTEND, options=('--baseline',)),
    BrowserCheck('test_native_list_browser.mjs', FRONTEND),
    BrowserCheck('test_node_contents_browser.mjs', FRONTEND_REPORT),
    BrowserCheck('test_personal_input_storage_browser.mjs', FRONTEND_REPORT_ENV),
    BrowserCheck('test_reading_outline_location_browser.mjs', FRONTEND),
    BrowserCheck('test_ribbon_dock_view_browser.mjs', FRONTEND),
    BrowserCheck('test_source_search_composition_browser.mjs', FRONTEND),
    BrowserCheck('test_task_reminder_components_browser.mjs', FRONTEND_REPORT),
    BrowserCheck('test_task_reminder_form_browser.mjs', FRONTEND_REPORT),

    BrowserCheck('test_capture_workspace_browser.mjs', CAPTURE_CANDIDATE),
    BrowserCheck('test_creation_delivery_browser.mjs', CANDIDATE, options=('CASE',),
                 prerequisites=('Absolute CLI and output paths',)),
    BrowserCheck('test_diagram_app_browser.mjs', CANDIDATE, options=('--self-test instead of CLI and output',)),
    BrowserCheck('test_diagram_browser.mjs', CANDIDATE, prerequisites=('App dependencies',)),
    BrowserCheck('test_everyday_browser.mjs', CANDIDATE),
    BrowserCheck('test_external_html_paste_browser.mjs', CANDIDATE, options=('--hosted', '--dev')),
    BrowserCheck('test_hosted_browser.mjs', CANDIDATE),
    BrowserCheck('test_hosted_citations_outputs_browser.mjs', CANDIDATE, options=('--last',), environment=PYTHON),
    BrowserCheck('test_hosted_content_import_browser.mjs', CANDIDATE, environment=PYTHON),
    BrowserCheck('test_hosted_definition_browser.mjs', CANDIDATE),
    BrowserCheck('test_hosted_fields_browser.mjs', CANDIDATE),
    BrowserCheck('test_hosted_history_browser.mjs', CANDIDATE),
    BrowserCheck('test_hosted_input_checkpoint_browser.mjs', CANDIDATE),
    BrowserCheck('test_hosted_knowledge_links_browser.mjs', CANDIDATE,
                 options=('--only-search-preview', '--only-media-navigation'), environment=PYTHON),
    BrowserCheck('test_hosted_library_browser.mjs', CANDIDATE, environment=PYTHON),
    BrowserCheck('test_hosted_media_browser.mjs', CANDIDATE, options=('--trash-only MANIFEST',), environment=PYTHON),
    BrowserCheck('test_hosted_navigation_registry_browser.mjs', CANDIDATE, environment=PYTHON),
    BrowserCheck('test_hosted_node_fragments_browser.mjs', CANDIDATE, options=('--remaining',), environment=PYTHON),
    BrowserCheck('test_hosted_office_browser.mjs', CANDIDATE, prerequisites=('Python',)),
    BrowserCheck('test_hosted_owner_backup_browser.mjs', CANDIDATE, environment=PYTHON),
    BrowserCheck('test_hosted_personal_input_browser.mjs', CANDIDATE),
    BrowserCheck('test_hosted_providers_browser.mjs', CANDIDATE, environment=PYTHON),
    BrowserCheck('test_hosted_query_browser.mjs', CANDIDATE, environment=PYTHON),
    BrowserCheck('test_hosted_resource_collections_browser.mjs', CANDIDATE, environment=PYTHON),
    BrowserCheck('test_hosted_review_browser.mjs', CANDIDATE),
    BrowserCheck('test_hosted_scopes_browser.mjs', CANDIDATE, environment=PYTHON),
    BrowserCheck('test_hosted_structure_browser.mjs', CANDIDATE, options=('--first|--remaining',), environment=PYTHON),
    BrowserCheck('test_input_latency_browser.mjs', CANDIDATE,
                 options=('--hosted', '--dev', '--smoke', '--fixture=NAME', '--collapse-preview', '--recovery-check')),
    BrowserCheck('test_library_creation_browser.mjs', CANDIDATE, options=('--dev',)),
    BrowserCheck('test_link_diagnostics_browser.mjs', CANDIDATE),
    BrowserCheck('test_notes_numbering_browser.mjs', CANDIDATE, options=('--dev',), environment=PYTHON),
    BrowserCheck('test_query_organization_browser.mjs', CANDIDATE),
    BrowserCheck('test_recognition_product_browser.mjs', CANDIDATE,
                 options=('--dev', '--with-provenance', '--retirement-proof-only'),
                 prerequisites=('Recognition runtime, sample fixtures and selection file',)),
    BrowserCheck('test_remote_sync_browser.mjs', CANDIDATE),
    BrowserCheck('test_save_write_refusal_browser.mjs', CANDIDATE,
                 prerequisites=('Windows and the development frontend',)),
    BrowserCheck('test_source_style_browser.mjs', CANDIDATE, options=('--hosted',)),
    BrowserCheck('test_sync_browser.mjs', CANDIDATE),
    BrowserCheck('test_sync_compound_browser.mjs', CANDIDATE, options=('--only=CASE_NUMBERS',)),
    BrowserCheck('test_sync_directory_browser.mjs', CANDIDATE),
    BrowserCheck('test_sync_history_browser.mjs', CANDIDATE),
    BrowserCheck('test_sync_placement_browser.mjs', CANDIDATE, prerequisites=('Python',)),
    BrowserCheck('test_sync_refresh_browser.mjs', CANDIDATE),
    BrowserCheck('test_sync_revalidation_browser.mjs', CANDIDATE, options=('--only=CASE_NUMBERS',)),
    BrowserCheck('test_sync_trash_browser.mjs', CANDIDATE),
    BrowserCheck('test_table_copy_local_browser.mjs', CANDIDATE, options=('--dev',)),
    BrowserCheck('test_tables_browser.mjs', CANDIDATE, options=('--dev', '--basic')),
    BrowserCheck('test_tag_scale_browser.mjs', CANDIDATE, environment=PYTHON),
    BrowserCheck('test_v061_authoring_browser.mjs', CANDIDATE),
    BrowserCheck('test_v063_completion_browser.mjs', CANDIDATE),
    BrowserCheck('test_workspace_layout_browser.mjs', CANDIDATE_WITH_RECEIPT, options=('--dev',)),
)

FRONTEND_HELPERS = (
    'scripts/_browser_runtime.mjs',
    'scripts/_workspace_browser.mjs',
)


@dataclass(frozen=True)
class BrowserRegistry:
    default_checks: tuple[BrowserCheck, ...]
    frontend_paths: frozenset[str]


def load_browser_registry(root):
    paths, report_directories, evidence_stems, default_checks = set(), set(), set(), []
    for check in CHECKS:
        if (not isinstance(check, BrowserCheck) or not isinstance(check.mode, BrowserMode)
                or not isinstance(check.script, str)
                or not re.fullmatch(r'(?:[\w-]+/)*test_[\w-]+_browser\.mjs', check.script, flags=re.ASCII)):
            raise ValueError(f'Invalid browser check declaration: {check!r}')
        if check.path in paths:
            raise ValueError(f'Duplicate browser check declaration: {check.path}')
        paths.add(check.path)
        for values in (check.options, check.environment, check.prerequisites):
            if not isinstance(values, tuple) or any(not isinstance(value, str) or not value.strip() for value in values):
                raise ValueError(f'Invalid browser check inputs: {check.path}')
        if any(not re.fullmatch(r'[A-Z_][A-Z0-9_]*', value) for value in check.required_environment):
            raise ValueError(f'Invalid browser check environment: {check.path}')
        directory = check.report_directory
        if directory is not None:
            if (check.mode is not GATE or not isinstance(directory, str)
                    or not re.fullmatch(r'[a-z0-9-]+', directory) or directory in report_directories):
                raise ValueError(f'Invalid or duplicate browser report directory for {check.path}: {directory!r}')
            report_directories.add(directory)
        if check.mode is GATE:
            if check.environment or check.prerequisites:
                raise ValueError(f'Default browser check cannot require extra inputs: {check.path}')
            stem = Path(check.script).stem.casefold()
            if stem in evidence_stems:
                raise ValueError(f'Duplicate default browser evidence filename: {check.path}')
            evidence_stems.add(stem)
            default_checks.append(check)
    if not default_checks:
        raise ValueError('Browser registry needs at least one default check')

    discovered = {path.relative_to(root).as_posix() for path in Path(root, 'scripts').rglob('test_*_browser.mjs')
                  if path.is_file()}
    if paths != discovered:
        raise ValueError(f'Browser registry does not match the scripts: unregistered={sorted(discovered - paths)}, '
                         f'missing={sorted(paths - discovered)}')
    helpers = set()
    for helper in FRONTEND_HELPERS:
        if (not isinstance(helper, str)
                or not re.fullmatch(r'scripts/(?:[\w-]+/)*_[\w-]+\.mjs', helper, flags=re.ASCII)
                or helper in helpers or not Path(root, helper).is_file()):
            raise ValueError(f'Invalid, duplicate or missing frontend browser helper: {helper!r}')
        helpers.add(helper)
    return BrowserRegistry(tuple(default_checks), frozenset(helpers | {check.path for check in default_checks}))
