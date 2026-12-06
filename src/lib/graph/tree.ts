import type { GroupData, NeuronsData } from '$lib/snn/types';
import type { Node } from '@xyflow/svelte';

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

export function isGroupNode(node: Node): boolean {
	return node.type === 'neuronGroup' || node.type === 'neuronGroupParent';
}

export function nameOf(node: Node): string {
	const data = node.data as GroupData & NeuronsData;
	return data?.name ?? node.id;
}
