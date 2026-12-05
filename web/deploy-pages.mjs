// Publishes the GitHub Pages build (web/dist, made by `npm run web:build:pages`) to this
// repository's gh-pages branch, as one new commit on top of what's there; GitHub Pages serves that
// branch. Run it with `npm run web:deploy:pages`, which builds first.
//
// Only the built files go to gh-pages; nothing in your working tree is committed or changed.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const DIST = path.join(ROOT, 'web', 'dist');
const BRANCH = 'gh-pages';
const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim();

// The build must be the Pages one: served under the base path, with its 404.html.
const base = /^PACE_BASE=(.*)$/m.exec(readFileSync(path.join(ROOT, 'web', '.env.pages'), 'utf8'))?.[1].trim();
if (!existsSync(path.join(DIST, '404.html')) || !base || !readFileSync(path.join(DIST, 'index.html'), 'utf8').includes(`${base}assets/`)) {
  console.error(`web/dist isn't a GitHub Pages build (base ${base}). Run: npm run web:build:pages`);
  process.exit(1);
}

const remote = git(ROOT, 'remote', 'get-url', 'origin');
const work = mkdtempSync(path.join(tmpdir(), 'pace-pages-'));
try {
  const exists = git(ROOT, 'ls-remote', '--heads', 'origin', BRANCH) !== '';
  if (exists) git(work, 'clone', '--quiet', '--depth', '1', '--branch', BRANCH, remote, '.');
  else {
    git(work, 'init', '--quiet', '-b', BRANCH);
    git(work, 'remote', 'add', 'origin', remote);
  }
  for (const key of ['user.name', 'user.email']) git(work, 'config', key, git(ROOT, 'config', key));

  // Replace everything with this build.
  for (const name of readdirSync(work)) if (name !== '.git') rmSync(path.join(work, name), { recursive: true, force: true });
  cpSync(DIST, work, { recursive: true });
  git(work, 'add', '--all');
  if (git(work, 'status', '--porcelain') === '') {
    console.log('gh-pages already has this build: nothing to publish.');
  } else {
    const source = git(ROOT, 'rev-parse', '--short', 'HEAD');
    git(work, 'commit', '--quiet', '-m', `Deploy the Pace web app (built from ${source}, with local changes if any)`);
    git(work, 'push', '--quiet', 'origin', BRANCH);
    const [owner, repo] = remote.replace(/\.git$/, '').split(/[/:]/).slice(-2);
    console.log(`Published to ${BRANCH}. Live in a minute or two at https://${owner.toLowerCase()}.github.io/${repo}/`);
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}
