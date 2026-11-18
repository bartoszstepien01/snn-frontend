export type ConnectionData = {
	excludeSelf: boolean;
	fromType: string;
	rule: RuleConfig;
	toType: string;
	weight: WeightConfig;
};

export type NeuronEntry = {
	count: number;
	type: string;
};

export type NeuronTypeParams = {
	a: number;
	b: number;
	c: number;
	d: number;
	u0: number;
	v0: number;
};

export type RuleConfig = {
	allowAutapses: boolean;
	count?: number;
	kind: RuleKind;
	probability?: number;
};

export type RuleKind =
	'all_to_all' | 'fixed_in_degree' | 'fixed_out_degree' | 'one_to_one' | 'probabilistic';

export type WeightConfig =
	| { kind: 'fixed'; value: number }
	| { kind: 'normal'; mean: number; std: number }
	| { kind: 'uniform'; max: number; min: number };

export const INPUT_TYPES = [
	'DASTDP_VISION',
	'EXPLORE_DRIVE',
	'GAUSSIAN_VISION',
	'TONIC_NOISE'
] as const;
export type InputType = (typeof INPUT_TYPES)[number];

export const OUTPUT_TYPES = ['DASTDP_MOTOR_DRIVE', 'POPULATION_DRIVE'] as const;
export type GraphNodeData = GroupData | InputData | NeuronsData | OutputData;

export type GroupData = {
	name: string;
};

export type InputData = {
	base_current?: number;
	center_angle?: number;
	cycle_ms?: number;
	explore_current_mean?: number;
	fov?: number;
	inputType: InputType;
	max_current?: number;
	name: string;
	noise_std?: number;
	object_radius?: number;
	overlap_factor?: number;
	partner_center_angle?: number;
	range?: number;
	range_current_gain?: number;
	seed?: number;
	targetType: string;
};

export type NeuronsData = {
	name: string;
	neurons: NeuronEntry[];
};

export type OutputData = {
	cycle_ms?: number;
	name: string;
	outputType: OutputType;
	sourceType: string;
	speed?: number;
	turn_rate?: number;
	v_max_per_s?: number;
	v_min_per_s?: number;
	wheel_base_px?: number;
};

export type OutputType = (typeof OUTPUT_TYPES)[number];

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

export type SnnConfig = {
	connections: YamlConnection[];
	groups: YamlGroup[];
	inputs: YamlInput[];
	neuron_types: Record<string, NeuronTypeParams>;
	outputs: YamlOutput[];
	plasticity: PlasticityConfig;
	reactions?: YamlReaction[];
};

export type YamlConnection = {
	exclude_self?: boolean;
	from: string;
	from_type: string;
	rule: { allow_autapses?: boolean; count?: number; probability?: number; type: string };
	to: string;
	to_type: string;
	weight: YamlWeight;
};

export type YamlGroup = {
	name: string;
	neurons?: NeuronEntry[];
	subgroups?: YamlGroup[];
};

export type YamlInput = {
	input_type: string;
	name: string;
	params: Record<string, number>;
	target_group: string;
	target_type: string;
};

export type YamlOutput = {
	name: string;
	output_type: string;
	params: Record<string, number>;
	source_group: string;
	source_type: string;
};

export type YamlReaction = { name: string; params: Record<string, number>; reaction_type: string };

export type YamlWeight = {
	fixed?: number;
	normal?: { mean: number; std: number };
	uniform?: { max: number; min: number };
};
