// Small helpers over the D1 binding (env.DB). D1 has no long transactions: use db.batch([...]) for
// several writes that must succeed or fail together.
export const first = (db, sql, ...args) => db.prepare(sql).bind(...args).first();
export const all = async (db, sql, ...args) => (await db.prepare(sql).bind(...args).all()).results;
export const run = async (db, sql, ...args) => (await db.prepare(sql).bind(...args).run()).meta;
export const stmt = (db, sql, ...args) => db.prepare(sql).bind(...args);
