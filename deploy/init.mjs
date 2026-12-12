import {readFile} from 'node:fs/promises';
import {createDatabase} from './storage.mjs';
import {passwordHash} from '../api.js';

const client = createDatabase();
try {
  await client.execute('CREATE TABLE IF NOT EXISTS deployment_migrations (name TEXT PRIMARY KEY)');
  for (const name of ['0000_gaonghar','0001_admin_login','portable_media']) {
    const transaction = await client.transaction('write');
    try {
      const applied = await transaction.execute({sql:'SELECT 1 FROM deployment_migrations WHERE name=?',args:[name]});
      if (!applied.rows.length) {
        const directory = name === 'portable_media' ? 'deploy' : 'drizzle';
        const sql = await readFile(new URL('../'+directory+'/'+name+'.sql',import.meta.url),'utf8');
        for (const statement of sql.split('--> statement-breakpoint')) await transaction.execute(statement.trim());
        await transaction.execute({sql:'INSERT INTO deployment_migrations VALUES(?)',args:[name]});
      }
      await transaction.commit();
    } finally {
      transaction.close();
    }
  }
  if (process.argv.includes('--admin')) {
    const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const password = process.env.ADMIN_INITIAL_PASSWORD;
    if (!email || !password || password.length < 12 || password.length > 120) {
      throw new Error('Set ADMIN_EMAIL and a 12–120 character ADMIN_INITIAL_PASSWORD.');
    }
    const emailHash = Buffer.from(await crypto.subtle.digest('SHA-256',Buffer.from(email))).toString('hex');
    const salt = crypto.randomUUID();
    const hash = await passwordHash(password,salt);
    await client.batch([
      {sql:'INSERT INTO admin_credentials VALUES(?,?,?) ON CONFLICT(email_hash) DO UPDATE SET password_hash=excluded.password_hash,salt=excluded.salt',args:[emailHash,hash,salt]},
      {sql:'DELETE FROM attempts WHERE phone=?',args:['admin:'+emailHash]},
    ],'write');
    console.log('Admin password set.');
  }
  console.log('Database ready.');
} finally {
  client.close();
}
