export type ConfigIssue = {
	level: 'error' | 'warning';
	message: string;
};

export type ConnectionData = {
	excludeSelf: boolean;
	fromType: string;
	rule: RuleConfig;
	toType: string;
	weight: WeightConfig;
};

export type GroupData = {
	name: string;
};

export type InputData = {
	[key: string]: unknown;
	inputType: string;
	name: string;
	targetType: string;
};

export type NeuronEntry = {
	count: number;
	type: string;
};

export type NeuronsData = {
	name: string;
	neurons: NeuronEntry[];
};

export type NeuronTypeParams = {
	a: number;
	b: number;
	c: number;
	d: number;
	u0: number;
	v0: number;
};

export type OutputData = {
	[key: string]: unknown;
	name: string;
	outputType: string;
	sourceType: string;
};

export type ParamFieldDef = {
	defaultValue?: null | ParamValue;
	description?: string;
	enumValues?: string[];
	key: string;
	label: string;
	range?: ParamRange;
	required?: boolean;
	step?: number;
	type: ParamValueType;
};

export type ParamRange = {
	max?: number;
	maxInclusive?: boolean;
	min?: number;
	minInclusive?: boolean;
};

export type ParamValidationError = {
	key: string;
	message: string;
};

export type ParamValue = boolean | number | string;

export type ParamValueType = 'BOOLEAN' | 'ENUM' | 'NUMBER';

export type PlasticityConfig = {
	dopamine: { initial_baseline: number; tau_baseline_ms: number; tau_ms: number };
	stdp: {
		a_minus: number;
		a_plus: number;
		max_weight: number;
		tau_eligibility_ms: number;
		tau_minus_ms: number;
		tau_plus_ms: number;
	};
};

export type ReactionEntry = {
	name: string;
	params: Record<string, ParamValue>;
	reaction_type: string;
};

export type RuleConfig = {
	allowAutapses: boolean;
	count?: number;
	kind: RuleKind;
	probability?: number;
};

export type RuleKind =
	'all_to_all' | 'fixed_in_degree' | 'fixed_out_degree' | 'one_to_one' | 'probabilistic';

export type StrategyDef = {
	id: string;
	name: string;
	params: ParamFieldDef[];
};

export type WeightConfig =
	| { kind: 'fixed'; value: number }
	| { kind: 'normal'; mean: number; std: number }
	| { kind: 'uniform'; max: number; min: number };
