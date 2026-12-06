import type { NeuronEntry } from '$lib/snn/types';

export interface TreeNode {
	children: TreeNode[];
	entries: NeuronEntry[];
	id: string;
	isLeaf: boolean;
	name: string;
	path: string;
}

export function hasWildcard(pattern: string): boolean {
	return pattern.split('.').some((segment) => wildcardNumber(segment) !== null);
}

export function matchGroupPairs(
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
