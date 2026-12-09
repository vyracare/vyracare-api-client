const crypto = require('node:crypto');
const key = 'synthetic-client-pilot-key-never-use-for-real';
function token(tenant, complete = true) {
  const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
  const payload = { sub: 'synthetic-user', iss: 'synthetic', aud: 'synthetic', exp: Math.floor(Date.now() / 1000) + 600, tenant_id: tenant };
  if (complete) { payload.membership_id = 'synthetic-membership'; payload.tenant_role = 'admin'; }
  const input = `${encode({alg:'HS256',typ:'JWT'})}.${encode(payload)}`;
  return `${input}.${crypto.createHmac('sha256', key).update(input).digest('base64url')}`;
}
async function request(path, bearer, method = 'GET', body) {
  const headers = {};
  if (bearer) headers.authorization = `Bearer ${bearer}`;
  if (body) headers['content-type'] = 'application/json';
  const response = await fetch(`http://127.0.0.1:51901${path}`, {method, headers, body: body && JSON.stringify(body)});
  const text = await response.text();
  return {status: response.status, body: text ? JSON.parse(text) : null};
}
(async () => {
  let ready = false;
  for (let attempt = 0; attempt < 40; attempt++) {
    try { await request('/health'); ready = true; break; } catch { await new Promise(resolve => setTimeout(resolve, 500)); }
  }
  if (!ready) throw Error('API did not start');
  const assert = (condition, label) => { if (!condition) throw Error(label); };
  const path = '/api/client/patients';
  const a = token('synthetic-a'), b = token('synthetic-b');
  assert((await request(path)).status === 401, 'anonymous access');
  assert((await request(path, token('synthetic-a', false))).status === 403, 'incomplete tenant context');
  const patient = {
    fullName: 'Synthetic Patient', birthDate: '2000-01-01', gender: 'X', cpf: '00000000001',
    email: 'synthetic@example.invalid', phone: '00000000000', addressStreet: 'Synthetic', addressNumber: '1',
    addressNeighborhood: 'Synthetic', addressCity: 'Synthetic', addressState: 'SP', addressZip: '00000000',
    emergencyContactName: 'Synthetic', emergencyContactPhone: '00000000000', mainComplaint: 'Synthetic',
    objectives: 'Synthetic', smoking: false, alcohol: false, pregnantOrBreastfeeding: false, consent: true
  };
  const created = await request(path, a, 'POST', patient);
  assert(created.status === 201 && created.body?.id, `create patient: ${created.status}`);
  assert((await request(`${path}/${created.body.id}`, a)).status === 200, 'owner access');
  assert((await request(`${path}/${created.body.id}`, b)).status === 404, 'cross-tenant id access');
  const list = await request(path, b);
  assert(list.status === 200 && Array.isArray(list.body) && list.body.length === 0, 'cross-tenant listing');
  assert((await request(path, a, 'POST', patient)).status === 409, 'same tenant duplicate');
  assert((await request(path, b, 'POST', patient)).status === 201, 'separate tenant duplicate');
  console.log('Synthetic client tenant isolation smoke passed');
})().catch(error => { console.error(error.message); process.exitCode = 1; });
