import type { IDataObject, IHttpRequestOptions } from 'n8n-workflow';
import { ACTOR_OPERATIONS } from './operations';

export const API_BASE = 'https://api.apify.com/v2';
export const ACTOR_OWNER = 'datagleaner';

export function toList(value: unknown, linesOnly = false): string[] {
	const parts = Array.isArray(value)
		? value.map(String)
		: String(value ?? '').split(linesOnly ? /\r?\n/ : /[\n,]/);
	return parts.map((part) => part.trim()).filter((part) => part !== '');
}

const SOCIAL_HOSTS = [
	'facebook.com',
	'fb.com',
	'fb.me',
	'instagram.com',
	'linkedin.com',
	'x.com',
	'twitter.com',
	'tiktok.com',
	'youtube.com',
	'youtu.be',
	'linktr.ee',
];

export function isSocialUrl(url: string): boolean {
	const match = /^(?:[a-z][a-z0-9+.-]*:\/\/)?(?:[^/@?#]*@)?([^/:?#]+)/i.exec(url.trim());
	if (!match) return false;
	const host = match[1].toLowerCase();
	return SOCIAL_HOSTS.some((social) => host === social || host.endsWith(`.${social}`));
}

export function toDay(value: unknown): string {
	const text = String(value ?? '').trim();
	const match = /^(\d{4}-\d{2}-\d{2})/.exec(text);
	return match ? match[1] : text;
}

function isEmpty(value: unknown): boolean {
	return (
		value === undefined ||
		value === null ||
		value === '' ||
		value === 'none' ||
		(Array.isArray(value) && value.length === 0)
	);
}

export function buildInput(
	operation: string,
	getParam: (name: string) => unknown,
	extraInput: IDataObject = {},
): IDataObject {
	const spec = ACTOR_OPERATIONS[operation];
	if (!spec) throw new Error(`Unknown operation: ${operation}`);

	const raw: IDataObject = {};
	for (const field of spec.fields) raw[field] = getParam(field) as IDataObject[string];
	Object.assign(raw, (getParam(spec.optionsName) as IDataObject) ?? {});
	const skipSocial = raw.skipSocialUrls !== false;
	delete raw.skipSocialUrls;

	const input: IDataObject = {};
	for (const [key, value] of Object.entries(raw)) {
		let converted: unknown = value;
		if (spec.lists.includes(key)) converted = toList(value);
		else if (spec.lineLists?.includes(key)) converted = toList(value, true);
		else if (spec.dates.includes(key)) converted = toDay(value);
		if (operation === 'getContactDetails' && key === 'websites' && skipSocial) {
			converted = (converted as string[]).filter((url) => !isSocialUrl(url));
		}
		if (!isEmpty(converted) || key === 'trendingCategory') {
			input[key] = converted as IDataObject[string];
		}
	}
	Object.assign(input, extraInput);

	if (spec.requireOneOf.every((key) => isEmpty(input[key]))) {
		if (operation === 'getContactDetails' && skipSocial && toList(raw.websites).length > 0) {
			throw new Error(
				"The 'Websites' field holds only social-network URLs, which were skipped. Turn off 'Skip Social-Network URLs' under 'Options' to scan them.",
			);
		}
		throw new Error(spec.requireMessage);
	}
	return input;
}

export const PAGE_SIZE = 1000;
export const MAX_TIMEOUT_SECS = 21600;
export const RUNS_PAGE = 'https://console.apify.com/actors/runs';

const RETRY_DELAYS_MS = [2000, 4000, 8000, 16000, 30000];

const TERMINAL = ['SUCCEEDED', 'FAILED', 'ABORTED', 'TIMED-OUT'];
const STOPPED_EARLY =
	/[1-9][\d,]* not (processed|started)|not finished|not looked up|were not (crawled|used)|not pushed|stopped (before|\d+ s before)|raise the timeout/i;
const STOPPED_AT_CAP = /stopped at/i;
const CAP_HIT_ON_LAST_ITEM = /\b0 not (processed|started)|\b(\d+) of \2 names looked up/i;
const TEAM_ACTOR = 'team-page-contacts';
const DEFAULT_PEOPLE_PER_DOMAIN = 25;

export function endedEarly(statusMessage: string): boolean {
	return (
		STOPPED_EARLY.test(statusMessage) ||
		(STOPPED_AT_CAP.test(statusMessage) && !CAP_HIT_ON_LAST_ITEM.test(statusMessage))
	);
}

export function simplifyRow(operation: string, row: IDataObject): IDataObject {
	const simple: IDataObject = {};
	for (const field of ACTOR_OPERATIONS[operation].simpleFields) {
		if (field in row) simple[field] = row[field];
	}
	return simple;
}

export function errorTitle(error: unknown): string | undefined {
	const status = errorStatus(error);
	if (status === 401) return 'Apify did not accept the API token';
	if (status === 402 || status === 403) return 'Apify refused to start the run';
	return undefined;
}

function errorStatus(error: unknown): number {
	const e = error as { httpCode?: unknown; statusCode?: unknown; response?: { status?: unknown } };
	return Number(e?.httpCode ?? e?.statusCode ?? e?.response?.status);
}

export function buildStartRequest(
	operation: string,
	input: IDataObject,
	timeoutSecs = 3600,
	memoryMb = 1024,
	maxChargeUsd?: number,
): IHttpRequestOptions {
	const actor = ACTOR_OPERATIONS[operation].actor;
	return {
		method: 'POST',
		url: `${API_BASE}/acts/${ACTOR_OWNER}~${actor}/runs`,
		qs: {
			timeout: Math.min(timeoutSecs > 0 ? timeoutSecs : 3600, MAX_TIMEOUT_SECS),
			memory: memoryMb,
			waitForFinish: 60,
			...(maxChargeUsd !== undefined && maxChargeUsd > 0
				? { maxTotalChargeUsd: maxChargeUsd }
				: {}),
		},
		headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
		body: input,
		json: true,
		timeout: 90_000,
	};
}

export function buildPollRequest(runId: string): IHttpRequestOptions {
	return {
		method: 'GET',
		url: `${API_BASE}/actor-runs/${runId}`,
		qs: { waitForFinish: 60 },
		headers: { Accept: 'application/json' },
		json: true,
		timeout: 90_000,
	};
}

export function buildItemsRequest(datasetId: string, offset: number): IHttpRequestOptions {
	return {
		method: 'GET',
		url: `${API_BASE}/datasets/${datasetId}/items`,
		qs: { skipHidden: true, format: 'json', limit: PAGE_SIZE, offset },
		headers: { Accept: 'application/json' },
		json: true,
		timeout: 90_000,
	};
}

export function buildDomainSummaryRequest(keyValueStoreId: string): IHttpRequestOptions {
	return {
		method: 'GET',
		url: `${API_BASE}/key-value-stores/${keyValueStoreId}/records/DOMAIN_SUMMARY`,
		headers: { Accept: 'application/json' },
		json: true,
		timeout: 90_000,
	};
}

export interface ActorRun {
	id: string;
	status: string;
	statusMessage: string;
	datasetId: string;
	keyValueStoreId: string;
	url: string;
	peopleHeldBack?: boolean;
}

export function readRun(response: unknown): ActorRun {
	const data = ((response as IDataObject)?.data ?? {}) as IDataObject;
	if (!data.id)
		throw new Error(`Apify did not return a run. Look at ${RUNS_PAGE} before you try again.`);
	return {
		id: String(data.id),
		status: String(data.status),
		statusMessage: String(data.statusMessage ?? '')
			.split(' Next: ')[0]
			.trim(),
		datasetId: String(data.defaultDatasetId),
		keyValueStoreId: String(data.defaultKeyValueStoreId ?? ''),
		url: `https://console.apify.com/view/runs/${String(data.id)}`,
	};
}

export function isFinished(run: ActorRun): boolean {
	return TERMINAL.includes(run.status);
}

export function incompleteReason(run: ActorRun): string | undefined {
	if (run.status === 'SUCCEEDED' && !endedEarly(run.statusMessage) && !run.peopleHeldBack)
		return undefined;
	const ended =
		run.status === 'SUCCEEDED'
			? 'stopped before the whole list was done'
			: `ended as ${run.status}`;
	return `The Apify run ${ended}. ${run.statusMessage} See ${run.url}`;
}

export interface Connection {
	send: (request: IHttpRequestOptions) => Promise<unknown>;
	pause: (ms: number) => Promise<void>;
	fail: (error: unknown, advice?: string) => Error;
}

interface Answer {
	body?: unknown;
	error?: unknown;
}

function noAnswer(error: unknown): boolean {
	const status = errorStatus(error) || 0;
	return status === 0 || status >= 500;
}

async function ask(
	{ send, pause }: Connection,
	request: IHttpRequestOptions,
	mayRetry: (error: unknown) => boolean,
	usable: (body: unknown) => boolean = () => true,
): Promise<Answer> {
	for (let i = 0; ; i++) {
		try {
			const body = await send(request);
			if (!usable(body)) throw new Error('Apify sent an unreadable answer');
			return { body };
		} catch (error) {
			if (i >= RETRY_DELAYS_MS.length || !mayRetry(error)) return { error };
		}
		await pause(RETRY_DELAYS_MS[i]);
	}
}

const mayReadAgain = (error: unknown) => noAnswer(error) || [408, 429].includes(errorStatus(error));

const isRun = (body: unknown) => Boolean(((body as IDataObject)?.data as IDataObject)?.id);

async function peopleHeldBack(
	connection: Connection,
	run: ActorRun,
	input: IDataObject,
): Promise<boolean> {
	const perDomain = Number(input.maxPeoplePerDomain ?? DEFAULT_PEOPLE_PER_DOMAIN) || Infinity;
	try {
		const { body } = await ask(
			connection,
			buildDomainSummaryRequest(run.keyValueStoreId),
			mayReadAgain,
		);
		const domains = body as IDataObject[];
		return domains.some(
			(d) => Number(d.peoplePushed ?? 0) < Math.min(Number(d.peopleFound ?? 0), perDomain),
		);
	} catch {
		return true;
	}
}

export async function runOperation(
	connection: Connection,
	start: IHttpRequestOptions,
): Promise<{ rows: IDataObject[]; run: ActorRun }> {
	const started = await ask(connection, start, (e) => errorStatus(e) === 429);
	if (started.error) {
		throw connection.fail(
			started.error,
			noAnswer(started.error)
				? `The run may have started all the same: look at ${RUNS_PAGE} before you try again, so you do not pay twice.`
				: undefined,
		);
	}
	let run = readRun(started.body);
	const runUrl = run.url;
	const read = async (
		request: IHttpRequestOptions,
		usable: (body: unknown) => boolean,
	): Promise<unknown> => {
		const { body, error } = await ask(connection, request, mayReadAgain, usable);
		if (!error) return body;
		throw connection.fail(
			error,
			`The run was started and may still be working and billing. Do not start it again: its results are at ${runUrl}`,
		);
	};
	while (!isFinished(run)) run = readRun(await read(buildPollRequest(run.id), isRun));
	const rows: IDataObject[] = [];
	for (let offset = 0; ; offset += PAGE_SIZE) {
		const page = (await read(
			buildItemsRequest(run.datasetId, offset),
			Array.isArray,
		)) as IDataObject[];
		rows.push(...page);
		if (page.length < PAGE_SIZE) break;
	}
	if (start.url.includes(`~${TEAM_ACTOR}/`) && STOPPED_AT_CAP.test(run.statusMessage)) {
		run.peopleHeldBack = await peopleHeldBack(connection, run, (start.body ?? {}) as IDataObject);
	}
	return { rows, run };
}

export function errorHint(error: unknown): string | undefined {
	const status = errorStatus(error);
	if (status === 401) {
		return 'Copy your API token from https://console.apify.com/settings/integrations into the Data Gleaner credential.';
	}
	if (status === 402 || status === 403) {
		return 'Check your plan and usage limit at https://console.apify.com/billing.';
	}
	return undefined;
}
