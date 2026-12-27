import assert from 'node:assert/strict';
import { test } from 'node:test';
import toolkit from '../api/plus-toolkit.js';
import adminUsers from '../api/admin-users.js';

const admin = '00000000-0000-4000-8000-000000000001';
const member = '00000000-0000-4000-8000-000000000002';
function response() {
  return {
    headers: {},
    setHeader(key, value) { this.headers[key] = value; },
    status(code) { this.code = code; return this; },
    json(value) { this.body = value; return this; }
  };
}

test('only active Plus members can read templates', async (t) => {
  const oldUrl = process.env.SUPABASE_URL;
  const oldAnon = process.env.SUPABASE_ANON_KEY;
  process.env.SUPABASE_URL = 'https://supabase.invalid';
  process.env.SUPABASE_ANON_KEY = 'test-anon';
  t.after(() => {
    if (oldUrl === undefined) delete process.env.SUPABASE_URL; else process.env.SUPABASE_URL = oldUrl;
    if (oldAnon === undefined) delete process.env.SUPABASE_ANON_KEY; else process.env.SUPABASE_ANON_KEY = oldAnon;
  });
  let profile = [];
  let authStatus = 200;
  let dependencyStatus = 200;
  const fetch = t.mock.method(globalThis, 'fetch', async (url, { headers }) => {
    assert.equal(headers.apikey, 'test-anon');
    assert.equal(headers.Authorization, 'Bearer valid');
    if (url.pathname === '/auth/v1/user') return Response.json({ id: member }, { status: authStatus });
    assert.equal(url.pathname, '/rest/v1/profiles');
    assert.equal(url.searchParams.get('id'), `eq.${member}`);
    return Response.json(profile, { status: dependencyStatus });
  });
  async function check(code, authorization = 'Bearer valid', method = 'GET') {
    const res = response();
    await toolkit({ method, headers: { authorization } }, res);
    assert.equal(res.code, code);
    assert.match(res.headers['Cache-Control'], /no-store/);
    if (code === 200) {
      assert.equal(res.body.packs.length, 3);
      assert.ok(res.body.packs.every((pack) => pack.items.length === 3));
    } else assert.equal(res.body.packs, undefined);
    return res;
  }
  assert.equal((await check(405, '', 'POST')).headers.Allow, 'GET');
  await check(401, '');
  assert.equal(fetch.mock.calls.length, 0);
  authStatus = 401;
  await check(401);
  assert.equal(fetch.mock.calls.length, 1);
  authStatus = 200;
  await check(403);
  profile = [{ is_premium: false, premium_until: null }];
  await check(403);
  profile = [{ is_premium: true, premium_until: '2000-01-01T00:00:00Z' }];
  await check(403);
  profile = [{ is_premium: true, premium_until: 'invalid' }];
  await check(403);
  profile = [{ is_premium: true, premium_until: new Date(Date.now() + 86_400_000).toISOString() }];
  await check(200);
  profile = [{ is_premium: true, premium_until: null }];
  await check(200);
  dependencyStatus = 500;
  await check(503);
});

test('admin membership updates honor authorization, expiry, and missing profiles', async (t) => {
  const env = { SUPABASE_URL: 'https://supabase.invalid', SUPABASE_ANON_KEY: 'test-anon', SUPABASE_SERVICE_ROLE_KEY: 'test-server' };
  const old = Object.fromEntries(Object.keys(env).map((key) => [key, process.env[key]]));
  Object.assign(process.env, env);
  t.after(() => {
    for (const [key, value] of Object.entries(old)) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  });
  let isAdmin = false;
  let exists = false;
  let written;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (url.pathname === '/auth/v1/user') {
      assert.equal(options.headers.Authorization, 'Bearer valid');
      return Response.json({ id: admin });
    }
    assert.equal(options.headers.apikey, 'test-server');
    if (url.pathname === '/auth/v1/admin/users') {
      assert.equal(url.searchParams.get('page'), '2');
      return Response.json({ users: [{ id: member, email: 'member@example.invalid' }] });
    }
    assert.equal(url.pathname, '/rest/v1/profiles');
    const filter = url.searchParams.get('id');
    if (filter === `eq.${admin}`) return Response.json([{ is_admin: isAdmin }]);
    if (filter === `in.(${member})`) return Response.json([{ id: member, ...written }]);
    assert.equal(filter, `eq.${member}`);
    assert.equal(options.method, 'PATCH');
    written = JSON.parse(options.body);
    return Response.json(exists ? [{ id: member, ...written }] : []);
  });
  async function run(body, method='PATCH', query) {
    const res = response();
    await adminUsers({ method, headers: { authorization: 'Bearer valid' }, body: { userId: member, ...body }, query }, res);
    return res;
  }

  assert.equal((await run({isPremium:true})).code, 403);
  assert.equal(written, undefined);
  isAdmin = true;
  assert.equal((await run({userId:'invalid',isPremium:true})).code, 400);
  assert.equal((await run({isPremium:true,premiumUntil:'1999-01-01'})).code, 400);
  assert.equal(written, undefined);
  assert.equal((await run({isPremium:true})).code, 404);
  exists = true;
  const expiry = new Date(Date.now() + 86_400_000).toISOString();
  assert.equal((await run({isPremium:true,premiumUntil:expiry})).body.profile.premium_until, expiry);
  assert.equal((await run({isPremium:true,premiumUntil:null})).body.profile.premium_until, null);
  assert.equal((await run({isPremium:false})).code, 200);
  assert.deepEqual(written, {is_premium:false,premium_until:null});
  assert.equal((await run({}, 'GET', {page:'2'})).body.users[0].profile.is_premium, false);
});
