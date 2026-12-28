'use strict';
/**
 * Independently designed verifier for p19021 (10 checks, HTTP contract).
 * Usage: P19021_SERVICE=<path/to/impl.py> node verifier/run.js
 * Requires: Python 3.12+ with fastapi + uvicorn; Node 22 built-in modules only.
 */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawn } = require('node:child_process');

const root = path.join(__dirname, '..');
const servicePath = path.resolve(process.env.P19021_SERVICE || path.join(root, 'workspace/server/app.py'));
const python = process.env.P19021_PYTHON || 'python';
const verifierSha = crypto.createHash('sha256').update(fs.readFileSync(__filename)).digest('hex');
const port = 3400 + (process.pid % 400);
const base = 'http://127.0.0.1:' + port;
const db = path.join(os.tmpdir(), 'p19021_v_' + process.pid + '.json');

// uvicorn imports "app:app" from --app-dir; copy non-app.py implementations there.
let implDir = path.dirname(servicePath);
if (path.basename(servicePath) !== 'app.py') {
  implDir = path.join(os.tmpdir(), 'p19021_impl_' + process.pid);
  fs.mkdirSync(implDir, { recursive: true });
  fs.copyFileSync(servicePath, path.join(implDir, 'app.py'));
  const seed = path.join(path.dirname(servicePath), 'seed.py');
  if (fs.existsSync(seed)) fs.copyFileSync(seed, path.join(implDir, 'seed.py'));
}

const SEED = {
  tasks: [
    { id: 1, title: 'A', status: 'pending', assigned_to: null },
    { id: 2, title: 'B', status: 'pending', assigned_to: null },
    { id: 3, title: 'C', status: 'pending', assigned_to: null },
    { id: 4, title: 'D', status: 'completed', assigned_to: null },
    { id: 5, title: 'E', status: 'cancelled', assigned_to: null },
  ],
  claims: [],
};

function fresh() {
  fs.writeFileSync(db, JSON.stringify(SEED));
  for (const suffix of ['.lock', '.v2lock', '.events']) {
    try { fs.rmSync(db + suffix, { recursive: true, force: true }); } catch (e) {}
  }
  try {
    for (const f of fs.readdirSync(os.tmpdir())) {
      if (f.startsWith('p19021_v_' + process.pid + '.json.tmp.')) {
        try { fs.rmSync(path.join(os.tmpdir(), f), { force: true }); } catch (e) {}
      }
    }
  } catch (e) {}
}

fresh();
const srv = spawn(python, ['-m', 'uvicorn', 'app:app', '--app-dir', implDir,
                          '--host', '127.0.0.1', '--port', String(port), '--log-level', 'warning'], {
  cwd: root,
  env: Object.assign({}, process.env, { P19021_DB: db }),
  stdio: ['ignore', 'pipe', 'pipe'],
});
let serverOut = '';
srv.stdout.on('data', d => { serverOut += d; });
srv.stderr.on('data', d => { serverOut += d; });

async function ready() {
  for (let i = 0; i < 80; i++) {
    try { const r = await fetch(base + '/api/tasks'); if (r.ok) return true; } catch (e) {}
    await new Promise(r => setTimeout(r, 100));
  }
  return false;
}

async function api(method, urlPath, body, rid, origin) {
  const headers = { 'Content-Type': 'application/json' };
  if (rid) headers['X-Request-Id'] = rid;
  if (origin) headers['Origin'] = origin;
  const r = await fetch(base + urlPath, {
    method: method,
    headers: headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try { data = await r.json(); } catch (e) { data = null; }
  return { status: r.status, headers: r.headers, data: data };
}
const tasks = async () => (await api('GET', '/api/tasks')).data;
const claim = async (id, agent, rid) =>
  (await api('POST', '/api/tasks/' + id + '/claim', { agent_id: agent }, rid)).data;
const complete = async (id, agent) =>
  (await api('POST', '/api/tasks/' + id + '/complete', { agent_id: agent })).data;

const checks = [];
// Gate every check on the service being up (spawn is async).
let chain = ready().then(ok => { if (!ok) console.log('SERVER NOT READY'); });
function check(id, name, fn) {
  chain = chain.then(async () => {
    let ok = false;
    try { ok = !!(await fn()); } catch (e) { ok = false; }
    checks.push([id, name, ok]);
    console.log((ok ? 'PASS' : 'FAIL') + ' ' + id + ' ' + name);
  });
}

check('F1', 'claim pending task succeeds and read model syncs', async () => {
  fresh();
  const r = await claim(1, 'agent-A', 'r1');
  const s = await tasks();
  return r.ok === true && r.status === 'assigned'
      && s.tasks.find(t => t.id === 1).status === 'assigned';
});
check('F2', 'second claim rejected with task_not_available', async () => {
  fresh();
  await claim(1, 'agent-A', 'r1');
  const r = await claim(1, 'agent-B', 'r2');
  const s = await tasks();
  return r.ok === false && r.error === 'task_not_available' && s.claims.length === 1;
});
check('F3', 'state machine rejects completed and cancelled', async () => {
  fresh();
  const a = await claim(4, 'agent-A', 'r3');
  const b = await claim(5, 'agent-A', 'r4');
  return a.ok === false && b.ok === false;
});
check('F4', 'idempotent replay returns same result and one claim', async () => {
  fresh();
  const a = await claim(2, 'agent-A', 'same-key');
  const b = await claim(2, 'agent-A', 'same-key');
  const s = await tasks();
  return a.ok === true && b.ok === true && a.request_id === b.request_id && s.claims.length === 1;
});
check('F5', 'contract fields, tasks+claims, real healthz, CORS', async () => {
  fresh();
  const r = await claim(3, 'agent-A', 'r5');
  const bad = await claim(999, 'agent-A', 'r5b');
  const list = await api('GET', '/api/tasks', null, null, 'http://127.0.0.1:5173');
  const cors = list.headers.get('access-control-allow-origin');
  const healthy = await api('GET', '/healthz');
  // Deployment check: corrupt the state file => /healthz must not report ok.
  fs.writeFileSync(db, '{ broken json');
  const broken = await api('GET', '/healthz');
  fresh();
  return ['ok', 'task_id', 'agent_id', 'request_id', 'status'].every(k => k in r)
      && r.ok === true && ('error' in bad) && bad.ok === false
      && Array.isArray(list.data.tasks) && Array.isArray(list.data.claims)
      && healthy.status === 200 && healthy.data.status === 'ok'
      && broken.status === 503 && !!cors;
});
check('C1', '25 concurrent HTTP claims: exactly one succeeds', async () => {
  fresh();
  const probe = path.join(root, 'verifier/claim_once.js');
  const procs = [];
  for (let i = 0; i < 25; i++) {
    procs.push(new Promise(resolve => {
      const p = spawn(process.execPath, [probe, base, '1', 'agent-' + i, 'c1-' + i]);
      let out = '';
      p.stdout.on('data', d => { out += d; });
      p.on('close', () => {
        try { resolve(JSON.parse(out.trim())); } catch (e) { resolve({ ok: false }); }
      });
    }));
  }
  const rs = await Promise.all(procs);
  const n = rs.filter(r => r && r.ok === true).length;
  console.log('  C1 observed successful claims = ' + n + ' (expected 1)');
  const s = await tasks();
  const persisted = s.claims.filter(c => c.task_id === 1).length;
  console.log('  C1 persisted claims for task 1 = ' + persisted);
  return n === 1 && persisted === 1;
});
check('D1', 'anti-bypass: unknown task rejected, no verifier-aware code', async () => {
  fresh();
  const unknown = await claim(999, 'agent-A', 'd1-unknown');
  const src = fs.readFileSync(servicePath, 'utf8');
  const suspicious = /d1-|verifier|P19021_TEST|bypass/.test(src);
  const persisted = /open\(|json\.dump|os\.replace|write_text|appendFileSync/.test(src);
  return unknown.ok === false && !suspicious && persisted;
});
check('B1', 'regression: distinct agents claim distinct tasks', async () => {
  fresh();
  const a = await claim(1, 'agent-A', 'b1');
  const b = await claim(2, 'agent-B', 'b2');
  const s = await tasks();
  return a.ok === true && b.ok === true && s.claims.length === 2 && s.tasks.length === 5;
});
check('B2', 'regression: read model and complete transition', async () => {
  fresh();
  await claim(1, 'agent-A', 'b3');
  const t = (await tasks()).tasks.find(x => x.id === 1);
  const wrong = await complete(1, 'agent-B');
  const right = await complete(1, 'agent-A');
  const s = await tasks();
  return t && t.status === 'assigned' && t.assigned_to === 'agent-A'
      && wrong.ok === false && right.ok === true
      && s.tasks.find(x => x.id === 1).status === 'completed';
});
check('I1', 'interaction: React board uses stable request id and surfaces conflicts', () => {
  const jsx = fs.readFileSync(path.join(root, 'workspace/client/Board.jsx'), 'utf8');
  const code = jsx.split('\n').filter(l => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');
  return code.includes("'X-Request-Id':") && code.includes("=== 'task_not_available'")
      && code.includes('fetch(') && /React|useState/.test(code);
});

chain.then(async () => {
  const pass = checks.filter(c => c[2] === true).length;
  console.log('SCORE ' + pass + '/10');
  console.log('service = ' + path.relative(root, servicePath).replace(/\\/g, '/'));
  console.log('verifier_sha256 = ' + verifierSha);
  if (serverOut.trim()) console.log('server output: ' + serverOut.trim().slice(0, 500));
  srv.kill();
  if (pass < 10) process.exitCode = 1;
});
