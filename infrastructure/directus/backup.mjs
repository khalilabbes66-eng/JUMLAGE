import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { pipeline } from 'node:stream/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const infrastructure = fileURLToPath(new URL('../', import.meta.url));
const compose = ['compose', '-f', join(infrastructure, 'compose.yaml')];
if (process.env.JUMLAGE_COMPOSE_OVERRIDE) compose.push('-f', process.env.JUMLAGE_COMPOSE_OVERRIDE);
const project = process.env.JUMLAGE_COMPOSE_PROJECT;
if (project) compose.push('-p', project);
compose.push('--env-file', process.env.JUMLAGE_DIRECTUS_ENV_FILE
  ? resolve(process.env.JUMLAGE_DIRECTUS_ENV_FILE) : join(infrastructure, '.env'));

function run(args, output, input) {
  const child = spawn('docker', [...compose, ...args], {
    stdio: [input ? 'pipe' : 'ignore', output ? 'pipe' : 'ignore', 'inherit'],
  });
  const complete = new Promise((accept, reject) => {
    child.once('error', reject);
    child.once('close', code => code === 0 ? accept() : reject(new Error('Docker operation failed with exit code ' + code)));
  });
  return Promise.all([complete,
    ...(output ? [pipeline(child.stdout, createWriteStream(output, { mode: 0o600, flags: 'wx' }))] : []),
    ...(input ? [pipeline(createReadStream(input), child.stdin)] : []),
  ]);
}

async function digest(file) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest('hex');
}

const database = 'database';
const upload = 'directus';
const files = ['database.dump', 'uploads.tgz'];
const pg = (tool, args) => ['exec', '-T', database, 'sh', '-ec',
  'exec ' + tool + ' -U "$POSTGRES_USER" -d "$POSTGRES_DB" ' + args];
const tar = ['run', '-T', '--rm', '--no-deps', '--entrypoint', 'tar', upload, '-C', '/directus/uploads'];
const command = process.argv[2];

try {
  if (command === 'backup') {
    const root = join(infrastructure, '.env.backups');
    await mkdir(root, { recursive: true, mode: 0o700 });
    const folder = await mkdtemp(join(root, new Date().toISOString().slice(0, 10) + '-'), { mode: 0o700 });
    await run(pg('pg_dump', '-Fc --no-owner --no-acl'), join(folder, files[0]));
    await run(['exec','-T',upload,'tar','-C','/directus/uploads','-czf','-','.'], join(folder, files[1]));
    const hashes = Object.fromEntries(await Promise.all(files.map(async file => [file, await digest(join(folder, file))])));
    await writeFile(join(folder, 'sha256.json'), JSON.stringify(hashes, null, 2) + '\n', { mode: 0o600, flag: 'wx' });
    console.log('Verified local backup directory: ' + folder);
  } else if (command === 'restore') {
    if (!/^jumlage-restore-[a-z0-9-]+$/.test(project ?? '') || !process.argv[3]) {
      throw new Error('Restore requires a dedicated jumlage-restore-* Compose project and a backup directory.');
    }
    const folder = resolve(process.argv[3]);
    const manifest = JSON.parse(await readFile(join(folder, 'sha256.json'), 'utf8'));
    for (const file of files) {
      if (await digest(join(folder, file)) !== manifest[file]) throw new Error('Backup checksum mismatch for ' + file);
    }
    await run(['up','-d','--wait',database]);
    // Directus must remain stopped. Refuse to merge a dump into any existing schema.
    await run(['stop',upload]);
    await run(pg('psql', '-X -v ON_ERROR_STOP=1 -c ' + "'DO $guard$ BEGIN IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = ''public'') THEN RAISE EXCEPTION ''Restore target must be empty''; END IF; END $guard$;'".replaceAll("''", "'\\''")));
    await run(pg('pg_restore', '--exit-on-error --no-owner --no-acl --single-transaction'), undefined, join(folder, files[0]));
    await run([...tar,'-xzf','-'], undefined, join(folder, files[1]));
    console.log('Database and uploads restored to ' + project + '. Start Directus to verify.');
  } else {
    throw new Error('Use backup or restore <backup-directory>.');
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
