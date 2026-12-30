import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { vault } from '../src/lib/vault.ts';

test('records, quotas and spend are isolated', () => {
  const store = vault();
  const a = store.open(), b = store.open();
  const row = {profile: {email:'demo@example.invalid'}, search:'sample', result:1, payload:'fixture'};
  const id = store.insert(a, row);
  for (const key of [null, {}, undefined] as unknown as object[]) {
    assert.throws(() => store.read(key,id));
    assert.throws(() => store.insert(key,row));
    assert.throws(() => store.list(key));
  }
  assert.throws(() => store.read(b,id));
  assert.deepEqual(store.list(b), []);
  for (let i=1;i<20;i++) store.insert(a,row);
  assert.throws(() => store.insert(a,row));
  store.insert(b,{...row, result:2});
  assert.deepEqual(store.read(a,id),row);
  for (const key of [a,b]) assert.throws(() => store.spend(key));
  store.close(a);
  assert.throws(() => store.read(a,id));
});
test('legacy routes register only denial handlers', () => {
  for (const route of ['search','explain','jev-rerank','parse-query','embed-candidates']) {
    const code = readFileSync('supabase/functions/'+route+'/index.ts','utf8');
    assert.deepEqual(code.match(/Deno\.serve.*$/gm), ['Deno.serve(() => new Response("Offline only", { status: 403 }));']);
  }
});
