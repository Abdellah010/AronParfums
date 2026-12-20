import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';

const image = process.argv[2] || 'aron-ecommerce:deployment-check';
const name = `aron-smoke-${randomUUID()}`;
const volume = `${name}-data`;
const docker = (...args) => execFileSync('docker', args, { encoding: 'utf8', timeout: 60000 }).trim();
let createdVolume = false;
let createdContainer = false;

async function start() {
  docker('run', '--detach', '--name', name, '--publish', '127.0.0.1::3001',
    '--env', 'COOKIE_SECURE=0', '--mount', `source=${volume},target=/app/data`, image);
  createdContainer = true;
  const binding = JSON.parse(docker('inspect', '--format', '{{json .NetworkSettings.Ports}}', name));
  const url = `http://127.0.0.1:${binding['3001/tcp'][0].HostPort}`;
  for (let attempt = 0; attempt < 60; attempt++) {
    try {
      if ((await fetch(`${url}/api/health`, { signal: AbortSignal.timeout(1000) })).ok) return url;
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  throw new Error('Production container failed its health check.');
}

try {
  docker('volume', 'create', '--label', 'aron-purpose=isolated-smoke-test', volume);
  createdVolume = true;
  const url = await start();
  assert.equal((await fetch(url)).status, 200);
  const adminPath=docker('exec',name,'node','--input-type=module','-e',"import{readFileSync}from'node:fs';process.stdout.write(readFileSync('/app/data/admin-path.txt','utf8').trim())");
  assert.equal((await fetch(`${url}/admin`)).status, 404);
  assert.equal((await fetch(url+adminPath)).status, 200);
  assert.equal((await (await fetch(url)).text()).includes(adminPath),false);
  assert.equal((await fetch(`${url}/api/admin/data`)).status, 401);
  const store = await (await fetch(`${url}/api/store`)).json();
  assert.equal(store.products.find(product => product.id === 'aron-parfum-pack').price, 149);
  assert.notEqual(docker('exec', name, 'id', '-u'), '0', 'Run the store as an unprivileged user.');
  docker('exec', name, 'node', '--input-type=module', '-e', `
    import { DatabaseSync } from 'node:sqlite';
    import { writeFileSync } from 'node:fs';
    const db = new DatabaseSync('/app/data/aron.sqlite');
    const settings = JSON.parse(db.prepare('SELECT value FROM settings WHERE id=1').get().value);
    settings.storeName = 'Persistence check';
    db.prepare('UPDATE settings SET value=? WHERE id=1').run(JSON.stringify(settings));
    db.close();
    writeFileSync('/app/data/uploads/persistence.png', Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aU1sAAAAASUVORK5CYII=', 'base64'));
  `);
  docker('stop', '--time', '10', name);
  docker('rm', name);
  createdContainer = false;
  const replacement = await start();
  const restored = await (await fetch(`${replacement}/api/store`)).json();
  assert.equal(restored.settings.storeName, 'Persistence check', 'Database survives container replacement.');
  assert.equal((await fetch(`${replacement}/uploads/persistence.png`)).status, 200, 'Uploads survive container replacement.');
  assert.equal((await fetch(replacement+adminPath)).status,200,'Private admin address survives container replacement.');
  console.log('Production container passed: storefront, admin protection, non-root execution, persistent database and uploads.');
} finally {
  if (createdContainer) docker('rm', '--force', name);
  if (createdVolume) docker('volume', 'rm', volume);
}
