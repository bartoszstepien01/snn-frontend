import { fetchStrategies, type StrategySchema } from '$lib/simulation/api';

import type { StrategyDef } from './types';

export const strategiesState = $state<{
	error: null | string;
	inputs: Record<string, StrategyDef>;
	loaded: boolean;
	loading: boolean;
	outputs: Record<string, StrategyDef>;
	plasticityRules: Record<string, StrategyDef>;
	reactions: Record<string, StrategyDef>;
}>({
	error: null,
	inputs: {},
	loaded: false,
	loading: false,
	outputs: {},
	plasticityRules: {},
	reactions: {}
});

let inFlightLoad: null | Promise<void> = null;

export function defaultInputType(): string {
	return Object.keys(strategiesState.inputs)[0] ?? '';
}

export function defaultOutputType(): string {
	return Object.keys(strategiesState.outputs)[0] ?? '';
}

export function defaultReactionType(): string {
	return Object.keys(strategiesState.reactions)[0] ?? '';
}

export function inputStrategyDef(id: string | undefined): StrategyDef | undefined {
	return id ? strategiesState.inputs[id] : undefined;
}

export function listInputStrategies(): StrategyDef[] {
	return Object.values(strategiesState.inputs);
}

export function listOutputStrategies(): StrategyDef[] {
	return Object.values(strategiesState.outputs);
}

export function listPlasticityRules(): StrategyDef[] {
	return Object.values(strategiesState.plasticityRules);
}

export function listReactionStrategies(): StrategyDef[] {
	return Object.values(strategiesState.reactions);
}

export async function loadStrategies(force = false): Promise<void> {
	if (strategiesState.loaded && !force) return;
	if (inFlightLoad && !force) return inFlightLoad;

	strategiesState.loading = true;
	strategiesState.error = null;

	const request = fetchStrategies()
		.then((res) => {
			strategiesState.inputs = mapStrategies(res.inputs);
			strategiesState.outputs = mapStrategies(res.outputs);
			strategiesState.plasticityRules = mapStrategies(res.plasticityRules);
			strategiesState.reactions = mapStrategies(res.reactions);
			strategiesState.loaded = true;
			strategiesState.error = null;
		})
		.catch((err) => {
			strategiesState.error =
				err instanceof Error ? err.message : 'Failed to fetch strategies from backend.';
		})
		.finally(() => {
			strategiesState.loading = false;
			if (inFlightLoad === request) inFlightLoad = null;
		});

	inFlightLoad = request;
	return request;
}

export function outputStrategyDef(id: string | undefined): StrategyDef | undefined {
	return id ? strategiesState.outputs[id] : undefined;
}

export function plasticityRuleDef(id: string | undefined): StrategyDef | undefined {
	return id ? strategiesState.plasticityRules[id] : undefined;
}

export function reactionStrategyDef(id: string | undefined): StrategyDef | undefined {
	return id ? strategiesState.reactions[id] : undefined;
}

function mapStrategies(record: Record<string, StrategySchema>): Record<string, StrategyDef> {
	const mapped: Record<string, StrategyDef> = {};
	for (const [id, schema] of Object.entries(record ?? {})) {
		mapped[id] = {
			id,
			name: schema.name || id,
			params: (schema.params ?? []).map((param) => ({
				defaultValue: param.defaultValue,
				description: param.description,
				enumValues: param.enumValues ?? undefined,
				key: param.key,
				label: param.name || param.key,
				range: param.range,
				required: param.required,
				step: param.type === 'INTEGER' ? 1 : undefined,
				type: param.type === 'INTEGER' ? 'NUMBER' : param.type
			}))
		};
	}
	return mapped;
}
