'use strict';
const fs = require('fs');
const path = require('path');

const spec = process.env.GIST_FILES || 'dist/clash/clash-1.0.yml';
const pairs = spec.split(/[\s,]+/).filter(Boolean);
if (pairs.length === 0) {
  console.error('::error::GIST_FILES is empty');
  process.exit(1);
}

const files = {};
for (const pair of pairs) {
  const i = pair.lastIndexOf(':');
  const src = i < 0 ? pair : pair.slice(0, i);
  const name = i < 0 ? path.basename(pair) : pair.slice(i + 1);
  if (!src || !name) {
    console.error(`::error::invalid GIST_FILES entry: ${pair}`);
    process.exit(1);
  }
  if (!fs.existsSync(src) || fs.statSync(src).size === 0) {
    console.error(`::error::missing or empty source file: ${src}`);
    process.exit(1);
  }
  files[name] = { content: fs.readFileSync(src, 'utf8') };
}

process.stdout.write(JSON.stringify({ files }));
