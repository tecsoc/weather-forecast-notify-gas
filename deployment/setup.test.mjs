import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, globSync, mkdirSync, mkdtempDisposableSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';

function fixture(t) {
  const home = mkdtempDisposableSync(join(tmpdir(), 'clasp-test-'));
  t.after(() => home.remove());
  const cwd = join(home.path, 'project');
  mkdirSync(cwd);
  const env = {
    HOME: home.path,
    USERPROFILE: home.path,
    SCRIPT_ID: 'test-project',
    CLIENT_ID: 'test-client',
    CLIENT_SECRET: 'test-secret',
    REFRESH_TOKEN: 'test-refresh',
  };
  return { cwd, env, encoding: 'utf8', stdio: 'pipe' };
}

const setup = join(import.meta.dirname, 'setup.mjs');
const root = resolve(import.meta.dirname, '..');

test('clasp selects the GAS sources and manifest only', (t) => {
  const options = fixture(t);
  cpSync(join(root, 'src'), join(options.cwd, 'src'), { recursive: true });
  execFileSync(process.execPath, [setup], options);
  const credentials = join(options.env.HOME, '.clasprc.json');
  assert.equal(statSync(credentials).mode & 0o077, 0);

  const clasp = join(root, 'node_modules/.bin/clasp');
  const status = execFileSync(clasp, ['status', '--json'], {
    ...options,
    env: { ...options.env, PATH: process.env.PATH },
  });
  const sources = globSync('src/**/*.js', { cwd: root });
  assert.ok(sources.length > 0);
  assert.deepEqual(JSON.parse(status).filesToPush.sort(), [...sources, 'src/appsscript.json'].sort());
});

test('missing credentials stop setup before any config is written', (t) => {
  const options = fixture(t);
  options.env.REFRESH_TOKEN = '';
  assert.throws(() => execFileSync(process.execPath, [setup], options), /Missing REFRESH_TOKEN/);
  assert.deepEqual(globSync('**/.clasp*.json', { cwd: options.env.HOME }), []);
});

test('an existing login is preserved and setup leaves no partial project', (t) => {
  const options = fixture(t);
  const login = join(options.env.HOME, '.clasprc.json');
  writeFileSync(login, 'existing');
  assert.throws(() => execFileSync(process.execPath, [setup], options), /EEXIST/);
  assert.equal(readFileSync(login, 'utf8'), 'existing');
  assert.deepEqual(globSync('**/.clasp*.json', { cwd: options.env.HOME }), ['.clasprc.json']);
});
