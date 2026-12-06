import type { NeuronTypeParams, PlasticityConfig, ReactionEntry } from './types';

export const DEFAULT_PLASTICITY: PlasticityConfig = {
	dopamine: { initial_baseline: -0.0004, tau_baseline_ms: 7000, tau_ms: 50 },
	stdp: {
		a_minus: 0.15,
		a_plus: 0.1,
		max_weight: 50,
		tau_eligibility_ms: 476,
		tau_minus_ms: 20,
		tau_plus_ms: 20
	}
};

/**
 * Global registry of neuron types (`neuron_types` section of the YAML config).
 * Mutate through the exported helpers; plain property access stays reactive.
 */
export const neuronTypes: Record<string, NeuronTypeParams> = $state({
	FS: { a: 0.1, b: 0.2, c: -65.0, d: 2.0, u0: -14.0, v0: -70.0 },
	RS: { a: 0.02, b: 0.2, c: -65.0, d: 8.0, u0: -14.0, v0: -70.0 }
});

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
	nextPlasticity: PlasticityConfig,
	nextReactions: ReactionEntry[]
): void {
	Object.assign(plasticity.stdp, nextPlasticity.stdp);
	Object.assign(plasticity.dopamine, nextPlasticity.dopamine);
	reactions.splice(0, reactions.length, ...nextReactions);
}

/** Replace the whole neuron-type registry (used on YAML import). */
export function setNeuronTypes(types: Record<string, NeuronTypeParams>): void {
	for (const key of Object.keys(neuronTypes)) {
		delete neuronTypes[key];
	}
	Object.assign(neuronTypes, types);
}
