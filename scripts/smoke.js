// Live smoke test: runs the compiled node's own execute() once per operation against the
// real Apify API, with a mock n8n context. The HTTP request is exactly what the node builds;
// the mock only applies the credential's Bearer header, as n8n does.
// Usage (after npm run build): node scripts/smoke.js [operation ...]
// Reads APIFY_TOKEN from the side-income repo's .env (or the environment); never prints it.
const fs = require('fs');
const path = require('path');
const { DataGleaner } = require('../dist/nodes/DataGleaner/DataGleaner.node.js');
const { DataGleanerApi } = require('../dist/credentials/DataGleanerApi.credentials.js');

function loadToken() {
	let dir = __dirname;
	for (let up = 0; up < 8; up++) {
		const env = path.join(dir, '.env');
		if (fs.existsSync(env)) {
			for (const line of fs.readFileSync(env, 'utf8').split(/\r?\n/)) {
				if (line.startsWith('APIFY_TOKEN=')) return line.slice(12).trim().replace(/^"|"$/g, '');
			}
		}
		dir = path.dirname(dir);
	}
	if (process.env.APIFY_TOKEN) return process.env.APIFY_TOKEN;
	throw new Error('APIFY_TOKEN not found');
}

// Parameters as n8n would hand them to execute(), one tiny input per operation.
const CASES = {
	getContactDetails: {
		websites: 'https://www.appier.com',
		contactOptions: { maxPagesPerSite: 2 },
	},
	searchHotels: {
		locations: 'Tokyo',
		hotelUrls: '',
		checkIn: '2026-11-10T00:00:00',
		checkOut: '2026-11-12T00:00:00',
		maxHotelsPerLocation: 3,
		hotelOptions: { includeDetails: false },
	},
	getWeiboPosts: {
		searchQueries: '咖啡',
		userIds: '',
		maxItemsPerQuery: 3,
		weiboOptions: {},
	},
	getBilibiliVideos: {
		searchKeywords: 'python 教程',
		videoUrls: '',
		trendingCategory: 'none',
		maxItems: 3,
		bilibiliOptions: {},
	},
	getSitemapUrls: {
		websites: 'https://aioseo.com',
		maxUrlsPerSite: 3,
		sitemapOptions: {},
	},
};

async function run(operation, token) {
	const params = { operation, runSettings: { timeout: 300 }, ...CASES[operation] };
	const cred = new DataGleanerApi();
	let sent;
	const ctx = {
		getInputData: () => [{ json: {} }],
		getNodeParameter: (name, _i, fallback) => (name in params ? params[name] : fallback),
		getNode: () => ({ name: 'Data Gleaner', type: 'dataGleaner', typeVersion: 1, parameters: params }),
		continueOnFail: () => false,
		helpers: {
			async httpRequestWithAuthentication(credType, req) {
				if (credType !== cred.name) throw new Error(`wrong credential ${credType}`);
				// Resolve the credential's own header expression, as n8n does.
				const auth = cred.authenticate.properties.headers.Authorization.replace(/^=/, '').replace(
					'{{$credentials.apiToken}}',
					token,
				);
				const url = new URL(req.url);
				for (const [k, v] of Object.entries(req.qs || {})) url.searchParams.set(k, String(v));
				sent = { method: req.method, url: url.toString(), body: req.body };
				const res = await fetch(url, {
					method: req.method,
					headers: { ...req.headers, Authorization: auth },
					body: JSON.stringify(req.body),
					signal: AbortSignal.timeout(req.timeout),
				});
				const text = await res.text();
				if (!res.ok) throw new Error(`HTTP ${res.status}: ${text.slice(0, 300)}`);
				return JSON.parse(text);
			},
		},
	};
	const t = Date.now();
	try {
		const [out] = await new DataGleaner().execute.call(ctx);
		const first = out[0] ? out[0].json : {};
		return {
			operation,
			request: sent,
			items: out.length,
			secs: Math.round((Date.now() - t) / 1000),
			firstItemKeys: Object.keys(first).slice(0, 12),
			sample: JSON.stringify(first).slice(0, 200),
		};
	} catch (e) {
		return { operation, request: sent, error: e.message };
	}
}

(async () => {
	const token = loadToken();
	const ops = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(CASES);
	const results = await Promise.all(ops.map((op) => run(op, token)));
	console.log(JSON.stringify(results, null, 2));
	process.exitCode = results.every((r) => r.items >= 1) ? 0 : 1;
})();
