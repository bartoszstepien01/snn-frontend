import type { NeuronTypeParams, ParamFieldDef, PlasticityConfig, ReactionEntry } from './types';

export const SEED_PARAM: ParamFieldDef = {
	description: 'Seed for random connections and random weights.',
	key: 'seed',
	label: 'Seed',
	step: 1,
	type: 'NUMBER'
};

export const DEFAULT_PLASTICITY: PlasticityConfig = {
	params: {
		a_minus: 0.15,
		a_plus: 0.1,
		initial_baseline: -0.0004,
		max_weight: 50,
		tau_baseline_ms: 7000,
		tau_dopamine_ms: 50,
		tau_eligibility_ms: 476,
		tau_minus_ms: 20,
		tau_plus_ms: 20
	},
	rule: 'RPE_DA_STDP'
};

/**
 * Global registry of neuron types (`neuron_types` section of the YAML config).
 * Mutate through the exported helpers; plain property access stays reactive.
 */
export const neuronTypes: Record<string, NeuronTypeParams> = $state({
	FS: { a: 0.1, b: 0.2, c: -65.0, d: 2.0, u0: -14.0, v0: -70.0 },
	RS: { a: 0.02, b: 0.2, c: -65.0, d: 8.0, u0: -14.0, v0: -70.0 }
});

export const network = $state<{ seed: number | undefined }>({ seed: undefined });
export const plasticity = $state<PlasticityConfig>(structuredClone(DEFAULT_PLASTICITY));
export const reactions = $state<ReactionEntry[]>([]);

export function addNeuronType(name: string): boolean {
	if (neuronTypes[name]) return false;
	neuronTypes[name] = { a: 0.02, b: 0.2, c: -65.0, d: 8.0, u0: -14.0, v0: -70.0 };
	return true;
}

export function listNeuronTypes(): string[] {
	return Object.keys(neuronTypes);
}

export function removeNeuronType(name: string): void {
	delete neuronTypes[name];
}

export function setConfigSections(
	nextSeed: number | undefined,
	nextPlasticity: PlasticityConfig,
	nextReactions: ReactionEntry[]
): void {
	network.seed = nextSeed;
	plasticity.rule = nextPlasticity.rule;
	plasticity.params = nextPlasticity.params;
	reactions.splice(0, reactions.length, ...nextReactions);
}

/** Replace the whole neuron-type registry (used on YAML import). */
export function setNeuronTypes(types: Record<string, NeuronTypeParams>): void {
	for (const key of Object.keys(neuronTypes)) {
		delete neuronTypes[key];
	}
	Object.assign(neuronTypes, types);
}
