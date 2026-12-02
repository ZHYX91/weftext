import { serveReady, spawnServe, stopServe } from './_cli_serve.mjs';
import { execFile } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';

const execute = promisify(execFile);
const provision = fileURLToPath(new URL('./_hosted_browser_fixture.py', import.meta.url));

export async function prepareHostedFixture(python, executable, evidence, scenario, phase = 'setup') {
  const log = path.join(evidence, 'fixture-' + phase + '.log');
  let output;
  try {
    // The fixture bounds its HTTP and owner-control calls. Let it complete verified
    // shutdown even after an error, so the process controller retains ownership.
    output = await execute(python, ['-B', provision, scenario, phase, executable, evidence], {
      windowsHide: true,
      env: { ...process.env, PYTHONUTF8: '1' },
    });
  } catch (error) {
    await writeFile(log, (error.stdout ?? '') + (error.stderr ?? ''));
    throw error;
  }
  await writeFile(log, output.stdout + output.stderr);
  return JSON.parse(await readFile(path.join(evidence, 'fixture.json'), 'utf8'));
}

export async function startHostedFixture(executable, fixture, onStderr) {
  const child = spawnServe(executable, ['--data-dir', fixture.data, '--server-config', fixture.configPath], { windowsHide: true });
  child.stderr.on('data', onStderr);
  try {
    const deadline = performance.now() + 30000;
    while (performance.now() < deadline) {
      const ready = serveReady(child);
      if (ready) return { child, base: ready.base };
      await delay(100);
    }
    throw new Error('Hosted fixture startup timed out');
  } catch (error) {
    try {
      await stopServe(child);
    } catch (shutdownError) {
      throw new AggregateError([error, shutdownError], 'Could not start and verify shutdown of the owned hosted fixture');
    }
    throw error;
  }
}
