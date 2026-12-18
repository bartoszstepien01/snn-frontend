import type { Edge, Node } from '@xyflow/svelte';

import { dotPathOf, isGroupNode, nameOf } from '$lib/graph/tree';

import type {
	ConfigIssue,
	ConnectionData,
	GroupData,
	InputData,
	NeuronsData,
	OutputData,
	ParamValidationError,
	PlasticityConfig,
	ReactionEntry,
	StrategyDef
} from './types';

import { DEFAULT_RULE_KIND, DEFAULT_WEIGHT_KIND, ruleDef, weightDef } from './connections';
import { validateNodeName } from './names';
import { validateParamList, validateParamValue } from './params';
import { network, plasticity, reactions, SEED_PARAM } from './settings.svelte';
import {
	inputStrategyDef,
	outputStrategyDef,
	plasticityRuleDef,
	reactionStrategyDef,
	strategiesState
} from './strategies.svelte';

export function validateConfig(
	nodes: Node[],
	edges: Edge[],
	neuronTypes: Record<string, Record<string, number>>
): ConfigIssue[] {
	const issues: ConfigIssue[] = [];

	if (!strategiesState.loaded) {
		issues.push({
			level: 'warning',
			message:
				'Strategy definitions have not been loaded from the backend; input, output, and reaction parameters could not be fully validated.'
		});
	}

	const groupNodes = nodes.filter(isGroupNode);
	const allNames = nodes.map((n) => nameOf(n)).filter(Boolean);
	const duplicateNames = allNames.filter((n, i) => allNames.indexOf(n) !== i);

	for (const group of groupNodes) {
		const data = group.data as GroupData & NeuronsData;
		for (const err of validateGroupData(data)) {
			issues.push({
				level: 'error',
				message: `Group "${nameOf(group) || group.id}": ${err.message}`
			});
		}
	}
	for (const name of new Set(duplicateNames)) {
		issues.push({
			level: 'error',
			message: `Duplicate name "${name}" — group, input and output names must be unique.`
		});
	}

	for (const n of nodes) {
		const data = n.data as InputData & OutputData;
		if (n.type === 'inputNode') {
			for (const err of validateInputData(data)) {
				issues.push({ level: 'error', message: `Input "${nameOf(n) || n.id}": ${err.message}` });
			}
			const wired = edges.some(
				(e) =>
					e.source === n.id && isGroupNode(nodes.find((t) => t.id === e.target) ?? ({} as Node))
			);
			if (!wired) {
				issues.push({
					level: 'error',
					message: `Input "${nameOf(n) || n.id}" is not connected to a neuron group.`
				});
			}
		}
		if (n.type === 'outputNode') {
			for (const err of validateOutputData(data)) {
				issues.push({ level: 'error', message: `Output "${nameOf(n) || n.id}": ${err.message}` });
			}
			const wired = edges.some(
				(e) =>
					e.target === n.id && isGroupNode(nodes.find((s) => s.id === e.source) ?? ({} as Node))
			);
			if (!wired) {
				issues.push({
					level: 'error',
					message: `Output "${nameOf(n) || n.id}" is not connected from a neuron group.`
				});
			}
		}
	}

	for (const edge of edges) {
		const source = nodes.find((n) => n.id === edge.source);
		const target = nodes.find((n) => n.id === edge.target);
		if (!source || !target || !isGroupNode(source) || !isGroupNode(target)) continue;
		for (const err of validateConnectionData((edge.data ?? {}) as Partial<ConnectionData>)) {
			issues.push({
				level: 'error',
				message: `Connection (${dotPathOf(source, nodes)} → ${dotPathOf(target, nodes)}): ${err.message}`
			});
		}
	}

	const seedError = validateParamValue(SEED_PARAM, network.seed);
	if (seedError) issues.push({ level: 'error', message: seedError });

	for (const err of validatePlasticity(plasticity)) {
		issues.push({ level: 'error', message: `Plasticity: ${err.message}` });
	}

	for (const reaction of reactions) {
		for (const err of validateReaction(reaction)) {
			issues.push({
				level: 'error',
				message: `Reaction "${reaction.name || reaction.reaction_type}": ${err.message}`
			});
		}
	}

	for (const group of groupNodes) {
		if (group.type !== 'neuronGroup') continue;
		const data = group.data as NeuronsData;
		for (const entry of data.neurons ?? []) {
			if (!neuronTypes[entry.type]) {
				issues.push({
					level: 'error',
					message: `Group "${data.name}" uses undefined neuron type "${entry.type}".`
				});
			}
		}
	}

	return issues;
}

export function validateConnectionData(data: Partial<ConnectionData>): ParamValidationError[] {
	const ruleKind = data.rule?.kind ?? DEFAULT_RULE_KIND;
	const weightKind = data.weight?.kind ?? DEFAULT_WEIGHT_KIND;

	return [
		...validateParamList(
			ruleDef(ruleKind).params,
			(data.rule ?? {}) as unknown as Record<string, unknown>
		),
		...validateParamList(
			weightDef(weightKind).params,
			(data.weight ?? {}) as unknown as Record<string, unknown>
		)
	];
}

export function validateGroupData(data: Partial<GroupData>): ParamValidationError[] {
	const nameError = validateNodeName(data.name);
	return nameError ? [{ key: 'name', message: nameError }] : [];
}

export function validateInputData(data: Partial<InputData>): ParamValidationError[] {
	const nameError = validateNodeName(data.name);
	return [
		...(nameError ? [{ key: 'name', message: nameError }] : []),
		...validateStrategyNode(
			'inputType',
			'Input type',
			data.inputType,
			inputStrategyDef,
			data as Record<string, unknown>
		)
	];
}

export function validateOutputData(data: Partial<OutputData>): ParamValidationError[] {
	const nameError = validateNodeName(data.name);
	return [
		...(nameError ? [{ key: 'name', message: nameError }] : []),
		...validateStrategyNode(
			'outputType',
			'Output type',
			data.outputType,
			outputStrategyDef,
			data as Record<string, unknown>
		)
	];
}

export function validatePlasticity(config: PlasticityConfig): ParamValidationError[] {
	return validateStrategyNode(
		'rule',
		'Plasticity rule',
		config.rule,
		plasticityRuleDef,
		config.params as Record<string, unknown>
	);
}

export function validateReaction(reaction: ReactionEntry): ParamValidationError[] {
	return validateStrategyNode(
		'reaction_type',
		'Reaction type',
		reaction.reaction_type,
		reactionStrategyDef,
		reaction.params as Record<string, unknown>
	);
}

function validateStrategyNode(
	typeKey: string,
	typeLabel: string,
	typeId: string | undefined,
	lookup: (id: string | undefined) => StrategyDef | undefined,
	paramsData: Record<string, unknown>
): ParamValidationError[] {
	if (!strategiesState.loaded) return [];
	if (!typeId) {
		return [{ key: typeKey, message: `${typeLabel} is required.` }];
	}
	const def = lookup(typeId);
	if (!def) {
		return [{ key: typeKey, message: `Unknown ${typeLabel.toLowerCase()} "${typeId}".` }];
	}
	return validateParamList(def.params, paramsData);
}
