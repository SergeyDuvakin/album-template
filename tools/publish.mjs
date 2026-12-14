// Publish dist/ into a folder of another GitHub Pages repo (e.g. SergeyDuvakin/SergeyDuvakin.github.io → neon/).
// Dry run by default: clones, replaces the folder, shows what would change. Pushes only with --push.
// Uses your local git/gh credentials; never stores tokens. Never force-pushes.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, cpSync, existsSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const args = Object.fromEntries(process.argv.slice(2).map((a, i, all) => a.startsWith('--') ? [a.slice(2), all[i + 1] && !all[i + 1].startsWith('--') ? all[i + 1] : true] : null).filter(Boolean));
const repo = args.repo, dir = args.dir, push = !!args.push, msg = args.message || ('Обновить ' + dir + '/ из ' + process.cwd().split('/').pop());
if (!repo || !dir || dir === true) { console.error('usage: node tools/publish.mjs --repo owner/name --dir folder [--locked] [--push] [--message "…"]'); process.exit(2); }
if (!existsSync('dist/index.html')) { console.error('Нет dist/ — сначала npm run build'); process.exit(2); }
if (args.locked && !existsSync('dist/d.bin')) { console.error('--locked: сборка без замка! Собери с ALBUM_PASSWORD (в .env.local) и повтори'); process.exit(2); }
if (/[.]{2}|^\//.test(dir)) { console.error('Плохая папка'); process.exit(2); }
const sh = (cmd, a, o = {}) => execFileSync(cmd, a, { stdio: 'pipe', encoding: 'utf8', ...o });
const tmp = mkdtempSync(join(tmpdir(), 'album-publish-'));
try {
  sh('gh', ['repo', 'clone', repo, tmp, '--', '--depth', '1']);
  const target = join(tmp, dir);
  rmSync(target, { recursive: true, force: true });
  cpSync('dist', target, { recursive: true });
  sh('git', ['add', '-A', dir], { cwd: tmp });
  const stat = sh('git', ['diff', '--cached', '--stat'], { cwd: tmp });
  console.log(stat || 'Нет изменений');
  console.log('Файлов в ' + dir + '/: ' + readdirSync(target, { recursive: true }).length);
  if (!stat.trim()) process.exit(0);
  if (!push) { console.log('\nСухой прогон: ничего не отправлено. Для публикации добавь --push'); process.exit(0); }
  sh('git', ['commit', '-m', msg], { cwd: tmp });
  sh('git', ['push', 'origin', 'HEAD'], { cwd: tmp, stdio: 'inherit' });
  console.log('Опубликовано: ' + repo + ' → ' + dir + '/ (GitHub Pages обновится за 1–2 минуты)');
} finally { rmSync(tmp, { recursive: true, force: true }); }
