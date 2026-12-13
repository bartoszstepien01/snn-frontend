import type {
	NeuronEntry,
	NeuronTypeParams,
	ParamValue,
	PlasticityConfig,
	ReactionEntry
} from '$lib/snn/types';

export type SnnConfig = {
	connections: YamlConnection[];
	groups: YamlGroup[];
	inputs: YamlInput[];
	neuron_types: Record<string, NeuronTypeParams>;
	outputs: YamlOutput[];
	plasticity: PlasticityConfig;
	reactions?: YamlReaction[];
	seed?: number;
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
	params: Record<string, ParamValue>;
	target_group: string;
	target_type: string;
};

export type YamlOutput = {
	name: string;
	output_type: string;
	params: Record<string, ParamValue>;
	source_group: string;
	source_type: string;
};

export type YamlReaction = ReactionEntry;

export type YamlWeight = {
	fixed?: number;
	normal?: { mean: number; std: number };
	uniform?: { max: number; min: number };
};
