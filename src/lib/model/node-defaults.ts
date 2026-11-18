import type {
	ConnectionData,
	InputType,
	OutputType,
	RuleConfig,
	RuleKind,
	WeightConfig
} from './types';

import {
	DEFAULT_INPUT_TYPE,
	DEFAULT_OUTPUT_TYPE,
	DEFAULT_RULE_KIND,
	DEFAULT_WEIGHT_KIND,
	inputTypeDef,
	outputTypeDef,
	ruleDef,
	type TypeDef,
	weightDef
} from './schema';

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
			const inputType = DEFAULT_INPUT_TYPE as InputType;
			return {
				inputType,
				name: '',
				...schemaDefaults(inputTypeDef(inputType)),
				targetType: 'all'
			};
		}
		case 'neuronGroup':
			return { name: '', neurons: [] };
		case 'outputNode': {
			const outputType = DEFAULT_OUTPUT_TYPE as OutputType;
			return {
				name: '',
				outputType,
				...schemaDefaults(outputTypeDef(outputType)),
				sourceType: 'all'
			};
		}
	}
}

export function normalizeWeight(weight: undefined | WeightConfig): WeightConfig {
	if (!weight) return weightConfigFor(DEFAULT_WEIGHT_KIND as WeightConfig['kind']);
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
	return { ...schemaDefaults(ruleDef(kind)), allowAutapses: false, kind } as RuleConfig;
}

export function weightConfigFor(kind: WeightConfig['kind']): WeightConfig {
	return { ...schemaDefaults(weightDef(kind)), kind } as WeightConfig;
}

function schemaDefaults(def: TypeDef): Record<string, number> {
	const out: Record<string, number> = {};
	for (const param of def.params) {
		if (param.default !== undefined && param.default !== null) out[param.key] = param.default;
	}
	return out;
}
