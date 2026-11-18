import type { Edge, Node } from '@xyflow/svelte';

import { parse } from 'yaml';

import type {
	ConnectionData,
	GroupData,
	InputData,
	InputType,
	NeuronsData,
	NeuronTypeParams,
	OutputData,
	OutputType
} from './types';

import { DEFAULT_PLASTICITY, setConfigSections } from './config-sections.svelte';
import { setNeuronTypes } from './neuron-types.svelte';
import { defaultConnectionData } from './node-defaults';
import {
	INPUT_TYPE_DEFS,
	inputTypeDef,
	OUTPUT_TYPE_DEFS,
	outputTypeDef,
	RULE_KIND_DEFS
} from './schema';

const VERTICAL_GAP = 40;
const GROUP_HEADER = 60;
const ROW_HEIGHT = 96;

export type ParseResult = { edges: Edge[]; nodes: Node[]; ok: true } | { error: string; ok: false };

interface TreeNode {
	children: TreeNode[];
	entries: { count: number; type: string }[];
	id: string;
	isLeaf: boolean;
	name: string;
	path: string;
}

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
								(entry): entry is [string, number] => typeof entry[1] === 'number'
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
		if (!INPUT_TYPE_DEFS.some((def) => def.id === inputTypeName)) {
			console.warn(
				`Import: input "${raw.name}" has unknown input_type "${inputTypeName}" — skipped`
			);
			return;
		}
		const targetId = pathToId.get(String(raw.target_group ?? ''));
		const data: InputData = {
			inputType: inputTypeName as InputType,
			name: String(raw.name ?? `Input ${i + 1}`),
			targetType: String(raw.target_type ?? 'all')
		};
		const params = (raw.params ?? {}) as YamlNode;
		for (const param of inputTypeDef(inputTypeName as InputType).params) {
			const value = params[param.key];
			if (typeof value === 'number') (data as unknown as Record<string, number>)[param.key] = value;
		}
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
		if (!OUTPUT_TYPE_DEFS.some((def) => def.id === outputTypeName)) {
			console.warn(
				`Import: output "${raw.name}" has unknown output_type "${outputTypeName}" — skipped`
			);
			return;
		}
		const sourceId = pathToId.get(String(raw.source_group ?? ''));
		const params = (raw.params ?? {}) as YamlNode;
		const data: OutputData = {
			name: String(raw.name ?? `Output ${i + 1}`),
			outputType: outputTypeName as OutputType,
			sourceType: String(raw.source_type ?? 'all')
		};
		for (const param of outputTypeDef(outputTypeName as OutputType).params) {
			const value = params[param.key];
			if (typeof value === 'number') (data as unknown as Record<string, number>)[param.key] = value;
		}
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

function computeSize(node: TreeNode): { height: number; width: number } {
	if (node.children.length === 0) {
		return { height: ROW_HEIGHT, width: 190 };
	}
	const childSizes = node.children.map(computeSize);
	const innerHeight = childSizes.reduce((a, s) => a + s.height + VERTICAL_GAP, 0);
	const width = Math.max(240, ...childSizes.map((s) => s.width + 40));
	return { height: innerHeight + GROUP_HEADER, width };
}

function hasWildcard(pattern: string): boolean {
	return pattern.split('.').some((segment) => wildcardNumber(segment) !== null);
}

function matchGroupPairs(
	treeRoot: TreeNode,
	fromPattern: string,
	toPattern: string,
	excludeSelf: boolean
): [string, string][] {
	const fromSegments = fromPattern.split('.');
	const toSegments = toPattern.split('.');
	const pairs: [string, string][] = [];
	for (const { bindings, node: fromNode } of resolvePattern(treeRoot, fromSegments, new Map())) {
		for (const { node: toNode } of resolvePattern(treeRoot, toSegments, bindings)) {
			if (excludeSelf && fromNode.path === toNode.path) continue;
			pairs.push([fromNode.path, toNode.path]);
		}
	}
	return pairs;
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

function placeTree(
	node: TreeNode,
	x: number,
	y: number,
	parentId: null | string,
	out: Node[],
	pathToId: Map<string, string>
): void {
	if (node.id !== '__root__') {
		if (node.children.length === 0) {
			out.push({
				data: { name: node.name, neurons: node.entries } satisfies NeuronsData,
				...(parentId ? { extent: 'parent' as const, parentId } : {}),
				id: node.id,
				position: { x, y },
				type: 'neuronGroup'
			});
			pathToId.set(node.path, node.id);
			return;
		}
		const size = computeSize(node);
		out.push({
			data: { name: node.name } satisfies GroupData,
			...(parentId ? { extent: 'parent' as const, parentId } : {}),
			height: size.height,
			id: node.id,
			position: { x, y },
			type: 'neuronGroupParent',
			width: size.width
		});
		pathToId.set(node.path, node.id);
	}

	let childY = y + GROUP_HEADER;
	if (node.id === '__root__') {
		let childX = x;
		for (const child of node.children) {
			const s = computeSize(child);
			placeTree(child, childX, y, null, out, pathToId);
			childX += s.width + VERTICAL_GAP + 40;
		}
		return;
	}
	for (const child of node.children) {
		const s = computeSize(child);
		placeTree(child, x + 20, childY, node.id, out, pathToId);
		childY += s.height + VERTICAL_GAP;
	}
}

function resolvePattern(
	node: TreeNode,
	segments: string[],
	bindings: Map<number, string>
): { bindings: Map<number, string>; node: TreeNode }[] {
	if (segments.length === 0) return [{ bindings, node }];
	const segment = segments[0];
	const results: { bindings: Map<number, string>; node: TreeNode }[] = [];
	const wildcard = wildcardNumber(segment);
	if (wildcard !== null) {
		const bound = bindings.get(wildcard);
		for (const child of node.children) {
			if (bound !== undefined && child.name !== bound) continue;
			const next = bound !== undefined ? bindings : new Map(bindings).set(wildcard, child.name);
			results.push(...resolvePattern(child, segments.slice(1), next));
		}
	} else {
		for (const child of node.children) {
			if (child.name === segment) {
				results.push(...resolvePattern(child, segments.slice(1), bindings));
			}
		}
	}
	return results;
}

function wildcardNumber(segment: string): null | number {
	const m = /^\[(\d+)\]$/.exec(segment);
	return m ? Number(m[1]) : null;
}
