import type {
	ConfigIssue,
	ConnectionData,
	InputData,
	NeuronsData,
	NeuronTypeParams,
	OutputData
} from '$lib/snn/types';
import type { Edge, Node } from '@xyflow/svelte';

import { defaultConnectionData, normalizeWeight } from '$lib/graph/defaults';
import { dotPathOf, isGroupNode, nameOf } from '$lib/graph/tree';
import { DEFAULT_RULE_KIND, ruleDef } from '$lib/snn/connections';
import { collectSetParams } from '$lib/snn/params';
import { network, plasticity, reactions } from '$lib/snn/settings.svelte';
import {
	defaultInputType,
	defaultOutputType,
	inputStrategyDef,
	outputStrategyDef
} from '$lib/snn/strategies.svelte';
import { validateConfig } from '$lib/snn/validation';
import { stringify } from 'yaml';

import type {
	SnnConfig,
	YamlConnection,
	YamlGroup,
	YamlInput,
	YamlOutput,
	YamlWeight
} from './types';

export function buildSnnConfig(
	nodes: Node[],
	edges: Edge[],
	neuronTypes: Record<string, NeuronTypeParams>
): SnnConfig {
	return {
		connections: buildConnections(nodes, edges),
		groups: buildGroups(nodes),
		inputs: buildInputs(nodes, edges),
		neuron_types: neuronTypes,
		outputs: buildOutputs(nodes, edges),
		plasticity: {
			params: { ...plasticity.params },
			rule: plasticity.rule
		},
		reactions: reactions.map((reaction) => ({
			name: reaction.name,
			params: { ...reaction.params },
			reaction_type: reaction.reaction_type
		})),
		seed: network.seed
	};
}

export function configToYamlText(config: SnnConfig): string {
	return stringify(config, { aliasDuplicateObjects: false });
}

export function exportYamlConfig(
	nodes: Node[],
	edges: Edge[],
	neuronTypes: Record<string, NeuronTypeParams>
): { config: SnnConfig; issues: ConfigIssue[]; text: string } {
	const config = buildSnnConfig(nodes, edges, neuronTypes);
	const issues = validateConfig(nodes, edges, neuronTypes);
	return { config, issues, text: configToYamlText(config) };
}

function buildConnections(nodes: Node[], edges: Edge[]): YamlConnection[] {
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
				ruleDef(ruleKind).params,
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

function buildGroups(nodes: Node[]): YamlGroup[] {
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

function buildInputs(nodes: Node[], edges: Edge[]): YamlInput[] {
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
			const inputType = data.inputType ?? defaultInputType();
			const def = inputStrategyDef(inputType);
			const params = def ? collectSetParams(def.params, data as Record<string, unknown>) : {};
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

function buildOutputs(nodes: Node[], edges: Edge[]): YamlOutput[] {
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
			const outputType = data.outputType ?? defaultOutputType();
			const def = outputStrategyDef(outputType);
			const params = def ? collectSetParams(def.params, data as Record<string, unknown>) : {};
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

function weightToYaml(weight: NonNullable<ConnectionData['weight']>): YamlWeight {
	const yaml: YamlWeight = {};
	if (weight.kind === 'fixed') yaml.fixed = weight.value;
	else if (weight.kind === 'uniform') yaml.uniform = { max: weight.max, min: weight.min };
	else if (weight.kind === 'normal') yaml.normal = { mean: weight.mean, std: weight.std };
	return yaml;
}
