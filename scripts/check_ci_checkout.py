"""Confirm that CI is using the expected commit and a clean source checkout."""

import os
import subprocess
import sys


def main():
    expected = os.environ.get('GITHUB_SHA')
    if not expected:
        raise SystemExit('GITHUB_SHA is required to verify the CI checkout.')
    head = subprocess.check_output(['git', 'rev-parse', 'HEAD'], encoding='ascii').strip()
    if head != expected:
        raise SystemExit(f'CI checked out {head}, expected {expected} from GITHUB_SHA.')
    status = subprocess.check_output(['git', '--no-optional-locks', '-c', 'core.quotePath=false',
                                      'status', '--porcelain=v1', '--untracked-files=all',
                                      '--ignore-submodules=none'])
    if status:
        print('CI source checkout contains staged, unstaged or untracked changes:',
              file=sys.stderr, flush=True)
        sys.stderr.buffer.write(status)
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
