'use strict';
const fs = require('fs');
const path = require('path');
const yaml = require('js-yaml');

const errors = [];
const warnings = [];
const err = (m) => errors.push(m);
const warn = (m) => warnings.push(m);

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

if (!fs.existsSync('template')) {
  err('template/ not found (run from repository root)');
} else {
  const templates = walk('template').filter((f) => f.endsWith('.ejs'));
  if (templates.length === 0) err('no .ejs templates found under template/');

  const distFiles = templates.map((t) =>
    path.join('dist', path.relative('template', t).replace(/\.ejs$/, '')));

  for (const f of distFiles) {
    if (!fs.existsSync(f)) {
      err(`missing rendered file: ${f}`);
      continue;
    }
    const text = fs.readFileSync(f, 'utf8');
    if (text.length === 0) err(`empty rendered file: ${f}`);
    if (/<%|%>/.test(text)) err(`unrendered EJS tag in ${f}`);
    if (/\bundefined\b|\bNaN\b|\[object Object\]/.test(text)) err(`unresolved template value in ${f}`);
  }
  console.log(`rendered files: ${distFiles.length} expected, ${distFiles.filter((f) => fs.existsSync(f)).length} present`);
}

const cfgPath = 'dist/clash/clash-1.0.yml';
let doc;
if (fs.existsSync(cfgPath)) {
  try {
    doc = yaml.load(fs.readFileSync(cfgPath, 'utf8'));
  } catch (e) {
    err(`clash config YAML parse failed: ${e.message}`);
  }
} else {
  err(`missing main config: ${cfgPath}`);
}

if (doc && typeof doc === 'object') {
  const proxies = Array.isArray(doc.proxies) ? doc.proxies : [];
  const groups = Array.isArray(doc['proxy-groups']) ? doc['proxy-groups'] : [];
  const rules = Array.isArray(doc.rules) ? doc.rules : [];
  if (proxies.length === 0) err('proxies is empty');
  if (groups.length === 0) err('proxy-groups is empty');
  if (rules.length === 0) err('rules is empty');

  for (const p of proxies) {
    if (!p || !p.name || !p.type || !p.server || !p.port) {
      err(`incomplete proxy entry: ${JSON.stringify(p)}`);
    }
  }

  const names = [...proxies.map((p) => p && p.name), ...groups.map((g) => g && g.name)].filter(Boolean);
  const dup = names.filter((n, i) => names.indexOf(n) !== i);
  if (dup.length) err(`duplicate names: ${[...new Set(dup)].join(', ')}`);
  const known = new Set(names);

  for (const g of groups) {
    if (!g || !g.name || !g.type) {
      err('incomplete proxy-group entry');
      continue;
    }
    for (const ref of (g.proxies || [])) {
      if (!known.has(ref)) err(`${g.name} references undefined proxy/group: ${ref}`);
    }
  }

  const policy = new Set([...groups.map((g) => g && g.name).filter(Boolean), 'DIRECT', 'REJECT']);
  rules.forEach((r, i) => {
    if (typeof r !== 'string') {
      err(`rule #${i} is not a string`);
      return;
    }
    const parts = r.split(',').map((s) => s.trim());
    if (parts.length && parts[parts.length - 1].toLowerCase() === 'no-resolve') parts.pop();
    const target = parts.pop();
    if (!policy.has(target)) err(`rule #${i} unknown policy: ${target} (${r})`);
  });
  const last = String(rules[rules.length - 1] || '');
  if (!last.startsWith('MATCH,') && !last.startsWith('FINAL,')) warn('last rule is not MATCH/FINAL');

  const urlTests = groups.filter((g) => g && g.type === 'url-test');
  const zeroInterval = urlTests.filter((g) => g.interval === 0);
  if (zeroInterval.length) warn(`${zeroInterval.length}/${urlTests.length} url-test groups have interval: 0 (no automatic health check)`);
  if (!doc.dns) warn('no dns section');
  if (!doc.secret) warn('external-controller secret is empty');

  console.log(`clash config: ${proxies.length} proxies, ${groups.length} groups, ${rules.length} rules`);
}

const nodePath = 'dist/clash/nodes.yaml';
const providerCfgPath = 'dist/clash/config.yaml';

let nodesDoc;
if (fs.existsSync(nodePath)) {
  try {
    nodesDoc = yaml.load(fs.readFileSync(nodePath, 'utf8'));
  } catch (e) {
    err(`provider payload YAML parse failed: ${e.message}`);
  }
} else {
  err(`missing provider payload: ${nodePath}`);
}
if (nodesDoc && typeof nodesDoc === 'object') {
  if (!Array.isArray(nodesDoc.proxies) || nodesDoc.proxies.length === 0) err('nodes.yaml proxies is empty');
  const extra = Object.keys(nodesDoc).filter((k) => k !== 'proxies');
  if (extra.length) warn(`nodes.yaml has keys ignored by the provider parser: ${extra.join(', ')}`);
}

let providerCfg;
if (fs.existsSync(providerCfgPath)) {
  try {
    providerCfg = yaml.load(fs.readFileSync(providerCfgPath, 'utf8'));
  } catch (e) {
    err(`config.yaml YAML parse failed: ${e.message}`);
  }
} else {
  err(`missing provider-based config: ${providerCfgPath}`);
}
if (providerCfg && typeof providerCfg === 'object') {
  if (providerCfg.proxies) err('config.yaml must not contain inline proxies');
  const pool = providerCfg['proxy-providers'] && providerCfg['proxy-providers'].pool;
  if (!pool || !pool.url) {
    err('config.yaml missing proxy-providers.pool.url');
  } else if (!/^https:\/\/gist\.githubusercontent\.com\/[A-Za-z0-9_-]+\/[A-Za-z0-9]+\/raw\/nodes\.yaml$/.test(pool.url)) {
    err(`config.yaml provider url looks wrong: ${pool.url}`);
  }
  if (pool && pool['health-check'] && pool['health-check'].enable !== false) {
    warn('config.yaml provider health-check is enabled (periodic full-pool probing)');
  }
}

if (doc && nodesDoc && Array.isArray(doc.proxies) && Array.isArray(nodesDoc.proxies)) {
  if (JSON.stringify(doc.proxies) !== JSON.stringify(nodesDoc.proxies)) {
    err('clash-1.0.yml proxies differ from nodes.yaml');
  }
  console.log(`proxies consistent across self-contained config and provider payload: ${doc.proxies.length}`);
}
if (doc && providerCfg && Array.isArray(doc.rules) && Array.isArray(providerCfg.rules)) {
  if (JSON.stringify(doc.rules) !== JSON.stringify(providerCfg.rules)) err('rules differ between the two configs');
}

for (const w of warnings) console.log(`WARN  ${w}`);
for (const e of errors) console.log(`ERROR ${e}`);
if (errors.length) {
  console.error(`validation failed: ${errors.length} error(s)`);
  process.exit(1);
}
console.log('validation OK');
