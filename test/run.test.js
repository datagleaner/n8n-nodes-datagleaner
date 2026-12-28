'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const out = fs.mkdtempSync(path.join(root, '.test-build-'));
process.on('exit', () => fs.rmSync(out, { recursive: true, force: true }));
execFileSync(
	process.execPath,
	[require.resolve('typescript/bin/tsc'), '-p', root, '--outDir', out, '--incremental', 'false'],
	{ stdio: 'inherit' },
);
const { DataGleaner } = require(path.join(out, 'nodes/DataGleaner/DataGleaner.node.js'));
const { ACTOR_OPERATIONS } = require(path.join(out, 'nodes/DataGleaner/operations.js'));
const ACTOR_FIELDS = Object.values(ACTOR_OPERATIONS).map((o) => o.simpleFields);

function context(rows, run, settings = {}, options = {}) {
	const sent = [];
	const warnings = [];
	let polls = options.polls ?? 1;
	const params = { operation: 'getContactDetails', websites: 'a.com\nb.com', contactOptions: {}, runSettings: settings, ...options.params };
	return {
		sent,
		warnings,
		getInputData: () => [{ json: {} }],
		getNodeParameter: (name, _i, fallback) => (name in params ? params[name] : fallback),
		getNode: () => ({ name: 'Data Gleaner', type: 'dataGleaner', typeVersion: 1, parameters: params }),
		continueOnFail: () => false,
		logger: { warn: (m) => warnings.push(m) },
		helpers: {
			async httpRequestWithAuthentication(_cred, request) {
				sent.push(request);
				if (options.http) throw Object.assign(new Error('refused'), { httpCode: String(options.http) });
				if (request.url.includes('/datasets/')) return rows.slice(request.qs.offset, request.qs.offset + request.qs.limit);
				if (request.url.includes('/key-value-stores/')) {
					if (!options.summary) throw new Error('not found');
					return options.summary;
				}
				const status = polls-- > 0 ? 'RUNNING' : (run.status ?? 'SUCCEEDED');
				return { data: { id: 'r1', defaultDatasetId: 'd1', defaultKeyValueStoreId: 'k1', status, statusMessage: run.message ?? 'Done.' } };
			},
		},
	};
}

const execute = (ctx) => new DataGleaner().execute.call(ctx);

test('waits for a long run and returns every page', async () => {
	const rows = Array.from({ length: 2100 }, (_, i) => ({ i }));
	const ctx = context(rows, {}, { maxChargeUsd: 2 }, { polls: 3 });
	const [out] = await execute(ctx);
	assert.deepEqual(out.map((o) => o.json), rows);
	assert.match(ctx.sent[0].url, /datagleaner~website-contact-details-scraper\/runs$/);
	assert.equal(ctx.sent[0].qs.maxTotalChargeUsd, 2);
	assert.equal(ctx.sent[0].qs.timeout, 3600);
	assert.equal(ctx.sent.filter((r) => r.url.endsWith('/actor-runs/r1')).length, 3);
	assert.equal(ctx.warnings.length, 0);
});

test('a run stopped early returns its rows with a warning, or fails when asked to', async () => {
	const run = { message: '125 of 250 sites processed, 47 with an email (billed), 125 not processed (free). Next: rate us' };
	const ctx = context([{ a: 1 }], run);
	const [out] = await execute(ctx);
	assert.equal(out.length, 1);
	assert.match(ctx.warnings[0], /stopped before the whole list was done.*view\/runs\/r1/);
	assert.ok(!ctx.warnings[0].includes('rate us'));
	await assert.rejects(execute(context([{ a: 1 }], run, { failOnIncomplete: true })), /whole list/);
});

test('a charge cap reached exactly on the last item is a finished list', async () => {
	const warnings = async (message) => {
		const ctx = context([{ a: 1 }], { message });
		await execute(ctx);
		return ctx.warnings.length;
	};
	const sites = (n) => `Done: 2 sites with an email (billed). Stopped at your max charge: 2 sites with an email billed, ${n} not started.`;
	assert.equal(await warnings(sites(0)), 0);
	assert.equal(await warnings(sites(1)), 1);
	assert.equal(await warnings(sites(10)), 1);
	const names = (n) => `${n} of 12 names looked up. Done: 2 of 12 companies matched; stopped at your max total charge.`;
	assert.equal(await warnings(names(12)), 0);
	assert.equal(await warnings(names(2)), 1);
	assert.equal(await warnings('Stopped at the max charge limit.'), 1);
});

test('a charge cap that held people back on the last domain is reported', async () => {
	const message = 'Done: 1 person found (billed) on 1 domain. Stopped at your max charge: 1 companies done, 0 not started.';
	const warnings = async (summary, maxPeoplePerDomain = 3) => {
		const params = { operation: 'findTeamMembers', domains: 'a.com', maxPeoplePerDomain, teamOptions: {} };
		const ctx = context([{ personName: 'A' }], { message }, {}, { params, summary });
		await execute(ctx);
		return ctx.warnings.length;
	};
	assert.equal(await warnings([{ peopleFound: 1, peoplePushed: 1 }]), 0);
	assert.equal(await warnings([{ peopleFound: 4, peoplePushed: 1 }]), 1);
	assert.equal(await warnings([{ peopleFound: 4, peoplePushed: 1 }], 1), 0);
	assert.equal(await warnings([{ peopleFound: 4, peoplePushed: 1 }], 0), 1);
	assert.equal(await warnings(undefined), 1);
});

test('a run that failed without rows is an error', async () => {
	await assert.rejects(execute(context([], { status: 'FAILED', message: 'Bad input' })), /FAILED.*Bad input/);
});

test('an account without credit is sent to the Apify billing page', async () => {
	await assert.rejects(execute(context([], {}, {}, { http: 402 })), (e) => /console\.apify\.com\/billing/.test(e.description));
});

test('a new node returns at most 10 fields, a node saved on version 1 returns every field', async () => {
	const row = Object.fromEntries(
		['website', 'companyName', 'bestEmail', 'emailList', 'phoneList', 'linkedin', 'facebook', 'instagram', 'status', 'failureReason', 'pageUrls', 'emails'].map((k) => [k, k]),
	);
	const output = async (typeVersion, params = {}) => {
		const ctx = context([row], {}, {}, { params });
		ctx.getNode = () => ({ name: 'Data Gleaner', type: 'dataGleaner', typeVersion, parameters: {} });
		const [out] = await execute(ctx);
		return Object.keys(out[0].json);
	};
	assert.equal((await output(1.1)).length, 10);
	assert.ok(!(await output(1.1)).includes('pageUrls'));
	assert.equal((await output(1.1, { simplify: false })).length, 12);
	assert.equal((await output(1)).length, 12);
});

test('the Simplify field is shown on version 1.1 only', () => {
	const { NodeHelpers } = require('n8n-workflow');
	const { description } = new DataGleaner();
	const shown = (typeVersion) =>
		'simplify' in
		NodeHelpers.getNodeParameters(description.properties, {}, true, false, { typeVersion }, description);
	assert.equal(shown(1.1), true);
	assert.equal(shown(1), false);
	assert.ok(ACTOR_FIELDS.every((fields) => fields.length <= 10));
});

test('a refused token names what happened and where to fix it', async () => {
	await assert.rejects(execute(context([], {}, {}, { http: 401 })), (e) => {
		assert.equal(e.message, 'Apify did not accept the API token');
		assert.match(e.description, /settings\/integrations/);
		return true;
	});
});

test('continue on fail returns one linked error item per failed input item', async () => {
	const ctx = context([], {}, {}, { http: 402 });
	ctx.getInputData = () => [{ json: {} }, { json: {} }];
	ctx.continueOnFail = () => true;
	const [out] = await execute(ctx);
	assert.deepEqual(out.map((o) => o.pairedItem.item), [0, 1]);
	assert.ok(out.every((o) => typeof o.json.error === 'string'));
});
