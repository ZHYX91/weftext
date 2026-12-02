"""Conservative PR scope selection; main/manual runs always keep the Windows gate."""
import json
import os
from pathlib import Path, PurePosixPath
import re
import subprocess

from browser_checks import load_browser_registry

ROOT = Path(__file__).resolve().parents[1]
ROOT_DOCUMENTS = {'README.md', 'README.zh-CN.md', 'AGENTS.md', 'AGENTS.zh-CN.md'}


def needs_windows(paths, *, frontend_browser_paths=None):
    if frontend_browser_paths is None:
        frontend_browser_paths = load_browser_registry(ROOT).frontend_paths
    if not paths:
        return True
    for path in paths:
        if not path or path.startswith('/') or '\\' in path or any(part in ('.', '..', '') for part in path.split('/')):
            return True
        suffix = PurePosixPath(path).suffix
        if path in ROOT_DOCUMENTS or path.startswith('docs/') and suffix == '.md':
            continue
        if path in frontend_browser_paths or path == 'app/index.html':
            continue
        # Shared wire types are a contract even though they live in the UI tree.
        if path.startswith('app/src/') and suffix in ('.ts', '.css') and path != 'app/src/types.ts':
            continue
        return True
    return False


def select_scope(event_name, event, changed_paths):
    frontend_browser_paths = load_browser_registry(ROOT).frontend_paths
    if event_name != 'pull_request':
        return True, 'Main, push and manual runs retain the full Windows gate'
    try:
        pull = event['pull_request']
        base, head = pull['base']['sha'], pull['head']['sha']
        if not all(isinstance(value, str) and re.fullmatch(r'[0-9a-f]{40}', value) for value in (base, head)):
            raise ValueError('Invalid PR commit identity')
        paths = changed_paths(base, head)
        required = needs_windows(paths, frontend_browser_paths=frontend_browser_paths)
        return required, ('Native, dependency, CI, contract or unknown changes' if required
                          else 'Frontend/browser fixtures or documentation only; native Windows acceptance was not run')
    except (KeyError, TypeError, ValueError, OSError, subprocess.SubprocessError):
        return True, 'PR diff unavailable; retain the full Windows gate'


def git_changed_paths(base, head):
    # Disabling rename detection retains both the removed and added paths.
    result = subprocess.run(['git', 'diff', '--no-renames', '--name-only', '-z', base, head, '--'],
                            check=True, capture_output=True, timeout=20)
    return result.stdout.decode('utf-8').rstrip('\0').split('\0') if result.stdout else []


def main():
    event_name = os.environ.get('GITHUB_EVENT_NAME', '')
    try:
        with open(os.environ['GITHUB_EVENT_PATH'], encoding='utf-8') as stream:
            event = json.load(stream)
    except (KeyError, OSError, ValueError):
        event = {}
    required, reason = select_scope(event_name, event, git_changed_paths)
    print(json.dumps({'windows_required': required, 'reason': reason}))
    if output := os.environ.get('GITHUB_OUTPUT'):
        with open(output, 'a', encoding='utf-8') as stream:
            stream.write(f'windows_required={str(required).lower()}\n')


if __name__ == '__main__':
    main()
