const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(process.argv[2] || 'site');
const TEXT = /\[[A-ZА-ЯЁ_ ]{3,}[^\]]*\]/g;

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : p.endsWith('.html') ? [p] : [];
  });
}

const findings = [];
for (const file of walk(root)) {
  const src = fs.readFileSync(file, 'utf8');
  // blank out script/style contents, keeping newlines so line numbers stay right
  const html = src.replace(/(<(script|style)\b[^>]*>)([\s\S]*?)(<\/\2>)/gi, (m, open, _t, body, close) => open + body.replace(/[^\n]/g, ' ') + close);
  const rel = path.relative(process.cwd(), file);
  html.split('\n').forEach((line, i) => {
    for (const m of line.matchAll(/data-placeholder\b(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) findings.push(`${rel}:${i + 1}: data-placeholder=${m[1] ?? m[2] ?? m[3] ?? ''}`);
    if (/<meta[^>]*name=["']robots["'][^>]*noindex/i.test(line)) findings.push(`${rel}:${i + 1}: noindex (убрать перед запуском)`);
    for (const m of line.matchAll(TEXT)) findings.push(`${rel}:${i + 1}: ${m[0]}`);
  });
}

if (findings.length) {
  console.log(findings.join('\n'));
  process.exit(1);
}
console.log('Готово к запуску');
