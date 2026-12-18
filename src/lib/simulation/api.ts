const BASE_URL = '/api';

export interface AgentState {
	angle: number;
	x: number;
	y: number;
}

export interface EatenStats {
	byKind: Partial<Record<SimulationObjectKind, number>>;
	total: number;
}

export type SimulationObjectKind = 'CONTAINER' | 'FOOD' | 'POISON' | (string & {});

export interface SimulationObjectState {
	kind: SimulationObjectKind;
	radius: number;
	visible: boolean;
	x: number;
	y: number;
}

export interface SimulationState {
	agent: AgentState;
	eatenStats?: EatenStats;
	objects?: SimulationObjectState[];
	simulationTimeMs: number;
	snnDiagnostics: SnnDiagnosticState;
	worldHeight?: number;
	worldWidth?: number;
}

export interface SnnDiagnosticState {
	averageWeight: number;
	dopamineBaseline: number;
	dopamineLevel: number;
	maxWeight: number;
	meanFiringRateHz: number;
	minWeight: number;
	neuronPotentials: null | number[];
	spikeSamples: SpikeSample[];
	totalSpikesSinceLastSnapshot: number;
}

export interface SpikeSample {
	neuronIndices: number[];
	simulationTimeMs: number;
}

export interface StrategiesResponse {
	inputs: Record<string, StrategySchema>;
	outputs: Record<string, StrategySchema>;
	plasticityRules: Record<string, StrategySchema>;
	reactions: Record<string, StrategySchema>;
}

export interface StrategyParamSchema {
	defaultValue?: boolean | null | number | string;
	description?: string;
	enumValues?: null | string[];
	key: string;
	name: string;
	range?: {
		max?: number;
		maxInclusive?: boolean;
		min?: number;
		minInclusive?: boolean;
	};
	required: boolean;
	type: 'BOOLEAN' | 'ENUM' | 'INTEGER' | 'NUMBER';
}

export interface StrategySchema {
	name: string;
	params: StrategyParamSchema[];
}

interface ConfigError {
	column: null | number;
	line: null | number;
	message: string;
}

export class ApiError extends Error {
	readonly status: number;

	constructor(message: string, status: number) {
		super(message);
		this.name = 'ApiError';
		this.status = status;
	}
}

export async function fetchStrategies(): Promise<StrategiesResponse> {
	const response = await fetch(`${BASE_URL}/config/strategies`);
	if (!response.ok) {
		const message = errorDetail(await response.text().catch(() => ''));
		throw new Error(message || `Could not load strategies (HTTP ${response.status}).`);
	}
	return (await response.json()) as StrategiesResponse;
}

export async function listConfigs(): Promise<string[]> {
	const response = await fetch(`${BASE_URL}/config/brains`);
	if (!response.ok) {
		throw new Error(`Could not list configs (HTTP ${response.status}).`);
	}
	return (await response.json()) as string[];
}

export async function readConfig(name: string): Promise<string> {
	const response = await fetch(`${BASE_URL}/config/brains/${configPath(name)}`);
	if (!response.ok) {
		const message =
			response.status === 404
				? `No config named "${name}" was found.`
				: errorDetail(await response.text().catch(() => ''));
		throw new Error(message || `Could not read config (HTTP ${response.status}).`);
	}
	return await response.text();
}

export async function reloadSimulation(): Promise<void> {
	await request(`${BASE_URL}/reload`, { method: 'POST' });
}

export async function saveConfig(name: string, yaml: string, overwrite: boolean): Promise<void> {
	const response = await fetch(`${BASE_URL}/config/brains/${configPath(name)}`, {
		body: yaml,
		headers: { 'Content-Type': 'text/plain' },
		method: overwrite ? 'PUT' : 'POST'
	});
	if (!response.ok) {
		const detail = await response.text().catch(() => '');
		const message =
			response.status === 409
				? `A config named "${name}" already exists. Open it instead of creating a new one.`
				: errorDetail(detail);
		throw new ApiError(
			message || `Could not save config (HTTP ${response.status}).`,
			response.status
		);
	}
}

export async function setSpeed(multiplier: number): Promise<void> {
	await request(`${BASE_URL}/speed?multiplier=${multiplier}`, { method: 'POST' });
}

export async function startSimulation(): Promise<void> {
	await request(`${BASE_URL}/start`, { method: 'POST' });
}

export async function stopSimulation(): Promise<void> {
	await request(`${BASE_URL}/stop`, { method: 'POST' });
}

export function subscribeToStream(
	onState: (state: SimulationState) => void,
	onError?: (err: Event) => void
): () => void {
	const source = new EventSource(`${BASE_URL}/stream`);

	source.addEventListener('state', (event: MessageEvent) => {
		const state: SimulationState = JSON.parse(event.data);
		onState(state);
	});

	if (onError) {
		source.onerror = onError;
	}

	return () => source.close();
}

/** Encode each path segment but keep slashes, matching the backend's `{*name}` mapping. */
function configPath(name: string): string {
	return name.split('/').map(encodeURIComponent).join('/');
}

/** Pull a readable message out of a backend error body. */
function errorDetail(body: string): string {
	const trimmed = body.trim();
	if (!trimmed) return '';
	try {
		const json = JSON.parse(trimmed) as Record<string, unknown>;
		const errors = Array.isArray(json.errors) ? (json.errors as ConfigError[]) : [];
		const lines = errors.map((error) => {
			if (error.line === null || error.line === undefined) return error.message;
			return error.column === null || error.column === undefined
				? `Line ${error.line}: ${error.message}`
				: `Line ${error.line}, column ${error.column}: ${error.message}`;
		});
		for (const key of ['message', 'detail']) {
			const value = json[key];
			if (typeof value === 'string' && value.trim()) return [value.trim(), ...lines].join('\n');
		}
		return lines.join('\n');
	} catch {
		// Not JSON: strip markup and keep the text.
	}
	return trimmed
		.replace(/<[^>]+>/g, ' ')
		.replace(/\s+/g, ' ')
		.trim()
		.slice(0, 2000);
}

async function request(url: string, init: RequestInit): Promise<void> {
	const response = await fetch(url, init);
	if (!response.ok) {
		const message = errorDetail(await response.text().catch(() => ''));
		throw new Error(message || `Request failed (HTTP ${response.status}).`);
	}
}
