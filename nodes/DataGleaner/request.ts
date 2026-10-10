import type { IDataObject, IHttpRequestOptions } from 'n8n-workflow';
import { ACTOR_OPERATIONS } from './operations';

export const API_BASE = 'https://api.apify.com/v2';
export const ACTOR_OWNER = 'datagleaner';

/** Splits "a, b\nc" into ["a", "b", "c"] (new lines only when `linesOnly`). Arrays pass through, trimmed. */
export function toList(value: unknown, linesOnly = false): string[] {
	const parts = Array.isArray(value)
		? value.map(String)
		: String(value ?? '').split(linesOnly ? /\r?\n/ : /[\n,]/);
	return parts.map((part) => part.trim()).filter((part) => part !== '');
}

/** n8n date or ISO string to YYYY-MM-DD; empty stays empty. */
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

/**
 * Builds the Actor input from the node's parameters. Empty values are left out, so the
 * Actor's own defaults apply. Throws when none of the operation's required inputs is set.
 */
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

	const input: IDataObject = {};
	for (const [key, value] of Object.entries(raw)) {
		let converted: unknown = value;
		if (spec.lists.includes(key)) converted = toList(value);
		else if (spec.lineLists?.includes(key)) converted = toList(value, true);
		else if (spec.dates.includes(key)) converted = toDay(value);
		if (!isEmpty(converted) || key === 'trendingCategory') {
			input[key] = converted as IDataObject[string];
		}
	}
	Object.assign(input, extraInput);

	if (spec.requireOneOf.every((key) => isEmpty(input[key]))) {
		throw new Error(spec.requireMessage);
	}
	return input;
}

/** The HTTP request the node sends: run the Actor and return its dataset items. */
export function buildRequest(
	operation: string,
	input: IDataObject,
	timeoutSecs = 300,
	memoryMb = 1024,
): IHttpRequestOptions {
	const actor = ACTOR_OPERATIONS[operation].actor;
	return {
		method: 'POST',
		url: `${API_BASE}/acts/${ACTOR_OWNER}~${actor}/run-sync-get-dataset-items`,
		qs: { timeout: timeoutSecs, memory: memoryMb, clean: true, format: 'json' },
		headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
		body: input,
		json: true,
		// Leave room past the Actor timeout for Apify to return the items.
		timeout: (timeoutSecs + 60) * 1000,
	};
}
