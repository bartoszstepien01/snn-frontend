<script lang="ts">
	import * as DropdownMenu from '$lib/components/ui/dropdown-menu';
	import * as Menubar from '$lib/components/ui/menubar/index';
	import * as Resizable from '$lib/components/ui/resizable/index.js';
	import BrainCircuit from '@lucide/svelte/icons/brain-circuit';
	import Cog from '@lucide/svelte/icons/cog';
	import Component from '@lucide/svelte/icons/component';
	import Eye from '@lucide/svelte/icons/eye';
	import MoonIcon from '@lucide/svelte/icons/moon';
	import SunIcon from '@lucide/svelte/icons/sun';
	import TrashIcon from '@lucide/svelte/icons/trash';
	import {
		Background,
		BackgroundVariant,
		type Connection,
		Controls,
		type Edge,
		MiniMap,
		type Node,
		SvelteFlow,
		useOnSelectionChange,
		useSvelteFlow
	} from '@xyflow/svelte';
	import '@xyflow/svelte/dist/style.css';
	import { mode, toggleMode } from 'mode-watcher';
	import { toast } from 'svelte-sonner';

	import InputNode from '#lib/components/nodes/Input.svelte';
	import NeuronGroupNode from '#lib/components/nodes/NeuronGroup.svelte';
	import NeuronGroupParentNode from '#lib/components/nodes/NeuronGroupParent.svelte';
	import OutputNode from '#lib/components/nodes/Output.svelte';
	import ConnectionProperties from '#lib/components/properties/Connection.svelte';
	import GroupProperties from '#lib/components/properties/Group.svelte';
	import InputProperties from '#lib/components/properties/Input.svelte';
	import NeuronsProperties from '#lib/components/properties/Neurons.svelte';
	import OutputProperties from '#lib/components/properties/Output.svelte';

	const nodeTypes = {
		inputNode: InputNode,
		neuronGroup: NeuronGroupNode,
		neuronGroupParent: NeuronGroupParentNode,
		outputNode: OutputNode
	};

	const propertiesTypes = {
		default: ConnectionProperties,
		inputNode: InputProperties,
		neuronGroup: NeuronsProperties,
		neuronGroupParent: GroupProperties,
		outputNode: OutputProperties
	};

	let selected: Edge | Node | null = $state.raw(null);

	useOnSelectionChange(({ edges, nodes }) => {
		selected = nodes[0] ?? edges[0] ?? null;
	});

	let SelectedProperties = $derived.by(() => {
		if (!selected) return null;

		const itemType = selected.type ?? 'default';

		if (itemType in propertiesTypes) {
			return propertiesTypes[itemType as keyof typeof propertiesTypes];
		}

		return null;
	});

	let nodes = $state.raw([
		{
			data: { label: 'Neural Cluster A' },
			height: 400,
			id: 'group-1',
			position: { x: 0, y: 0 },
			type: 'neuronGroupParent',
			width: 500
		},
		{
			data: { name: 'Inner Node 1' },
			extent: 'parent',
			id: 'inner-neuron-1',
			parentId: 'group-1',
			position: { x: 40, y: 60 },
			type: 'neuronGroup'
		},
		{
			data: { name: 'Inner Node 2' },
			extent: 'parent',
			id: 'inner-neuron-2',
			parentId: 'group-1',
			position: { x: 230, y: 60 },
			type: 'neuronGroup'
		},
		{
			data: {},
			id: '1',
			position: { x: 230, y: 60 },
			type: 'inputNode'
		},
		{
			data: {},
			id: '2',
			position: { x: 230, y: 60 },
			type: 'outputNode'
		}
	]);

	const { screenToFlowPosition } = useSvelteFlow();

	function addNode(type: string, clientX: number, clientY: number) {
		const position = screenToFlowPosition({ x: clientX, y: clientY });

		const newNode: Node = {
			data: {},
			id: `${type}-${Date.now()}`,
			position,
			selected: true,
			type
		};

		// deselect everything else so the new node is the selection
		nodes = [...nodes.map((n) => (n.selected ? { ...n, selected: false } : n)), newNode];
	}

	const isValidConnection = (connection: Connection | Edge): boolean => {
		const sourceNode = nodes.find((n) => n.id === connection.source);
		const targetNode = nodes.find((n) => n.id === connection.target);

		if (!sourceNode || !targetNode) {
			return false;
		}

		if (sourceNode.type === 'inputNode') {
			if (targetNode.type !== 'neuronGroup' && targetNode.type !== 'neuronGroupParent') {
				return false;
			}

			const outgoingEdges = edges.filter((edge) => edge.source === connection.source);
			if (outgoingEdges.length >= 1) {
				return false;
			}
		}

		if (targetNode.type === 'outputNode') {
			if (sourceNode.type !== 'neuronGroup' && sourceNode.type !== 'neuronGroupParent') {
				return false;
			}

			const incomingEdges = edges.filter((edge) => edge.target === connection.target);
			if (incomingEdges.length >= 1) {
				return false;
			}
		}

		return true;
	};

	let edges = $state.raw([{ id: 'e1-2', source: '1', target: '2' }]);

	let target = $state<
		{ id: string; type: 'edge' } | { id: string; type: 'node' } | { type: 'pane' }
	>({ type: 'pane' });

	let menuPosition = $state({ x: 0, y: 0 });
	let menuOpen = $state(false);

	const anchor = {
		getBoundingClientRect: () =>
			DOMRect.fromRect({ height: 0, width: 0, x: menuPosition.x, y: menuPosition.y })
	};

	function deleteNode(id?: string) {
		if (!id) return;
		nodes = nodes.filter((n) => n.id !== id);
		edges = edges.filter((e) => e.source !== id && e.target !== id);
	}

	function openContextMenu(event: MouseEvent) {
		event.preventDefault();

		menuPosition = {
			x: event.clientX,
			y: event.clientY
		};

		menuOpen = true;
	}
	const GROUP_PADDING = 40;
	const GROUP_HEADER = 40; // extra room at the top for the group's label

	type GroupResult = { id: string; ok: true } | { ok: false; reason: string };

	function getSize(n: Node) {
		return {
			height: n.height ?? n.measured?.height ?? n.initialHeight ?? 0,
			width: n.width ?? n.measured?.width ?? n.initialWidth ?? 0
		};
	}

	function groupSelectedNodes(label = 'New cluster'): GroupResult {
		const selected = nodes.filter((n) => n.selected);
		if (selected.length < 2) return { ok: false, reason: 'Select at least two nodes.' };

		// 1. type rule: all neuronGroup OR all neuronGroupParent
		const type = selected[0].type;
		if (type !== 'neuronGroup' && type !== 'neuronGroupParent')
			return { ok: false, reason: 'Only neuron groups can be grouped.' };
		if (!selected.every((n) => n.type === type))
			return { ok: false, reason: 'Selected nodes must all be of the same type.' };

		// 2. all selected nodes must live in the same coordinate space (same parent)
		const parentId = selected[0].parentId;
		if (!selected.every((n) => n.parentId === parentId))
			return { ok: false, reason: 'Selected nodes must share the same parent.' };

		const selectedIds = new Set(selected.map((n) => n.id));

		// 3. the new group is a neuronGroupParent, so it may only sit next to other
		//    neuronGroupParents inside the old parent (otherwise that parent gets mixed children)
		if (
			parentId &&
			nodes.some(
				(n) => n.parentId === parentId && !selectedIds.has(n.id) && n.type !== 'neuronGroupParent'
			)
		)
			return { ok: false, reason: 'The parent group would end up with mixed child types.' };

		// bounding box of the selection (same coordinate space, so no absolute-position math)
		let maxX = -Infinity,
			maxY = -Infinity,
			minX = Infinity,
			minY = Infinity;
		for (const n of selected) {
			const { height, width } = getSize(n);
			minX = Math.min(minX, n.position.x);
			minY = Math.min(minY, n.position.y);
			maxX = Math.max(maxX, n.position.x + width);
			maxY = Math.max(maxY, n.position.y + height);
		}

		const groupId = `group-${crypto.randomUUID()}`;
		const groupPos = { x: minX - GROUP_PADDING, y: minY - GROUP_PADDING - GROUP_HEADER };

		const group: Node = {
			data: { label },
			height: maxY - minY + GROUP_PADDING * 2 + GROUP_HEADER,
			id: groupId,
			position: groupPos,
			selected: true,
			type: 'neuronGroupParent',
			width: maxX - minX + GROUP_PADDING * 2,
			...(parentId && { parentId })
		};

		// reparent the children: positions become relative to the new group
		const next = nodes.map((n) =>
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

		// Svelte Flow requires parents to come before their children in the array.
		// Inserting at the first selected node's index also keeps it after its own parent.
		next.splice(
			nodes.findIndex((n) => selectedIds.has(n.id)),
			0,
			group
		);

		nodes = next;
		return { id: groupId, ok: true };
	}
</script>

<Menubar.Root>
	<Menubar.Menu>
		<Menubar.Trigger>File</Menubar.Trigger>
		<Menubar.Content>
			<Menubar.Group>
				<Menubar.Item onclick={toggleMode}>
					<SunIcon
						class="h-[1.2rem] w-[1.2rem] scale-100 rotate-0 transition-all! dark:scale-0 dark:-rotate-90"
					/>
					<MoonIcon
						class="absolute h-[1.2rem] w-[1.2rem] scale-0 rotate-90 transition-all! dark:scale-100 dark:rotate-0"
					/>
					Toggle mode
				</Menubar.Item>
				<Menubar.Item>
					New Tab <Menubar.Shortcut>⌘T</Menubar.Shortcut>
				</Menubar.Item>
				<Menubar.Item>
					New Window <Menubar.Shortcut>⌘N</Menubar.Shortcut>
				</Menubar.Item>
				<Menubar.Item disabled>New Incognito Window</Menubar.Item>
			</Menubar.Group>
			<Menubar.Separator />
			<Menubar.Group>
				<Menubar.Sub>
					<Menubar.SubTrigger>Share</Menubar.SubTrigger>
					<Menubar.SubContent>
						<Menubar.Group>
							<Menubar.Item>Email link</Menubar.Item>
							<Menubar.Item>Messages</Menubar.Item>
							<Menubar.Item>Notes</Menubar.Item>
						</Menubar.Group>
					</Menubar.SubContent>
				</Menubar.Sub>
			</Menubar.Group>
			<Menubar.Separator />
			<Menubar.Group>
				<Menubar.Item>
					Print... <Menubar.Shortcut>⌘P</Menubar.Shortcut>
				</Menubar.Item>
			</Menubar.Group>
		</Menubar.Content>
	</Menubar.Menu>
	<Menubar.Menu>
		<Menubar.Trigger>Edit</Menubar.Trigger>
		<Menubar.Content>
			<Menubar.Group>
				<Menubar.Item>
					Undo <Menubar.Shortcut>⌘Z</Menubar.Shortcut>
				</Menubar.Item>
				<Menubar.Item>
					Redo <Menubar.Shortcut>⇧⌘Z</Menubar.Shortcut>
				</Menubar.Item>
			</Menubar.Group>
			<Menubar.Separator />
			<Menubar.Group>
				<Menubar.Sub>
					<Menubar.SubTrigger>Find</Menubar.SubTrigger>
					<Menubar.SubContent>
						<Menubar.Group>
							<Menubar.Item>Search the web</Menubar.Item>
						</Menubar.Group>
						<Menubar.Separator />
						<Menubar.Group>
							<Menubar.Item>Find...</Menubar.Item>
							<Menubar.Item>Find Next</Menubar.Item>
							<Menubar.Item>Find Previous</Menubar.Item>
						</Menubar.Group>
					</Menubar.SubContent>
				</Menubar.Sub>
			</Menubar.Group>
			<Menubar.Separator />
			<Menubar.Group>
				<Menubar.Item>Cut</Menubar.Item>
				<Menubar.Item>Copy</Menubar.Item>
				<Menubar.Item>Paste</Menubar.Item>
			</Menubar.Group>
		</Menubar.Content>
	</Menubar.Menu>
	<Menubar.Menu>
		<Menubar.Trigger>View</Menubar.Trigger>
		<Menubar.Content class="w-44">
			<Menubar.Group>
				<Menubar.CheckboxItem>Bookmarks Bar</Menubar.CheckboxItem>
				<Menubar.CheckboxItem>Full URLs</Menubar.CheckboxItem>
			</Menubar.Group>
			<Menubar.Separator />
			<Menubar.Group>
				<Menubar.Item inset>
					Reload <Menubar.Shortcut>⌘R</Menubar.Shortcut>
				</Menubar.Item>
				<Menubar.Item disabled inset>
					Force Reload <Menubar.Shortcut>⇧⌘R</Menubar.Shortcut>
				</Menubar.Item>
			</Menubar.Group>
			<Menubar.Separator />
			<Menubar.Group>
				<Menubar.Item inset>Toggle Fullscreen</Menubar.Item>
			</Menubar.Group>
			<Menubar.Separator />
			<Menubar.Group>
				<Menubar.Item inset>Hide Sidebar</Menubar.Item>
			</Menubar.Group>
		</Menubar.Content>
	</Menubar.Menu>
	<Menubar.Menu>
		<Menubar.Trigger>Profiles</Menubar.Trigger>
		<Menubar.Content>
			<Menubar.RadioGroup>
				<Menubar.RadioItem value="andy">Andy</Menubar.RadioItem>
				<Menubar.RadioItem value="benoit">Benoit</Menubar.RadioItem>
				<Menubar.RadioItem value="Luis">Luis</Menubar.RadioItem>
			</Menubar.RadioGroup>
			<Menubar.Separator />
			<Menubar.Group>
				<Menubar.Item inset>Edit...</Menubar.Item>
			</Menubar.Group>
			<Menubar.Separator />
			<Menubar.Group>
				<Menubar.Item inset>Add Profile...</Menubar.Item>
			</Menubar.Group>
		</Menubar.Content>
	</Menubar.Menu>
</Menubar.Root>
<Resizable.PaneGroup direction="horizontal">
	<Resizable.Pane defaultSize={75}>
		<SvelteFlow
			colorMode={mode.current}
			fitView
			{isValidConnection}
			{nodeTypes}
			onedgecontextmenu={({ edge, event }) => {
				target = { id: edge.id, type: 'edge' };
				openContextMenu(event);
			}}
			onnodecontextmenu={({ event, node }) => {
				target = { id: node.id, type: 'node' };
				openContextMenu(event);
			}}
			onpanecontextmenu={({ event }) => {
				target = { type: 'pane' };
				openContextMenu(event);
			}}
			selectNodesOnDrag={false}
			bind:nodes
			bind:edges
		>
			<MiniMap />
			<Controls />
			<Background gap={12} size={1} variant={BackgroundVariant.Dots} />
		</SvelteFlow>
	</Resizable.Pane>
	<Resizable.Handle withHandle />
	<Resizable.Pane class="p-4" defaultSize={25}>
		{#if SelectedProperties && selected}
			<SelectedProperties id={selected.id} data={selected.data} />
		{:else}
			<p>Select a node to configure its properties.</p>
		{/if}
	</Resizable.Pane>
</Resizable.PaneGroup>

<DropdownMenu.Root bind:open={menuOpen}>
	<DropdownMenu.Content class="z-50 w-48" avoidCollisions={false} customAnchor={anchor}>
		{#if target.type === 'node'}
			<DropdownMenu.Item onSelect={() => deleteNode(target.id)} variant="destructive"
				><TrashIcon />Delete node</DropdownMenu.Item
			>
		{:else if target.type === 'edge'}
			<DropdownMenu.Item
				onSelect={() => (edges = edges.filter((e) => e.id !== target.id))}
				variant="destructive"
			>
				<TrashIcon />
				Delete edge
			</DropdownMenu.Item>
		{:else}
			<DropdownMenu.Group>
				<DropdownMenu.Label>Add</DropdownMenu.Label>
				<DropdownMenu.Item onSelect={() => addNode('neuronGroup', menuPosition.x, menuPosition.y)}>
					<BrainCircuit />
					Neurons
				</DropdownMenu.Item>
				<DropdownMenu.Item onSelect={() => addNode('inputNode', menuPosition.x, menuPosition.y)}>
					<Eye />
					Input
				</DropdownMenu.Item>
				<DropdownMenu.Item onSelect={() => addNode('outputNode', menuPosition.x, menuPosition.y)}>
					<Cog />
					Output
				</DropdownMenu.Item>
				<DropdownMenu.Item
					onSelect={() => {
						const res = groupSelectedNodes();
						if (!res.ok) toast.error(res.reason); // svelte-sonner, or however you show errors
					}}
				>
					<Component />
					Group
				</DropdownMenu.Item>
			</DropdownMenu.Group>
		{/if}
	</DropdownMenu.Content>
</DropdownMenu.Root>
