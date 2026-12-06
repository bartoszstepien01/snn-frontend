import type { GroupData, NeuronsData } from '$lib/snn/types';
import type { Node } from '@xyflow/svelte';

import type { TreeNode } from './wildcards';

const VERTICAL_GAP = 40;
const GROUP_HEADER = 60;
const ROW_HEIGHT = 96;

export function computeSize(node: TreeNode): { height: number; width: number } {
	if (node.children.length === 0) {
		return { height: ROW_HEIGHT, width: 190 };
	}
	const childSizes = node.children.map(computeSize);
	const innerHeight = childSizes.reduce((a, s) => a + s.height + VERTICAL_GAP, 0);
	const width = Math.max(240, ...childSizes.map((s) => s.width + 40));
	return { height: innerHeight + GROUP_HEADER, width };
}

export function placeTree(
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
