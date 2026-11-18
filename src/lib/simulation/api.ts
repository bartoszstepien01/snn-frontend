const BASE_URL = '/api';

export interface AgentState {
	angle: number;
	x: number;
	y: number;
}

export interface FoodState {
	x: number;
	y: number;
}

export interface SimulationState {
	agent: AgentState;
	food: FoodState[];
	simulationTimeMs: number;
	snnDiagnostics: SnnDiagnosticState;
}

export interface SnnDiagnosticState {
	averageWeight: number;
	dopamineBaseLevel: number;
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

export async function reloadSimulation(): Promise<void> {
	await fetch(`${BASE_URL}/reload`, { method: 'POST' });
}

export async function saveConfig(name: string, yaml: string, overwrite: boolean): Promise<void> {
	const response = await fetch(`${BASE_URL}/config/brains/${encodeURIComponent(name)}`, {
		body: yaml,
		headers: { 'Content-Type': 'text/plain' },
		method: overwrite ? 'PUT' : 'POST'
	});
	if (!response.ok) {
		const message =
			response.status === 409
				? `A config named "${name}" already exists. Enable overwrite to replace it.`
				: await response.text().catch(() => '');
		throw new Error(message || `Could not save config (HTTP ${response.status}).`);
	}
}

export async function setSpeed(multiplier: number): Promise<void> {
	await fetch(`${BASE_URL}/speed?multiplier=${multiplier}`, { method: 'POST' });
}

export async function startSimulation(): Promise<void> {
	await fetch(`${BASE_URL}/start`, { method: 'POST' });
}

export async function stopSimulation(): Promise<void> {
	await fetch(`${BASE_URL}/stop`, { method: 'POST' });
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
