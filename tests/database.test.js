// Runs supabase/schema.sql in a real Postgres (in memory) as two students and a guest.
// Only the parts Supabase itself provides (auth.users, auth.uid, roles) are stood in.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { PGlite } from '@electric-sql/pglite'

const A = '00000000-0000-4000-8000-00000000000a'
const B = '00000000-0000-4000-8000-00000000000b'
const COURSE = '00000000-0000-4000-8000-0000000000c1'
const SESSION = '00000000-0000-4000-8000-0000000000d1'
const id = (n) => `00000000-0000-4000-8000-0000000000${n}`
const TABLES = ['profiles', 'courses', 'materials', 'topics', 'past_questions', 'style_profiles', 'sessions', 'attempts', 'adaptations']

test('students can reach only their own rows', async (t) => {
  const db = new PGlite()
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth; grant usage on schema auth to anon, authenticated;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.uid', true), '')::uuid $$;
    insert into auth.users values ('${A}'), ('${B}');`)
  await db.exec(readFileSync(new URL('../supabase/schema.sql', import.meta.url), 'utf8'))
  const as = async (role, uid, sql) => {
    await db.exec(`reset role; select set_config('app.uid', '${uid ?? ''}', false); set role ${role};`)
    try { return await db.query(sql) } finally { await db.exec('reset role') }
  }
  const inserts = {
    profiles: `insert into profiles (struggles) values ('{forget}')`,
    courses: `insert into courses (id, name) values ('${COURSE}', 'Econ')`,
    materials: `insert into materials (id, course_id, title, text) values ('${id('e1')}', '${COURSE}', 'n', 'text')`,
    topics: `insert into topics (id, course_id, title, source_text, position) values ('${id('e2')}', '${COURSE}', 't', 's', 0)`,
    past_questions: `insert into past_questions (course_id, text) values ('${COURSE}', 'q')`,
    style_profiles: `insert into style_profiles (course_id, style) values ('${COURSE}', '{}')`,
    sessions: `insert into sessions (id, course_id, started_at, ended_at) values ('${SESSION}', '${COURSE}', now(), now())`,
    attempts: `insert into attempts (session_id, question, answer) values ('${SESSION}', 'q', 'a')`,
    adaptations: `insert into adaptations (session_id, signal, reason) values ('${SESSION}', 'lost', 'r')`,
  }
  for (const table of TABLES) await as('authenticated', A, inserts[table])

  for (const table of TABLES) {
    await t.test(table, async () => {
      assert.equal((await as('authenticated', A, `select * from ${table}`)).rows.length, 1)
      assert.equal((await as('authenticated', B, `select * from ${table}`)).rows.length, 0)
      assert.equal((await as('authenticated', B, `update ${table} set user_id = user_id`)).affectedRows, 0)
      assert.equal((await as('authenticated', B, `delete from ${table}`)).affectedRows, 0)
      await assert.rejects(as('anon', null, `select * from ${table}`), /permission denied/)
      await assert.rejects(as('authenticated', A, `update ${table} set user_id = '${B}'`))
    })
  }
  await t.test('B cannot add rows to A’s course or in A’s name', async () => {
    await assert.rejects(as('authenticated', B, `insert into topics (id, course_id, title, source_text, position) values ('${id('f1')}', '${COURSE}', 't', 's', 0)`), /foreign key/)
    await assert.rejects(as('authenticated', B, `insert into attempts (session_id, question, answer) values ('${SESSION}', 'q', 'a')`), /foreign key/)
    await assert.rejects(as('authenticated', B, `insert into courses (id, name, user_id) values ('${id('f2')}', 'x', '${A}')`), /row-level security/)
  })
  await t.test('Delete my data removes everything of mine and nothing else', async () => {
    await as('authenticated', B, `insert into courses (id, name) values ('${id('f3')}', 'B course')`)
    await assert.rejects(as('anon', null, 'select public.delete_my_account()'), /permission denied/)
    await as('authenticated', A, 'select public.delete_my_account()')
    for (const table of TABLES) assert.equal((await db.query(`select * from ${table} where user_id = '${A}'`)).rows.length, 0)
    assert.equal((await db.query('select * from courses')).rows.length, 1)
    assert.equal((await db.query('select * from auth.users')).rows.length, 1)
  })
  await db.close()
})
