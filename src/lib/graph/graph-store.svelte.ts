import type {
	ConnectionData,
	GroupData,
	InputData,
	NeuronEntry,
	NeuronsData,
	NeuronTypeParams,
	OutputData
} from '$lib/snn/types';
import type { Connection, Edge, Node } from '@xyflow/svelte';

import { neuronTypes, removeNeuronType } from '$lib/snn/settings.svelte';
import { toast } from 'svelte-sonner';

import { defaultConnectionData, defaultNodeData, type NodeKind } from './defaults';
import { descendantIdsOf, isGroupNode } from './tree';

const GROUP_PADDING = 40;
const GROUP_HEADER = 60;

export type PropertiesKind =
	'connection' | 'group' | 'input' | 'input-link' | 'neurons' | 'output' | 'output-link';

class GraphStore {
	edges = $state.raw<Edge[]>([
		{ id: 'e-input-1', source: 'input-1', target: 'inner-neuron-1' },
		{ id: 'e-output-1', source: 'inner-neuron-2', target: 'output-1' },
		{
			data: defaultConnectionData(),
			id: 'e-conn-1',
			source: 'inner-neuron-1',
			target: 'inner-neuron-2'
		}
	]);
	nodes = $state.raw<Node[]>([
		{
			data: { name: 'Cortex' } satisfies GroupData,
			height: 400,
			id: 'group-1',
			position: { x: 0, y: 0 },
			type: 'neuronGroupParent',
			width: 500
		},
		{
			data: { name: 'Layer1', neurons: [{ count: 80, type: 'RS' }] } satisfies NeuronsData,
			extent: 'parent',
			id: 'inner-neuron-1',
			parentId: 'group-1',
			position: { x: 60, y: 80 },
			type: 'neuronGroup'
		},
		{
			data: { name: 'Layer2', neurons: [{ count: 20, type: 'FS' }] } satisfies NeuronsData,
			extent: 'parent',
			id: 'inner-neuron-2',
			parentId: 'group-1',
			position: { x: 280, y: 80 },
			type: 'neuronGroup'
		},
		{
			data: {
				inputType: 'TONIC_NOISE',
				name: 'BackgroundDrive',
				targetType: 'all'
			} satisfies InputData,
			id: 'input-1',
			position: { x: -380, y: 40 },
			type: 'inputNode'
		},
		{
			data: {
				name: 'MotorControl',
				outputType: 'POPULATION_DRIVE',
				sourceType: 'all',
				speed: 0.5,
				turn_rate: 90
			} satisfies OutputData,
			id: 'output-1',
			position: { x: 560, y: 40 },
			type: 'outputNode'
		}
	]);

	selectedId = $state<null | string>(null);
	selectedIsEdge = $state(false);

	selected = $derived.by((): Edge | Node | null => {
		if (!this.selectedId) return null;
		const item = this.selectedIsEdge
			? this.edges.find((e) => e.id === this.selectedId)
			: this.nodes.find((n) => n.id === this.selectedId);
		return item ?? null;
	});

	propertiesKind = $derived.by((): null | PropertiesKind => {
		const s = this.selected;
		if (!s) return null;
		if (this.selectedIsEdge) {
			const sourceNode = this.nodeById((s as Edge).source);
			const targetNode = this.nodeById((s as Edge).target);
			if (sourceNode?.type === 'inputNode') return 'input-link';
			if (targetNode?.type === 'outputNode') return 'output-link';
			return 'connection';
		}
		switch (s.type) {
			case 'inputNode':
				return 'input';
			case 'neuronGroup':
				return 'neurons';
			case 'neuronGroupParent':
				return 'group';
			case 'outputNode':
				return 'output';
		}
		return null;
	});

	addNode(type: NodeKind, position: { x: number; y: number }) {
		const newNode: Node = {
			data: defaultNodeData(type),
			id: `${type}-${Date.now()}`,
			position,
			selected: true,
			type
		};

		this.nodes = [...this.nodes.map((n) => (n.selected ? { ...n, selected: false } : n)), newNode];
	}

	canGroupSelectedNodes(): boolean {
		return this.groupSelectionError() === null;
	}

	cascadeDeleteType(name: string) {
		removeNeuronType(name);
		this.nodes = this.nodes.map((n) => {
			if (n.type === 'neuronGroup') {
				const data = n.data as NeuronsData;
				if (data.neurons?.some((e: NeuronEntry) => e.type === name)) {
					return {
						...n,
						data: {
							...data,
							neurons: data.neurons.filter((e: NeuronEntry) => e.type !== name)
						}
					};
				}
			}
			if (n.type === 'inputNode') {
				const d = n.data as InputData;
				if (d.targetType === name) return { ...n, data: { ...d, targetType: 'all' } };
			}
			if (n.type === 'outputNode') {
				const d = n.data as OutputData;
				if (d.sourceType === name) return { ...n, data: { ...d, sourceType: 'all' } };
			}
			return n;
		});
		this.edges = this.edges.map((e) => {
			const d = e.data as ConnectionData | undefined;
			if (!d) return e;
			if (d.fromType !== name && d.toType !== name) return e;
			return {
				...e,
				data: {
					...d,
					fromType: d.fromType === name ? 'all' : d.fromType,
					toType: d.toType === name ? 'all' : d.toType
				}
			};
		});
		toast.warning(`Neuron type "${name}" removed: references cleared or set to "all".`);
	}

	cascadeRenameType(oldName: string, newName: string) {
		const entries = Object.entries(neuronTypes) as [string, NeuronTypeParams][];
		const renamed = entries.map(([k, v]): [string, NeuronTypeParams] =>
			k === oldName ? [newName, v] : [k, v]
		);
		for (const [k] of entries) delete neuronTypes[k];
		Object.assign(neuronTypes, Object.fromEntries(renamed));

		this.nodes = this.nodes.map((n) => {
			if (n.type === 'neuronGroup') {
				const data = n.data as NeuronsData;
				if (data.neurons?.some((e: NeuronEntry) => e.type === oldName)) {
					return {
						...n,
						data: {
							...data,
							neurons: data.neurons.map((e: NeuronEntry) =>
								e.type === oldName ? { ...e, type: newName } : e
							)
						}
					};
				}
			}
			if (n.type === 'inputNode') {
				const d = n.data as InputData;
				if (d.targetType === oldName) return { ...n, data: { ...d, targetType: newName } };
			}
			if (n.type === 'outputNode') {
				const d = n.data as OutputData;
				if (d.sourceType === oldName) return { ...n, data: { ...d, sourceType: newName } };
			}
			return n;
		});

		this.edges = this.edges.map((e) => {
			const d = e.data as ConnectionData | undefined;
			if (!d) return e;
			if (d.fromType !== oldName && d.toType !== oldName) return e;
			return {
				...e,
				data: {
					...d,
					fromType: d.fromType === oldName ? newName : d.fromType,
					toType: d.toType === oldName ? newName : d.toType
				}
			};
		});
	}

	clearSelection() {
		this.selectedId = null;
		this.selectedIsEdge = false;
	}

	deleteNode(id: string) {
		this.nodes = this.nodes.filter((n) => n.id !== id);
		this.edges = this.edges.filter((e) => e.source !== id && e.target !== id);
	}

	deleteNodeWithChildren(id: string) {
		const ids = descendantIdsOf(id, this.nodes);
		this.nodes = this.nodes.filter((n) => !ids.has(n.id));
		this.edges = this.edges.filter((e) => !ids.has(e.source) && !ids.has(e.target));
	}

	groupSelectedNodes(
		label = 'New group'
	): { id: string; ok: true } | { ok: false; reason: string } {
		const selectedNodes = this.nodes.filter((n) => n.selected);
		const error = this.groupSelectionError(selectedNodes);
		if (error) return { ok: false, reason: error };

		const selectedIds = new Set(selectedNodes.map((n) => n.id));
		const parentId = selectedNodes[0].parentId;

		let maxX = -Infinity,
			maxY = -Infinity,
			minX = Infinity,
			minY = Infinity;
		for (const n of selectedNodes) {
			const { height, width } = getSize(n);
			minX = Math.min(minX, n.position.x);
			minY = Math.min(minY, n.position.y);
			maxX = Math.max(maxX, n.position.x + width);
			maxY = Math.max(maxY, n.position.y + height);
		}

		const groupId = `group-${crypto.randomUUID()}`;
		const groupPos = { x: minX - GROUP_PADDING, y: minY - GROUP_PADDING - GROUP_HEADER };

		const group: Node = {
			data: { name: label } satisfies GroupData,
			height: maxY - minY + GROUP_PADDING * 2 + GROUP_HEADER,
			id: groupId,
			position: groupPos,
			selected: true,
			type: 'neuronGroupParent',
			width: maxX - minX + GROUP_PADDING * 2,
			...(parentId && { extent: 'parent' as const, parentId })
		};

		const next = this.nodes.map((n) =>
			selectedIds.has(n.id)
				? {
						...n,
						extent: 'parent' as const,
						parentId: groupId,
						position: { x: n.position.x - groupPos.x, y: n.position.y - groupPos.y },
						selected: false
					}
				: n
		);

		next.splice(
			this.nodes.findIndex((n) => selectedIds.has(n.id)),
			0,
			group
		);

		this.nodes = next;
		return { id: groupId, ok: true };
	}

	isValidConnection = (connection: Connection | Edge): boolean => {
		const sourceNode = this.nodeById(connection.source);
		const targetNode = this.nodeById(connection.target);

		if (!sourceNode || !targetNode) {
			return false;
		}

		if (sourceNode.type === 'inputNode') {
			const outgoingEdges = this.edges.filter((edge) => edge.source === connection.source);
			if (outgoingEdges.length >= 1) {
				return false;
			}
			return isGroupNode(targetNode);
		}

		if (targetNode.type === 'outputNode') {
			const incomingEdges = this.edges.filter((edge) => edge.target === connection.target);
			if (incomingEdges.length >= 1) {
				return false;
			}
			return isGroupNode(sourceNode);
		}

		return isGroupNode(sourceNode) && isGroupNode(targetNode);
	};

	nodeById(id: string): Node | undefined {
		return this.nodes.find((n) => n.id === id);
	}

	onBeforeConnect = (connection: Connection): Connection | Edge => {
		const sourceNode = this.nodeById(connection.source);
		const targetNode = this.nodeById(connection.target);
		const isNeuronConnection =
			sourceNode && targetNode && isGroupNode(sourceNode) && isGroupNode(targetNode);
		return {
			...connection,
			...(isNeuronConnection ? { data: defaultConnectionData() } : {}),
			id: `${isNeuronConnection ? 'connection' : 'edge'}-${crypto.randomUUID()}`,
			type: 'default'
		};
	};

	patchEdgeData(id: string, patch: Record<string, unknown>) {
		this.edges = this.edges.map((e) =>
			e.id === id ? { ...e, data: { ...((e.data ?? {}) as object), ...patch } } : e
		);
	}

	patchNodeData(id: string, patch: Record<string, unknown>) {
		this.nodes = this.nodes.map((n) =>
			n.id === id ? { ...n, data: { ...(n.data as object), ...patch } } : n
		);
	}

	patchSelectedProperties(patch: Record<string, unknown>) {
		if (!this.selectedId) return;
		if (this.selectedIsEdge) this.patchEdgeData(this.selectedId, patch);
		else this.patchNodeData(this.selectedId, patch);
	}

	removeChildFromGroup(childId: string, groupId: string) {
		const group = this.nodeById(groupId);
		const child = this.nodeById(childId);
		if (!group || !child) return;

		const grandparentId = group.parentId;
		const position = {
			x: group.position.x + child.position.x,
			y: group.position.y + child.position.y
		};

		this.nodes = this.nodes.map((n) =>
			n.id === childId
				? {
						...n,
						...(grandparentId
							? { extent: 'parent' as const, parentId: grandparentId }
							: { extent: undefined, parentId: undefined }),
						position
					}
				: n
		);

		this.shrinkGroupToChildren(groupId);
	}

	setSelection(selection: { edges: Edge[]; nodes: Node[] }) {
		if (selection.nodes[0]) {
			this.selectedId = selection.nodes[0].id;
			this.selectedIsEdge = false;
		} else if (selection.edges[0]) {
			this.selectedId = selection.edges[0].id;
			this.selectedIsEdge = true;
		} else {
			this.selectedId = null;
			this.selectedIsEdge = false;
		}
	}

	shrinkGroupToChildren(groupId: string) {
		const group = this.nodeById(groupId);
		if (!group) return;
		const children = this.nodes.filter((n) => n.parentId === groupId);
		if (children.length === 0) {
			this.deleteNode(groupId);
			return;
		}

		let maxX = -Infinity,
			maxY = -Infinity,
			minX = Infinity,
			minY = Infinity;
		for (const c of children) {
			const { height, width } = getSize(c);
			minX = Math.min(minX, c.position.x);
			minY = Math.min(minY, c.position.y);
			maxX = Math.max(maxX, c.position.x + width);
			maxY = Math.max(maxY, c.position.y + height);
		}

		const shiftX = minX - GROUP_PADDING;
		const shiftY = minY - GROUP_PADDING - GROUP_HEADER;

		this.nodes = this.nodes.map((n) => {
			if (n.id === groupId) {
				return {
					...n,
					height: maxY - minY + GROUP_PADDING * 2 + GROUP_HEADER,
					position: {
						x: n.position.x + shiftX,
						y: n.position.y + shiftY
					},
					width: maxX - minX + GROUP_PADDING * 2
				};
			}
			if (n.parentId === groupId) {
				return { ...n, position: { x: n.position.x - shiftX, y: n.position.y - shiftY } };
			}
			return n;
		});
	}

	ungroupNode(id: string) {
		const group = this.nodeById(id);
		if (!group) return;

		const grandparentId = group.parentId;
		const groupPos = group.position;

		this.nodes = this.nodes
			.filter((n) => n.id !== id)
			.map((n) =>
				n.parentId === id
					? {
							...n,
							...(grandparentId
								? { extent: 'parent' as const, parentId: grandparentId }
								: { extent: undefined, parentId: undefined }),
							position: {
								x: groupPos.x + n.position.x,
								y: groupPos.y + n.position.y
							}
						}
					: n
			);

		this.edges = this.edges.filter((e) => e.source !== id && e.target !== id);
	}

	private groupSelectionError(selectedNodes = this.nodes.filter((n) => n.selected)): null | string {
		if (selectedNodes.length < 2) return 'Select at least two nodes.';

		const type = selectedNodes[0].type;
		if (type !== 'neuronGroup' && type !== 'neuronGroupParent')
			return 'Only neuron groups can be grouped.';
		if (!selectedNodes.every((n) => n.type === type))
			return 'Selected nodes must all be of the same type.';

		const parentId = selectedNodes[0].parentId;
		if (!selectedNodes.every((n) => n.parentId === parentId))
			return 'Selected nodes must share the same parent.';

		return null;
	}
}

function getSize(n: Node) {
	return {
		height: n.height ?? n.measured?.height ?? n.initialHeight ?? 0,
		width: n.width ?? n.measured?.width ?? n.initialWidth ?? 0
	};
}

export const graph = new GraphStore();
