import schemaJson from './schema.json';
import { INPUT_TYPES, type InputType, OUTPUT_TYPES, type OutputType, type RuleKind } from './types';

export type ParamDef = {
	default?: null | number;
	description?: string;
	key: string;
	label: string;
	max?: number;
	min?: number;
	optional?: boolean;
	step?: number;
};

export type SchemaDefinition = {
	connection: {
		rules: TypeDef[];
		weights: TypeDef[];
	};
	inputTypes: TypeDef[];
	outputTypes: TypeDef[];
};

export type TypeDef<Id extends string = string> = {
	id: Id;
	label?: string;
	params: ParamDef[];
};

const schema = schemaJson as never as SchemaDefinition;

const assert = (condition: unknown, message: string) => {
	if (!condition) throw new TypeError(`schema.json is invalid: ${message}`);
};

function validate(defs: TypeDef[], knownIds: readonly string[], kind: string): void {
	for (const def of defs) {
		assert(!knownIds || knownIds.includes(def.id), `unknown ${kind} id "${def.id}"`);
		assert(def.id, `${kind} entry without id`);
		const other = defs.filter((d) => d.id === def.id);
		assert(other.length === 1, `duplicate ${kind} id "${def.id}"`);
		for (const param of def.params ?? []) {
			assert(param.key, `${kind} "${def.id}" has a param without key`);
			assert(param.label, `${kind} "${def.id}" param "${param.key}" has no label`);
		}
	}
}

const inputIds = schema.inputTypes.map((def) => def.id);
const outputIds = schema.outputTypes.map((def) => def.id);
const ruleIds = schema.connection.rules.map((def) => def.id);
const weightIds = schema.connection.weights.map((def) => def.id);

validate(schema.inputTypes, INPUT_TYPES, 'input type');
validate(schema.outputTypes, OUTPUT_TYPES, 'output type');
validate(
	schema.connection.rules,
	['all_to_all', 'fixed_in_degree', 'fixed_out_degree', 'one_to_one', 'probabilistic'],
	'rule kind'
);
validate(schema.connection.weights, ['fixed', 'normal', 'uniform'], 'weight kind');
assert(
	new Set([...inputIds, ...outputIds, ...ruleIds, ...weightIds]).size > 0,
	'schema must not be empty'
);

export const INPUT_TYPE_DEFS = schema.inputTypes as TypeDef<InputType>[];
export const OUTPUT_TYPE_DEFS = schema.outputTypes as TypeDef<OutputType>[];
export const RULE_KIND_DEFS = schema.connection.rules as TypeDef<RuleKind>[];
export const WEIGHT_KIND_DEFS = schema.connection.weights;

export function allParamKeys(defs: TypeDef[]): string[] {
	return [...new Set(defs.flatMap((def) => def.params.map((p) => p.key)))];
}

export const INPUT_PARAM_KEYS = allParamKeys(schema.inputTypes);
export const OUTPUT_PARAM_KEYS = allParamKeys(schema.outputTypes);
export const RULE_PARAM_KEYS = allParamKeys(schema.connection.rules);

export function inputTypeDef(type: InputType): TypeDef<InputType> {
	return INPUT_TYPE_DEFS.find((def) => def.id === type) ?? { id: type, params: [] };
}

export function outputTypeDef(type: OutputType): TypeDef<OutputType> {
	return OUTPUT_TYPE_DEFS.find((def) => def.id === type) ?? { id: type, params: [] };
}

export function ruleDef(kind: RuleKind): TypeDef<RuleKind> {
	return RULE_KIND_DEFS.find((def) => def.id === kind) ?? { id: kind, params: [] };
}

export function weightDef(kind: string): TypeDef {
	return WEIGHT_KIND_DEFS.find((def) => def.id === kind) ?? { id: kind, params: [] };
}

export const DEFAULT_INPUT_TYPE: InputType = INPUT_TYPE_DEFS[0].id as InputType;
export const DEFAULT_OUTPUT_TYPE: OutputType = OUTPUT_TYPE_DEFS[0].id as OutputType;
export const DEFAULT_RULE_KIND: RuleKind = RULE_KIND_DEFS[0].id as RuleKind;
export const DEFAULT_WEIGHT_KIND: string = WEIGHT_KIND_DEFS[0].id;

export function collectSetParams(
	def: TypeDef,
	data: Record<string, unknown>
): Record<string, number> {
	const result: Record<string, number> = {};
	for (const param of def.params) {
		const value = data[param.key];
		if (typeof value === 'number' && Number.isFinite(value)) result[param.key] = value;
	}
	return result;
}

export function paramSwitchPatch(
	nextDef: TypeDef,
	allKeys: readonly string[]
): Record<string, unknown> {
	const keep = new Set(nextDef.params.map((p) => p.key));
	const patch: Record<string, unknown> = {};
	for (const key of allKeys) if (!keep.has(key)) patch[key] = undefined;
	for (const param of nextDef.params)
		if (param.default !== undefined && param.default !== null) patch[param.key] = param.default;
	return patch;
}
