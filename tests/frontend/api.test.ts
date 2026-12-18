import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';

import {
	fetchStrategies,
	listConfigs,
	readConfig,
	reloadSimulation,
	saveConfig,
	setSpeed,
	startSimulation,
	stopSimulation,
	subscribeToStream,
	type SimulationState
} from '../../src/lib/simulation/api.ts';

type FetchCall = { init: RequestInit | undefined; url: string };

const realFetch = globalThis.fetch;
let calls: FetchCall[] = [];

function mockFetch(handler: (url: string, init: RequestInit | undefined) => Promise<Response> | Response) {
	calls = [];
	globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
		const url =
			typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
		calls.push({ init, url });
		return handler(url, init);
	}) as typeof fetch;
}

afterEach(() => {
	globalThis.fetch = realFetch;
	delete (globalThis as { EventSource?: unknown }).EventSource;
});

test('fetchStrategies loads strategy schemas from the backend', async () => {
	const payload = {
		inputs: { GAUSSIAN_VISION: { name: 'Gaussian Vision', params: [] } },
		outputs: {},
		reactions: {}
	};
	mockFetch(() => Response.json(payload));

	assert.deepEqual(await fetchStrategies(), payload);
	assert.equal(calls[0].url, '/api/config/strategies');
});

test('fetchStrategies reports readable JSON error details', async () => {
	mockFetch(
		() =>
			new Response(
				JSON.stringify({
					errors: [
						{ column: 3, line: 2, message: 'bad weight' },
						{ column: null, line: null, message: 'bad rule' }
					]
				}),
				{ status: 400 }
			)
	);

	await assert.rejects(fetchStrategies(), {
		message: 'Line 2, column 3: bad weight\nbad rule'
	});
});

test('fetchStrategies falls back to stripped HTML error text', async () => {
	mockFetch(
		() =>
			new Response('<html><body>Server    unavailable</body></html>', { status: 500 })
	);

	await assert.rejects(fetchStrategies(), { message: 'Server unavailable' });
});

test('listConfigs returns the config names', async () => {
	mockFetch(() => Response.json(['Mouse', 'examples/Rat']));

	assert.deepEqual(await listConfigs(), ['Mouse', 'examples/Rat']);
	assert.equal(calls[0].url, '/api/config/brains');
});

test('listConfigs reports the HTTP status', async () => {
	mockFetch(() => new Response('', { status: 503 }));

	await assert.rejects(listConfigs(), { message: 'Could not list configs (HTTP 503).' });
});

test('readConfig encodes each path segment but keeps slashes', async () => {
	mockFetch(() => new Response('world: {}', { status: 200 }));

	assert.equal(await readConfig('examples/My Mouse'), 'world: {}');
	assert.equal(calls[0].url, '/api/config/brains/examples/My%20Mouse');
});

test('readConfig has a specific message for missing configs', async () => {
	mockFetch(() => new Response('', { status: 404 }));

	await assert.rejects(readConfig('Missing'), {
		message: 'No config named "Missing" was found.'
	});
});

test('saveConfig posts new configs and uses text/plain', async () => {
	mockFetch(() => new Response('', { status: 201 }));

	await saveConfig('examples/Mouse', 'world: {}', false);

	assert.equal(calls[0].url, '/api/config/brains/examples/Mouse');
	assert.equal(calls[0].init?.body, 'world: {}');
	assert.equal(calls[0].init?.method, 'POST');
	assert.deepEqual(calls[0].init?.headers, { 'Content-Type': 'text/plain' });
});

test('saveConfig uses PUT when overwriting', async () => {
	mockFetch(() => new Response('', { status: 200 }));

	await saveConfig('Mouse', 'world: {}', true);

	assert.equal(calls[0].init?.method, 'PUT');
});

test('saveConfig explains name conflicts', async () => {
	mockFetch(() => new Response('', { status: 409 }));

	await assert.rejects(saveConfig('Mouse', 'world: {}', false), {
		message:
			'A config named "Mouse" already exists. Open it instead of creating a new one.'
	});
});

test('saveConfig surfaces backend error details', async () => {
	mockFetch(
		() =>
			new Response(JSON.stringify({ detail: 'YAML root must be a mapping.' }), {
				status: 422
			})
	);

	await assert.rejects(saveConfig('Mouse', '[]', true), {
		message: 'YAML root must be a mapping.'
	});
});

test('simulation controls POST to their endpoints', async () => {
	mockFetch(() => new Response('', { status: 200 }));

	await reloadSimulation();
	await startSimulation();
	await stopSimulation();
	await setSpeed(0.5);

	assert.deepEqual(
		calls.map((call) => [call.url, call.init?.method]),
		[
			['/api/reload', 'POST'],
			['/api/start', 'POST'],
			['/api/stop', 'POST'],
			['/api/speed?multiplier=0.5', 'POST']
		]
	);
});

test('simulation control failures include backend messages', async () => {
	mockFetch(
		() =>
			new Response(JSON.stringify({ message: 'Simulation is already running.' }), {
				status: 409
			})
	);

	await assert.rejects(startSimulation(), {
		message: 'Simulation is already running.'
	});
});

test('subscribeToStream forwards states and cleans up on unsubscribe', () => {
	class FakeEventSource {
		static instance: FakeEventSource;
		closed = false;
		listeners = new Map<string, (event: MessageEvent) => void>();
		onerror: ((event: Event) => void) | null = null;
		url: string;

		constructor(url: string) {
			this.url = url;
			FakeEventSource.instance = this;
		}

		addEventListener(type: string, listener: (event: MessageEvent) => void) {
			this.listeners.set(type, listener);
		}

		close() {
			this.closed = true;
		}
	}
	(globalThis as { EventSource?: unknown }).EventSource = FakeEventSource;

	const received: SimulationState[] = [];
	const errors: Event[] = [];
	const unsubscribe = subscribeToStream(
		(state) => received.push(state),
		(error) => errors.push(error)
	);

	const source = FakeEventSource.instance;
	assert.equal(source.url, '/api/stream');

	const state = { simulationTimeMs: 12 } as SimulationState;
	source.listeners.get('state')?.({ data: JSON.stringify(state) } as MessageEvent);
	assert.deepEqual(received, [state]);

	const error = {} as Event;
	source.onerror?.(error);
	assert.deepEqual(errors, [error]);

	unsubscribe();
	assert.equal(source.closed, true);
});

test('subscribeToStream works without an error callback', () => {
	class FakeEventSource {
		static instance: FakeEventSource;
		closed = false;
		listeners = new Map<string, (event: MessageEvent) => void>();
		onerror: ((event: Event) => void) | null = null;

		url: string;

		constructor(url: string) {
			this.url = url;
			FakeEventSource.instance = this;
		}

		addEventListener(type: string, listener: (event: MessageEvent) => void) {
			this.listeners.set(type, listener);
		}

		close() {
			this.closed = true;
		}
	}
	(globalThis as { EventSource?: unknown }).EventSource = FakeEventSource;

	const received: SimulationState[] = [];
	const unsubscribe = subscribeToStream((state) => received.push(state));
	const source = FakeEventSource.instance;

	assert.equal(source.onerror, null);
	source.listeners.get('state')?.({ data: '{"simulationTimeMs":1}' } as MessageEvent);
	assert.deepEqual(received, [{ simulationTimeMs: 1 }]);
	unsubscribe();
	assert.equal(source.closed, true);
});
