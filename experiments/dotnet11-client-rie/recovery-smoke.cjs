const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');

// Synthetic records and a custom .NET 10 bootstrap only. This is not an AWS runtime rollback test.
const phase = process.argv[2];
const secret = 'synthetic-client-rie-never-use-for-real';
const evidencePath = '/evidence/client-recovery.json';

function createToken(tenantId) {
  const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
  const input = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({
    sub: 'synthetic-user',
    iss: 'synthetic',
    aud: 'synthetic',
    exp: Math.floor(Date.now() / 1000) + 600,
    tenant_id: tenantId,
    membership_id: `membership-${tenantId}`,
    tenant_role: 'admin'
  })}`;

  return `${input}.${crypto.createHmac('sha256', secret).update(input).digest('base64url')}`;
}

async function invoke(host, method, path, tenantId, body) {
  if (!['rie-old', 'rie-candidate'].includes(host)) throw new Error('Unexpected emulator host');
  if (path !== '/health' && !path.startsWith('/api/client/patients')) throw new Error('Unexpected API path');

  const headers = { host: 'localhost', 'content-type': 'application/json' };
  if (tenantId) headers.authorization = `Bearer ${createToken(tenantId)}`;
  const event = {
    version: '2.0',
    routeKey: `${method} ${path}`,
    rawPath: path,
    rawQueryString: '',
    headers,
    requestContext: { http: { method, path, protocol: 'HTTP/1.1', sourceIp: '127.0.0.1' } },
    isBase64Encoded: false
  };
  if (body) event.body = JSON.stringify(body);

  const response = await fetch(`http://${host}:8080/2015-03-31/functions/function/invocations`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(event),
    signal: AbortSignal.timeout(30000)
  });
  assert.equal(response.status, 200);
  const result = await response.json();
  return { status: result.statusCode, body: result.body ? JSON.parse(result.body) : null };
}

async function waitForHealth(host) {
  for (let attempt = 0; attempt < 30; attempt++) {
    try {
      if ((await invoke(host, 'GET', '/health')).status === 200) return;
    } catch {
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
  }
  throw new Error(`${host} did not become ready`);
}

function createPatient(runId) {
  return {
    fullName: `Synthetic Patient ${runId}`,
    birthDate: '2000-01-01',
    gender: 'X',
    cpf: `synthetic-${runId}`,
    email: 'synthetic@example.invalid',
    phone: '00000000000',
    addressStreet: 'Synthetic',
    addressNumber: '1',
    addressComplement: null,
    addressNeighborhood: 'Synthetic',
    addressCity: 'Synthetic',
    addressState: 'SP',
    addressZip: '00000000',
    emergencyContactName: 'Synthetic',
    emergencyContactPhone: '00000000000',
    mainComplaint: 'Synthetic compatibility test',
    objectives: 'Synthetic compatibility test',
    medicalConditions: null,
    allergies: null,
    medications: null,
    previousSurgeries: null,
    aestheticProcedures: null,
    skinType: null,
    sunExposure: null,
    smoking: false,
    alcohol: false,
    pregnantOrBreastfeeding: false,
    consent: true,
    notes: 'Synthetic compatibility test'
  };
}

async function main() {
  if (phase === 'prepare') {
    await Promise.all([waitForHealth('rie-old'), waitForHealth('rie-candidate')]);
    const runId = crypto.randomBytes(12).toString('hex');
    const tenantId = `client-a-${runId}`;
    const otherTenantId = `client-b-${runId}`;

    const oldCreated = await invoke('rie-old', 'POST', '/api/client/patients', tenantId, createPatient(`old-${runId}`));
    assert.equal(oldCreated.status, 201);
    assert.ok(oldCreated.body.id);

    const candidateRead = await invoke('rie-candidate', 'GET', `/api/client/patients/${oldCreated.body.id}`, tenantId);
    assert.equal(candidateRead.status, 200);
    assert.equal(candidateRead.body.id, oldCreated.body.id);
    assert.equal(candidateRead.body.fullName, `Synthetic Patient old-${runId}`);

    const candidateCreated = await invoke('rie-candidate', 'POST', '/api/client/patients', tenantId, createPatient(`new-${runId}`));
    assert.equal(candidateCreated.status, 201);
    assert.ok(candidateCreated.body.id);

    fs.writeFileSync(evidencePath, JSON.stringify({
      tenantId,
      otherTenantId,
      oldId: oldCreated.body.id,
      candidateId: candidateCreated.body.id
    }));
    console.log('Both emulators wrote synthetic patients and the candidate read the baseline record.');
    return;
  }

  if (phase === 'verify') {
    const { tenantId, otherTenantId, oldId, candidateId } = JSON.parse(fs.readFileSync(evidencePath, 'utf8'));
    for (const id of [oldId, candidateId]) {
      const own = await invoke('rie-old', 'GET', `/api/client/patients/${id}`, tenantId);
      assert.equal(own.status, 200);
      assert.equal(own.body.id, id);

      const isolated = await invoke('rie-old', 'GET', `/api/client/patients/${id}`, otherTenantId);
      assert.equal(isolated.status, 404);
    }
    console.log('Baseline emulator read both synthetic records after the candidate stopped; tenant isolation passed.');
    return;
  }

  throw new Error('Expected phase prepare or verify');
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
