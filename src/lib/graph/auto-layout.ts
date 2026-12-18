import type { Edge, Node } from '@xyflow/svelte';
import { graphlib, layout as dagreLayout } from '@dagrejs/dagre';

const NODE_GAP_X = 160;
const NODE_GAP_Y = 80;
const GROUP_PADDING = 40;
const GROUP_HEADER = 60;
const LEAF_WIDTH = 176;
const LEAF_HEIGHT = 96;
const IO_WIDTH = 192;
const IO_HEIGHT = 96;

type Point = { x: number; y: number };
type Bounds = Point & { height: number; width: number };

/** Use Dagre to arrange imported nodes in input, neuron, and output layers. */
export function layoutGraph(nodes: Node[], edges: Edge[]): { edges: Edge[]; nodes: Node[] } {
	const byId = new Map(nodes.map((node) => [node.id, node]));
	const children = new Map<string, Node[]>();
	for (const node of nodes) {
		if (node.parentId) children.set(node.parentId, [...(children.get(node.parentId) ?? []), node]);
	}

	const layoutNodes = nodes.filter(
		(node) => node.type === 'inputNode' || node.type === 'outputNode' || node.type === 'neuronGroup'
	);
	if (layoutNodes.length === 0) {
		return { edges: edges.map((edge) => ({ ...edge, type: 'default' })), nodes };
	}

	const dimensions = new Map<string, { height: number; width: number }>();
	const dagreGraph = new graphlib.Graph({ multigraph: true });
	dagreGraph.setDefaultEdgeLabel(() => ({}));
	dagreGraph.setGraph({
		edgesep: 32,
		marginx: 24,
		marginy: 24,
		nodesep: NODE_GAP_Y,
		rankdir: 'LR',
		ranksep: NODE_GAP_X
	});

	for (const node of layoutNodes) {
		const size =
			node.type === 'neuronGroup'
				? { height: LEAF_HEIGHT, width: LEAF_WIDTH }
				: { height: IO_HEIGHT, width: IO_WIDTH };
		dimensions.set(node.id, size);
		dagreGraph.setNode(node.id, size);
	}

	let layoutEdgeIndex = 0;
	function addLayoutEdge(source: string, target: string, name?: string) {
		if (source === target || !dagreGraph.hasNode(source) || !dagreGraph.hasNode(target)) return;
		const edgeName = name ?? `layout-${layoutEdgeIndex++}`;
		dagreGraph.setEdge(source, target, { weight: name ? 2 : 1 }, edgeName);
	}

	function neuronLeaves(id: string): string[] {
		const node = byId.get(id);
		if (!node) return [];
		if (node.type === 'neuronGroup') return [node.id];
		return (children.get(id) ?? []).flatMap((child) => neuronLeaves(child.id));
	}

	for (const edge of edges) {
		const source = byId.get(edge.source);
		const target = byId.get(edge.target);
		const sources = source?.type === 'neuronGroupParent' ? neuronLeaves(source.id) : [edge.source];
		const targets = target?.type === 'neuronGroupParent' ? neuronLeaves(target.id) : [edge.target];
		for (const sourceId of sources) {
			for (const targetId of targets) {
				addLayoutEdge(
					sourceId,
					targetId,
					sources.length === 1 && targets.length === 1 ? edge.id : undefined
				);
			}
		}
	}

	// Anchor the three node kinds into distinct left-to-right bands, including isolated nodes.
	const inputIds = layoutNodes.filter((node) => node.type === 'inputNode').map((node) => node.id);
	const neuronIds = layoutNodes
		.filter((node) => node.type === 'neuronGroup')
		.map((node) => node.id);
	const outputIds = layoutNodes.filter((node) => node.type === 'outputNode').map((node) => node.id);
	const sourceAnchor = '__synapstudio_layout_source__';
	const neuronAnchor = '__synapstudio_layout_neurons__';
	const outputAnchor = '__synapstudio_layout_outputs__';
	const sinkAnchor = '__synapstudio_layout_sink__';
	for (const id of [sourceAnchor, neuronAnchor, outputAnchor, sinkAnchor]) {
		dagreGraph.setNode(id, { height: 1, width: 1 });
	}
	if (inputIds.length) {
		for (const id of inputIds) addLayoutEdge(sourceAnchor, id);
		for (const id of inputIds) addLayoutEdge(id, neuronAnchor);
	} else {
		addLayoutEdge(sourceAnchor, neuronAnchor);
	}
	for (const id of neuronIds) addLayoutEdge(neuronAnchor, id);
	if (neuronIds.length) {
		for (const id of neuronIds) addLayoutEdge(id, outputAnchor);
	} else {
		addLayoutEdge(neuronAnchor, outputAnchor);
	}
	for (const id of outputIds) addLayoutEdge(outputAnchor, id);
	addLayoutEdge(outputIds.length ? outputIds[0] : outputAnchor, sinkAnchor);
	if (outputIds.length > 1) {
		for (const id of outputIds.slice(1)) addLayoutEdge(id, sinkAnchor);
	}

	dagreLayout(dagreGraph);

	const visibleNodes = layoutNodes.flatMap((node) => {
		const point = dagreGraph.node(node.id);
		const size = dimensions.get(node.id);
		return point && size ? [{ id: node.id, x: point.x, y: point.y, ...size }] : [];
	});
	const minY = Math.min(...visibleNodes.map(({ y, height }) => y - height / 2));
	const maxY = Math.max(...visibleNodes.map(({ y, height }) => y + height / 2));
	const centerY = (minY + maxY) / 2;
	const absoluteBounds = new Map<string, Bounds>();
	for (const { id, x, y, width, height } of visibleNodes) {
		absoluteBounds.set(id, { height, width, x: x - width / 2, y: y - height / 2 - centerY });
	}

	function parentBounds(id: string): Bounds | undefined {
		const childNodes = children.get(id) ?? [];
		const childBounds = childNodes.flatMap((child) => {
			const bounds =
				child.type === 'neuronGroupParent' ? parentBounds(child.id) : absoluteBounds.get(child.id);
			return bounds ? [bounds] : [];
		});
		if (childBounds.length === 0) return undefined;
		const minX = Math.min(...childBounds.map((bounds) => bounds.x));
		const minChildY = Math.min(...childBounds.map((bounds) => bounds.y));
		const maxX = Math.max(...childBounds.map((bounds) => bounds.x + bounds.width));
		const maxY = Math.max(...childBounds.map((bounds) => bounds.y + bounds.height));
		const bounds = {
			height: Math.max(250, maxY - minChildY + GROUP_PADDING * 2 + GROUP_HEADER),
			width: Math.max(300, maxX - minX + GROUP_PADDING * 2),
			x: minX - GROUP_PADDING,
			y: minChildY - GROUP_PADDING - GROUP_HEADER
		};
		absoluteBounds.set(id, bounds);
		return bounds;
	}
	for (const node of nodes) if (node.type === 'neuronGroupParent') parentBounds(node.id);

	return {
		edges: edges.map((edge) => ({ ...edge, type: 'default' })),
		nodes: nodes.map((node) => {
			const bounds = absoluteBounds.get(node.id);
			if (!bounds) return node;
			const parent = node.parentId ? absoluteBounds.get(node.parentId) : undefined;
			const position = {
				x: bounds.x - (parent?.x ?? 0),
				y: bounds.y - (parent?.y ?? 0)
			};
			return node.type === 'neuronGroupParent'
				? { ...node, height: bounds.height, position, width: bounds.width }
				: { ...node, position };
		})
	};
}
