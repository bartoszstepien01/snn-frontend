import type { Edge, Node } from '@xyflow/svelte';

import type {
	ConnectionData,
	GroupData,
	InputData,
	NeuronsData,
	OutputData,
	SnnConfig,
	YamlConnection,
	YamlGroup,
	YamlInput,
	YamlOutput,
	YamlWeight
} from './types';

import { plasticity, reactions } from './config-sections.svelte';
import { defaultConnectionData, normalizeWeight } from './node-defaults';
import {
	collectSetParams,
	DEFAULT_INPUT_TYPE,
	DEFAULT_OUTPUT_TYPE,
	DEFAULT_RULE_KIND,
	inputTypeDef,
	outputTypeDef,
	ruleDef
} from './schema';

export type ConfigIssue = { level: 'error' | 'warning'; message: string };

export type GroupNodeInfo = {
	id: string;
	name: string;
	path: string;
};

export function buildConnections(nodes: Node[], edges: Edge[]): YamlConnection[] {
	return edges
		.filter((e) => {
			const source = nodes.find((n) => n.id === e.source);
			const target = nodes.find((n) => n.id === e.target);
			return isGroupNode(source ?? ({} as Node)) && isGroupNode(target ?? ({} as Node));
		})
		.map((e) => {
			const source = nodes.find((n) => n.id === e.source);
			const target = nodes.find((n) => n.id === e.target);
			const data = e.data as ConnectionData;
			const fallback = defaultConnectionData();
			const rule = data.rule ?? fallback.rule;
			const ruleKind = rule.kind ?? DEFAULT_RULE_KIND;
			const ruleParams = collectSetParams(
				ruleDef(ruleKind),
				rule as unknown as Record<string, unknown>
			);
			const yamlRule: YamlConnection['rule'] = {
				allow_autapses: rule.allowAutapses ?? false,
				type: ruleKind
			};
			for (const [key, value] of Object.entries(ruleParams)) {
				(yamlRule as Record<string, unknown>)[key] = value;
			}

			return {
				exclude_self: data.excludeSelf || undefined,
				from: dotPathOf(source!, nodes),
				from_type: data.fromType ?? 'all',
				rule: yamlRule,
				to: dotPathOf(target!, nodes),
				to_type: data.toType ?? 'all',
				weight: weightToYaml(normalizeWeight(data.weight))
			} satisfies YamlConnection;
		});
}

export function buildGroups(nodes: Node[]): YamlGroup[] {
	const groupNodes = nodes.filter(isGroupNode);

	function toYamlGroup(node: Node): YamlGroup {
		const children = groupNodes.filter((n) => n.parentId === node.id);
		const group: YamlGroup = { name: nameOf(node) };
		if (node.type === 'neuronGroup') {
			const data = node.data as NeuronsData;
			group.neurons = (data.neurons ?? []).map((e) => ({
				count: e.count,
				type: e.type
			}));
		} else if (children.length > 0) {
			group.subgroups = children.map(toYamlGroup);
		}
		return group;
	}

	return groupNodes
		.filter(
			(n) =>
				!n.parentId ||
				(() => {
					const parent = nodes.find((p) => p.id === n.parentId);
					return !parent || !isGroupNode(parent);
				})()
		)
		.map(toYamlGroup);
}

export function buildInputs(nodes: Node[], edges: Edge[]): YamlInput[] {
	return nodes
		.filter((n) => n.type === 'inputNode')
		.flatMap((n) => {
			const edge = edges.find(
				(e) =>
					e.source === n.id && isGroupNode(nodes.find((t) => t.id === e.target) ?? ({} as Node))
			);
			if (!edge) return [];
			const target = nodes.find((t) => t.id === edge.target);
			if (!target) return [];
			const data = n.data as InputData;
			const inputType = data.inputType ?? DEFAULT_INPUT_TYPE;
			const params = collectSetParams(inputTypeDef(inputType), data as Record<string, unknown>);
			return [
				{
					input_type: inputType,
					name: data.name,
					params,
					target_group: dotPathOf(target, nodes),
					target_type: data.targetType ?? 'all'
				} satisfies YamlInput
			];
		});
}
export function buildOutputs(nodes: Node[], edges: Edge[]): YamlOutput[] {
	return nodes
		.filter((n) => n.type === 'outputNode')
		.flatMap((n) => {
			const edge = edges.find(
				(e) =>
					e.target === n.id && isGroupNode(nodes.find((s) => s.id === e.source) ?? ({} as Node))
			);
			if (!edge) return [];
			const source = nodes.find((s) => s.id === edge.source);
			if (!source) return [];
			const data = n.data as OutputData;
			const outputType = data.outputType ?? DEFAULT_OUTPUT_TYPE;
			const params = collectSetParams(outputTypeDef(outputType), data as Record<string, unknown>);
			return [
				{
					name: data.name,
					output_type: outputType,
					params,
					source_group: dotPathOf(source, nodes),
					source_type: data.sourceType ?? 'all'
				} satisfies YamlOutput
			];
		});
}

export function collectGroupNodes(nodes: Node[]): GroupNodeInfo[] {
	return nodes
		.filter(isGroupNode)
		.map((node) => ({ id: node.id, name: nameOf(node), path: dotPathOf(node, nodes) }));
}

export function deriveConfig(
	nodes: Node[],
	edges: Edge[],
	neuronTypes: Record<string, Record<string, number>>
): { config: SnnConfig; issues: ConfigIssue[] } {
	const issues: ConfigIssue[] = [];

	const groupNodes = nodes.filter(isGroupNode);
	const allNames = nodes.map((n) => nameOf(n)).filter(Boolean);
	const duplicateNames = allNames.filter((n, i) => allNames.indexOf(n) !== i);

	for (const group of groupNodes) {
		const data = group.data as GroupData & NeuronsData;
		if (!data.name) issues.push({ level: 'error', message: `Group node ${group.id} has no name.` });
	}
	for (const name of new Set(duplicateNames)) {
		issues.push({
			level: 'error',
			message: `Duplicate name "${name}" — group, input and output names must be unique.`
		});
	}
	for (const n of nodes) {
		const data = n.data as InputData & OutputData;
		if (n.type === 'inputNode' && !data.name)
			issues.push({ level: 'error', message: `Input node ${n.id} has no name.` });
		if (n.type === 'outputNode' && !data.name)
			issues.push({ level: 'error', message: `Output node ${n.id} has no name.` });
	}

	for (const node of nodes) {
		if (node.type === 'inputNode') {
			const wired = edges.some(
				(e) =>
					e.source === node.id && isGroupNode(nodes.find((t) => t.id === e.target) ?? ({} as Node))
			);
			if (!wired)
				issues.push({
					level: 'error',
					message: `Input "${nameOf(node)}" is not connected to a neuron group.`
				});
		}
		if (node.type === 'outputNode') {
			const wired = edges.some(
				(e) =>
					e.target === node.id && isGroupNode(nodes.find((s) => s.id === e.source) ?? ({} as Node))
			);
			if (!wired)
				issues.push({
					level: 'error',
					message: `Output "${nameOf(node)}" is not connected from a neuron group.`
				});
		}
	}

	for (const group of groupNodes) {
		const data = group.data as NeuronsData;
		if (group.type === 'neuronGroup') {
			for (const entry of data.neurons ?? []) {
				if (!neuronTypes[entry.type])
					issues.push({
						level: 'error',
						message: `Group "${data.name}" uses undefined neuron type "${entry.type}".`
					});
			}
		}
	}

	const config: SnnConfig = {
		connections: buildConnections(nodes, edges),
		groups: buildGroups(nodes),
		inputs: buildInputs(nodes, edges),
		neuron_types: neuronTypes as SnnConfig['neuron_types'],
		outputs: buildOutputs(nodes, edges),
		plasticity: {
			dopamine: { ...plasticity.dopamine },
			stdp: { ...plasticity.stdp }
		},
		reactions: reactions.map((reaction) => ({
			name: reaction.name,
			params: { ...reaction.params },
			reaction_type: reaction.reaction_type
		}))
	};

	return { config, issues };
}

export function descendantIdsOf(nodeId: string, nodes: Node[]): Set<string> {
	const result = new Set<string>([nodeId]);
	let grew = true;
	while (grew) {
		grew = false;
		for (const n of nodes) {
			if (n.parentId && result.has(n.parentId) && !result.has(n.id)) {
				result.add(n.id);
				grew = true;
			}
		}
	}
	return result;
}

export function dotPathOf(node: Node, nodes: Node[]): string {
	const segments: string[] = [];
	let current: Node | undefined = node;
	while (current) {
		segments.unshift(nameOf(current));
		current = nodes.find((n) => n.id === current?.parentId);
	}
	return segments.join('.');
}

export function findGroupByPath(nodes: Node[], path: string): Node | undefined {
	return nodes.find((n) => isGroupNode(n) && dotPathOf(n, nodes) === path);
}

export function isGroupNode(node: Node): boolean {
	return node.type === 'neuronGroup' || node.type === 'neuronGroupParent';
}

function nameOf(node: Node): string {
	const data = node.data as GroupData & NeuronsData;
	return data?.name ?? node.id;
}

function weightToYaml(weight: NonNullable<ConnectionData['weight']>): YamlWeight {
	const yaml: YamlWeight = {};
	if (weight.kind === 'fixed') yaml.fixed = weight.value;
	else if (weight.kind === 'uniform') yaml.uniform = { max: weight.max, min: weight.min };
	else if (weight.kind === 'normal') yaml.normal = { mean: weight.mean, std: weight.std };
	return yaml;
}
