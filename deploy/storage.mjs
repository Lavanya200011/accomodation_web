import { createClient } from '@libsql/client/web';

export function createDatabase(settings = process.env) {
  const { TURSO_DATABASE_URL: url, TURSO_AUTH_TOKEN: authToken } = settings;
  if (!url || !authToken) throw new Error('Set TURSO_DATABASE_URL and TURSO_AUTH_TOKEN.');
  return createClient({url, authToken});
}

export function bindStorage(client) {
  class Statement {
    constructor(sql, args = []) {
      this.query = {sql, args};
    }
    bind(...args) { return new Statement(this.query.sql, args); }
    async all() { return {results:(await client.execute(this.query)).rows}; }
    async first() { return (await this.all()).results[0] ?? null; }
    async run() {
      const result = await client.execute(this.query);
      return {meta:{changes:result.rowsAffected, last_row_id:Number(result.lastInsertRowid ?? 0)}};
    }
  }
  return {
    DB: {
      prepare: sql => new Statement(sql),
      batch: statements => client.batch(statements.map(statement => statement.query), 'write'),
    },
    BUCKET: {
      async put(key, body, {httpMetadata} = {}) {
        await client.execute({
          sql: 'INSERT INTO image_objects VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET content_type=excluded.content_type, bytes=excluded.bytes',
          args: [key, httpMetadata.contentType, body],
        });
      },
      async get(key) {
        const {rows} = await client.execute({sql:'SELECT content_type,bytes FROM image_objects WHERE id=?',args:[key]});
        const row = rows[0];
        return row ? {body:row.bytes,httpMetadata:{contentType:row.content_type}} : null;
      },
      async delete(key) {
        await client.execute({sql:'DELETE FROM image_objects WHERE id=?',args:[key]});
      },
    },
  };
}
