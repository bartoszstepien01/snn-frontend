import type {
	ConnectionData,
	InputData,
	NeuronTypeParams,
	OutputData,
	ParamValue
} from '$lib/snn/types';
import type { Edge, Node } from '@xyflow/svelte';

import { defaultConnectionData } from '$lib/graph/defaults';
import { RULE_KIND_DEFS } from '$lib/snn/connections';
import { DEFAULT_PLASTICITY, setConfigSections, setNeuronTypes } from '$lib/snn/settings.svelte';
import { inputStrategyDef, outputStrategyDef, strategiesState } from '$lib/snn/strategies.svelte';
import { parse } from 'yaml';

import { placeTree } from './layout';
import { hasWildcard, matchGroupPairs, type TreeNode } from './wildcards';

export type ParseResult = { edges: Edge[]; nodes: Node[]; ok: true } | { error: string; ok: false };

type YamlNode = Record<string, unknown>;

export function parseYamlConfig(text: string): ParseResult {
	let doc: unknown;
	try {
		doc = parse(text);
	} catch (err) {
		return { error: `Invalid YAML: ${(err as Error).message}`, ok: false };
	}
	if (!doc || typeof doc !== 'object' || Array.isArray(doc)) {
		return { error: 'YAML root must be a mapping.', ok: false };
	}
	const root = doc as YamlNode;
	const rawPlasticity = (root.plasticity ?? {}) as YamlNode;
	const rawStdp = (rawPlasticity.stdp ?? {}) as YamlNode;
	const rawDopamine = (rawPlasticity.dopamine ?? {}) as YamlNode;
	const plasticity = {
		dopamine: Object.fromEntries(
			Object.entries(DEFAULT_PLASTICITY.dopamine).map(([key, fallback]) => [
				key,
				num(rawDopamine[key], fallback)
			])
		) as typeof DEFAULT_PLASTICITY.dopamine,
		stdp: Object.fromEntries(
			Object.entries(DEFAULT_PLASTICITY.stdp).map(([key, fallback]) => [
				key,
				num(rawStdp[key], fallback)
			])
		) as typeof DEFAULT_PLASTICITY.stdp
	};
	const reactions = Array.isArray(root.reactions)
		? root.reactions.flatMap((raw) => {
				if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return [];
				const reaction = raw as YamlNode;
				const params =
					reaction.params && typeof reaction.params === 'object'
						? (reaction.params as YamlNode)
						: {};
				return [
					{
						name: String(reaction.name ?? ''),
						params: Object.fromEntries(
							Object.entries(params).filter(
								(entry): entry is [string, ParamValue] =>
									typeof entry[1] === 'number' ||
									typeof entry[1] === 'boolean' ||
									typeof entry[1] === 'string'
							)
						),
						reaction_type: String(reaction.reaction_type ?? '')
					}
				];
			})
		: [];
	setConfigSections(plasticity, reactions);

	const neuronTypes: Record<string, NeuronTypeParams> = {};
	if (root.neuron_types && typeof root.neuron_types === 'object') {
		for (const [name, raw] of Object.entries(root.neuron_types as YamlNode)) {
			const p = (raw ?? {}) as YamlNode;
			neuronTypes[name] = {
				a: num(p.a, 0.02),
				b: num(p.b, 0.2),
				c: num(p.c, -65),
				d: num(p.d, 8),
				u0: num(p.u0, -14),
				v0: num(p.v0, -70)
			};
		}
	}
	setNeuronTypes(neuronTypes);

	const treeRoot: TreeNode = {
		children: [],
		entries: [],
		id: '__root__',
		isLeaf: false,
		name: '',
		path: ''
	};
	let idCounter = 0;

	function buildTree(parent: TreeNode, group: YamlNode, parentPath: string): TreeNode {
		const name = typeof group.name === 'string' ? group.name : `group-${idCounter}`;
		const path = parentPath ? `${parentPath}.${name}` : name;
		const node: TreeNode = {
			children: [],
			entries: Array.isArray(group.neurons)
				? (group.neurons as YamlNode[]).map((e) => ({
						count: num(e.count, 1),
						type: String(e.type ?? 'RS')
					}))
				: [],
			id: `g${idCounter++}`,
			isLeaf: Array.isArray(group.neurons),
			name,
			path
		};
		parent.children.push(node);
		for (const sub of (group.subgroups ?? []) as YamlNode[]) buildTree(node, sub, path);
		return node;
	}
	for (const g of (root.groups ?? []) as YamlNode[]) buildTree(treeRoot, g, '');

	const nodes: Node[] = [];
	const pathToId = new Map<string, string>();
	placeTree(treeRoot, 0, 0, null, nodes, pathToId);

	const edges: Edge[] = [];
	const connections = (root.connections ?? []) as YamlNode[];
	connections.forEach((c, i) => {
		const from = String(c.from ?? '');
		const to = String(c.to ?? '');
		const data: ConnectionData = {
			excludeSelf: c.exclude_self === true,
			fromType: typeof c.from_type === 'string' ? c.from_type : 'all',
			rule: parseRule(c.rule),
			toType: typeof c.to_type === 'string' ? c.to_type : 'all',
			weight: parseWeight(c.weight)
		};
		if (!hasWildcard(from) && !hasWildcard(to)) {
			const sourceId = pathToId.get(from);
			const targetId = pathToId.get(to);
			if (!sourceId || !targetId) {
				console.warn(
					`Import: connection ${i + 1} references unknown group path ("${from}" / "${to}") — skipped`
				);
				return;
			}
			edges.push({
				data,
				id: `connection-${i}`,
				source: sourceId,
				target: targetId
			});
			return;
		}
		const pairs = matchGroupPairs(treeRoot, from, to, data.excludeSelf);
		if (pairs.length === 0) {
			console.warn(`Import: connection ${i + 1} ("${from}" → "${to}") matched no groups — skipped`);
			return;
		}
		pairs.forEach(([fromPath, toPath], j) => {
			const sourceId = pathToId.get(fromPath);
			const targetId = pathToId.get(toPath);
			if (!sourceId || !targetId) return;
			edges.push({
				data,
				id: `connection-${i}-${j}`,
				source: sourceId,
				target: targetId
			});
		});
	});

	const inputs = (root.inputs ?? []) as YamlNode[];
	inputs.forEach((raw, i) => {
		const inputTypeName = String(raw.input_type ?? '');
		if (strategiesState.loaded && !inputStrategyDef(inputTypeName)) {
			console.warn(
				`Import: input "${raw.name}" has unknown input_type "${inputTypeName}" — imported with validation error`
			);
		}
		const targetId = pathToId.get(String(raw.target_group ?? ''));
		const data: InputData = {
			inputType: inputTypeName,
			name: String(raw.name ?? `Input ${i + 1}`),
			targetType: String(raw.target_type ?? 'all')
		};
		copyParams(raw.params, data);
		const nodeId = `input-${i}`;
		nodes.push({
			data: data as Node['data'],
			id: nodeId,
			position: { x: -360, y: 140 * i + 40 },
			type: 'inputNode'
		});
		if (targetId) {
			edges.push({ id: `edge-${nodeId}`, source: nodeId, target: targetId });
		}
	});

	const outputs = (root.outputs ?? []) as YamlNode[];
	outputs.forEach((raw, i) => {
		const outputTypeName = String(raw.output_type ?? '');
		if (strategiesState.loaded && !outputStrategyDef(outputTypeName)) {
			console.warn(
				`Import: output "${raw.name}" has unknown output_type "${outputTypeName}" — imported with validation error`
			);
		}
		const sourceId = pathToId.get(String(raw.source_group ?? ''));
		const data: OutputData = {
			name: String(raw.name ?? `Output ${i + 1}`),
			outputType: outputTypeName,
			sourceType: String(raw.source_type ?? 'all')
		};
		copyParams(raw.params, data);
		const nodeId = `output-${i}`;
		nodes.push({
			data: data as Node['data'],
			id: nodeId,
			position: { x: 760, y: 140 * i + 40 },
			type: 'outputNode'
		});
		if (sourceId) {
			edges.push({ id: `edge-${nodeId}`, source: sourceId, target: nodeId });
		}
	});

	return { edges, nodes, ok: true };
}

function copyParams(rawParams: unknown, target: Record<string, unknown>): void {
	const params = (rawParams ?? {}) as YamlNode;
	for (const [key, value] of Object.entries(params)) {
		if (typeof value === 'number' || typeof value === 'boolean' || typeof value === 'string') {
			target[key] = value;
		}
	}
}

function num(value: unknown, fallback: number): number {
	return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function parseRule(raw: unknown): ConnectionData['rule'] {
	const fallback = defaultConnectionData().rule;
	if (!raw || typeof raw !== 'object') return fallback;
	const obj = raw as YamlNode;
	const kind = typeof obj.type === 'string' ? obj.type : fallback.kind;
	if (!RULE_KIND_DEFS.some((def) => def.id === kind)) return fallback;
	return {
		allowAutapses: obj.allow_autapses === true,
		count: typeof obj.count === 'number' ? obj.count : undefined,
		kind: kind as ConnectionData['rule']['kind'],
		probability: typeof obj.probability === 'number' ? obj.probability : undefined
	};
}

function parseWeight(raw: unknown): ConnectionData['weight'] {
	if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
		const obj = raw as YamlNode;
		if (typeof obj.fixed === 'number') return { kind: 'fixed', value: obj.fixed };
		const uniform = obj.uniform as undefined | YamlNode;
		if (uniform && typeof uniform.min === 'number' && typeof uniform.max === 'number')
			return { kind: 'uniform', max: uniform.max, min: uniform.min };
		const normal = obj.normal as undefined | YamlNode;
		if (normal && typeof normal.mean === 'number' && typeof normal.std === 'number')
			return { kind: 'normal', mean: normal.mean, std: normal.std };
	}
	return defaultConnectionData().weight;
}
