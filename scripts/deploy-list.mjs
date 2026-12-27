// Liste les fichiers à publier avec leur SHA-256 (« <hash>  <chemin> »), pour deploy.ps1.
//   node scripts/deploy-list.mjs <motifs séparés par |>
// Un motif exclut tout chemin qui le contient. Un dossier exclu n'est pas parcouru : .venv-tts seul compte 45 000 fichiers.
import { readdirSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const patterns = (process.argv[2] || '').toLowerCase().split('|').filter(Boolean);
const ignored = p => patterns.some(x => p.toLowerCase().includes(x));
const out = [];
(function walk(dir) {
  for (const e of readdirSync(join(ROOT, dir), { withFileTypes: true })) {
    const rel = dir + e.name;
    if (e.isDirectory()) { if (!ignored(rel + '/')) walk(rel + '/'); }
    else if (e.isFile() && !ignored(rel)) out.push(createHash('sha256').update(readFileSync(join(ROOT, rel))).digest('hex') + '  ' + rel);
  }
})('');
process.stdout.write(out.join('\n') + '\n');