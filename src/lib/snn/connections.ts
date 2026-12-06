import type { ParamFieldDef, RuleKind, WeightConfig } from './types';

export type ConnectionTypeDef<Id extends string = string> = {
	description?: string;
	id: Id;
	label: string;
	params: ParamFieldDef[];
};

export const RULE_KIND_DEFS: ConnectionTypeDef<RuleKind>[] = [
	{
		id: 'all_to_all',
		label: 'All to all',
		params: []
	},
	{
		id: 'one_to_one',
		label: 'One to one',
		params: []
	},
	{
		id: 'probabilistic',
		label: 'Probabilistic',
		params: [
			{
				defaultValue: 0.5,
				key: 'probability',
				label: 'Probability (0–1)',
				range: { max: 1, maxInclusive: true, min: 0, minInclusive: true },
				required: true,
				type: 'NUMBER'
			}
		]
	},
	{
		id: 'fixed_out_degree',
		label: 'Fixed out-degree',
		params: [
			{
				defaultValue: 10,
				key: 'count',
				label: 'Count (targets per source)',
				range: { min: 0, minInclusive: true },
				required: true,
				step: 1,
				type: 'NUMBER'
			}
		]
	},
	{
		id: 'fixed_in_degree',
		label: 'Fixed in-degree',
		params: [
			{
				defaultValue: 10,
				key: 'count',
				label: 'Count (sources per target)',
				range: { min: 0, minInclusive: true },
				required: true,
				step: 1,
				type: 'NUMBER'
			}
		]
	}
];

export const WEIGHT_KIND_DEFS: ConnectionTypeDef<WeightConfig['kind']>[] = [
	{
		description: 'Constant synaptic weight (negative for inhibition).',
		id: 'fixed',
		label: 'Fixed',
		params: [
			{
				defaultValue: 1,
				key: 'value',
				label: 'Value',
				required: true,
				type: 'NUMBER'
			}
		]
	},
	{
		id: 'uniform',
		label: 'Uniform',
		params: [
			{
				defaultValue: 0,
				key: 'min',
				label: 'Min',
				required: true,
				type: 'NUMBER'
			},
			{
				defaultValue: 1,
				key: 'max',
				label: 'Max',
				required: true,
				type: 'NUMBER'
			}
		]
	},
	{
		id: 'normal',
		label: 'Normal',
		params: [
			{
				defaultValue: 1,
				key: 'mean',
				label: 'Mean',
				required: true,
				type: 'NUMBER'
			},
			{
				defaultValue: 0.2,
				key: 'std',
				label: 'Std',
				range: { min: 0, minInclusive: true },
				required: true,
				type: 'NUMBER'
			}
		]
	}
];

export const DEFAULT_RULE_KIND: RuleKind = RULE_KIND_DEFS[0].id;
export const DEFAULT_WEIGHT_KIND: WeightConfig['kind'] = WEIGHT_KIND_DEFS[0].id;
export const RULE_PARAM_KEYS = [
	...new Set(RULE_KIND_DEFS.flatMap((def) => def.params.map((p) => p.key)))
];

export function ruleDef(kind: RuleKind): ConnectionTypeDef<RuleKind> {
	return RULE_KIND_DEFS.find((def) => def.id === kind) ?? { id: kind, label: kind, params: [] };
}

export function weightDef(kind: WeightConfig['kind']): ConnectionTypeDef<WeightConfig['kind']> {
	return WEIGHT_KIND_DEFS.find((def) => def.id === kind) ?? { id: kind, label: kind, params: [] };
}
