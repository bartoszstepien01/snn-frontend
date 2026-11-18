import { type NeuronTypeParams } from './types';

/**
 * Global registry of neuron types (`neuron_types` section of the YAML config).
 * Mutate through the exported helpers; plain property access stays reactive.
 */
export const neuronTypes: Record<string, NeuronTypeParams> = $state({
	FS: { a: 0.1, b: 0.2, c: -65.0, d: 2.0, u0: -14.0, v0: -70.0 },
	RS: { a: 0.02, b: 0.2, c: -65.0, d: 8.0, u0: -14.0, v0: -70.0 }
});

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

/** Replace the whole registry (used on YAML import). */
export function setNeuronTypes(types: Record<string, NeuronTypeParams>): void {
	for (const key of Object.keys(neuronTypes)) {
		delete neuronTypes[key];
	}
	Object.assign(neuronTypes, types);
}
