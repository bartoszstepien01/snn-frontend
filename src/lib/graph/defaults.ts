import type { ConnectionData, RuleConfig, RuleKind, WeightConfig } from '$lib/snn/types';

import { DEFAULT_RULE_KIND, DEFAULT_WEIGHT_KIND, ruleDef, weightDef } from '$lib/snn/connections';
import { paramDefaults } from '$lib/snn/params';
import {
	defaultInputType,
	defaultOutputType,
	inputStrategyDef,
	outputStrategyDef
} from '$lib/snn/strategies.svelte';

export type NodeKind = 'inputNode' | 'neuronGroup' | 'outputNode';

export function defaultConnectionData(): ConnectionData {
	return {
		excludeSelf: false,
		fromType: 'all',
		rule: ruleConfigFor(DEFAULT_RULE_KIND),
		toType: 'all',
		weight: normalizeWeight(undefined)
	};
}

export function defaultNodeData(type: NodeKind): Record<string, unknown> {
	switch (type) {
		case 'inputNode': {
			const inputType = defaultInputType();
			const def = inputStrategyDef(inputType);
			return {
				inputType,
				name: '',
				...(def ? paramDefaults(def.params) : {}),
				targetType: 'all'
			};
		}
		case 'neuronGroup':
			return { name: '', neurons: [] };
		case 'outputNode': {
			const outputType = defaultOutputType();
			const def = outputStrategyDef(outputType);
			return {
				name: '',
				outputType,
				...(def ? paramDefaults(def.params) : {}),
				sourceType: 'all'
			};
		}
	}
}

export function normalizeWeight(weight: undefined | WeightConfig): WeightConfig {
	if (!weight) return weightConfigFor(DEFAULT_WEIGHT_KIND);
	const defaults = weightConfigFor(weight.kind);
	switch (weight.kind) {
		case 'fixed':
			return { kind: 'fixed', value: weight.value ?? (defaults as { value: number }).value };
		case 'normal':
			return {
				kind: 'normal',
				mean: weight.mean ?? (defaults as { mean: number }).mean,
				std: weight.std ?? (defaults as { std: number }).std
			};
		case 'uniform':
			return {
				kind: 'uniform',
				max: weight.max ?? (defaults as { max: number }).max,
				min: weight.min ?? (defaults as { min: number }).min
			};
	}
}

export function ruleConfigFor(kind: RuleKind): RuleConfig {
	return { ...paramDefaults(ruleDef(kind).params), allowAutapses: false, kind } as RuleConfig;
}

export function weightConfigFor(kind: WeightConfig['kind']): WeightConfig {
	return { ...paramDefaults(weightDef(kind).params), kind } as WeightConfig;
}
