<script lang="ts">
	import * as DropdownMenu from '$lib/components/ui/dropdown-menu';
	import * as Resizable from '$lib/components/ui/resizable/index.js';
	import { graph } from '$lib/graph/graph-store.svelte';
	import { isGroupNode } from '$lib/graph/tree';
	import { loadStrategies, strategiesState } from '$lib/snn/strategies.svelte';
	import AlertCircle from '@lucide/svelte/icons/alert-circle';
	import BrainCircuit from '@lucide/svelte/icons/brain-circuit';
	import Cog from '@lucide/svelte/icons/cog';
	import Component from '@lucide/svelte/icons/component';
	import Eye from '@lucide/svelte/icons/eye';
	import '@xyflow/svelte/dist/style.css';
	import TrashIcon from '@lucide/svelte/icons/trash';
	import UngroupIcon from '@lucide/svelte/icons/ungroup';
	import {
		Background,
		BackgroundVariant,
		Controls,
		MiniMap,
		SvelteFlow,
		useSvelteFlow
	} from '@xyflow/svelte';
	import { mode } from 'mode-watcher';
	import { onMount } from 'svelte';
	import { toast } from 'svelte-sonner';

	import InputNode from '#lib/components/nodes/InputNode.svelte';
	import NeuronGroupNode from '#lib/components/nodes/NeuronGroupNode.svelte';
	import NeuronGroupParentNode from '#lib/components/nodes/NeuronGroupParentNode.svelte';
	import OutputNode from '#lib/components/nodes/OutputNode.svelte';
	import ConnectionProperties from '#lib/components/properties/Connection.svelte';
	import GroupProperties from '#lib/components/properties/Group.svelte';
	import InputProperties from '#lib/components/properties/Input.svelte';
	import LinkProperties from '#lib/components/properties/Link.svelte';
	import ModelProperties from '#lib/components/properties/Model.svelte';
	import NeuronsProperties from '#lib/components/properties/Neurons.svelte';
	import OutputProperties from '#lib/components/properties/Output.svelte';

	const nodeTypes = {
		inputNode: InputNode,
		neuronGroup: NeuronGroupNode,
		neuronGroupParent: NeuronGroupParentNode,
		outputNode: OutputNode
	};

	const propertiesComponents = {
		connection: ConnectionProperties,
		group: GroupProperties,
		input: InputProperties,
		neurons: NeuronsProperties,
		output: OutputProperties
	} as const;

	const { screenToFlowPosition } = useSvelteFlow();

	onMount(() => {
		void loadStrategies();
	});

	// CONTEXT MENU
	type ContextTarget =
		| { childId: string; parentId: string; type: 'group-child' }
		| { id: string; type: 'edge' }
		| { id: string; type: 'node' }
		| { type: 'pane' };

	let target = $state<ContextTarget>({ type: 'pane' });

	let menuPosition = $state({ x: 0, y: 0 });
	let menuOpen = $state(false);
	let menuId = $state(0);

	const anchor = {
		getBoundingClientRect: () =>
			DOMRect.fromRect({ height: 0, width: 0, x: menuPosition.x, y: menuPosition.y })
	};

	type MenuEvent = { clientX: number; clientY: number; preventDefault(): void };

	const canGroupSelection = $derived(menuOpen && graph.canGroupSelectedNodes());

	function addNode(
		type: 'inputNode' | 'neuronGroup' | 'outputNode',
		clientX: number,
		clientY: number
	) {
		graph.addNode(type, screenToFlowPosition({ x: clientX, y: clientY }));
	}

	function handleGroupSelected() {
		const res = graph.groupSelectedNodes();
		if (!res.ok) toast.error(res.reason);
	}

	function openContextMenu(event: MenuEvent) {
		event.preventDefault();
		menuPosition = { x: event.clientX, y: event.clientY };
		menuId += 1;
		menuOpen = true;
	}

	function openEdgeMenu(edgeId: string, event: MenuEvent) {
		target = { id: edgeId, type: 'edge' };
		openContextMenu(event);
	}

	function openGroupChildMenu(childId: string, parentId: string, event: MenuEvent) {
		target = { childId, parentId, type: 'group-child' };
		openContextMenu(event);
	}

	function openNodeMenu(nodeId: string, event: MenuEvent) {
		target = { id: nodeId, type: 'node' };
		openContextMenu(event);
	}

	function openPaneMenu(event: MenuEvent) {
		target = { type: 'pane' };
		openContextMenu(event);
	}
</script>

<svelte:head>
	<title>Graph Editor — SynapStudio</title>
</svelte:head>

<div class="flex h-full flex-col">
	{#if strategiesState.error && !strategiesState.loaded}
		<div
			class="flex items-center justify-between gap-3 border-b border-destructive/40 bg-destructive/10 px-4 py-2 text-xs text-destructive"
			role="alert"
		>
			<div class="flex items-center gap-2">
				<AlertCircle class="size-4 shrink-0" />
				<span>Could not load strategy schemas from backend: {strategiesState.error}</span>
			</div>
			<button
				class="shrink-0 rounded-none border border-destructive/40 bg-background px-2.5 py-1 text-xs font-medium text-foreground hover:bg-muted disabled:opacity-50"
				disabled={strategiesState.loading}
				onclick={() => loadStrategies(true)}
				type="button"
			>
				{strategiesState.loading ? 'Retrying…' : 'Retry'}
			</button>
		</div>
	{/if}
	<div class="min-h-0 flex-1">
		<Resizable.PaneGroup direction="horizontal">
			<Resizable.Pane defaultSize={75}>
				<SvelteFlow
					colorMode={mode.current}
					fitView
					isValidConnection={graph.isValidConnection}
					{nodeTypes}
					onbeforeconnect={graph.onBeforeConnect}
					onedgecontextmenu={({ edge, event }) => openEdgeMenu(edge.id, event)}
					onnodecontextmenu={({ event, node }) =>
						node.parentId && isGroupNode(node)
							? openGroupChildMenu(node.id, node.parentId, event)
							: openNodeMenu(node.id, event)}
					onpanecontextmenu={({ event }) => openPaneMenu(event)}
					onselectionchange={({ edges, nodes }) => graph.setSelection({ edges, nodes })}
					selectNodesOnDrag={false}
					bind:nodes={graph.nodes}
					bind:edges={graph.edges}
				>
					<MiniMap />
					<Controls />
					<Background gap={12} size={1} variant={BackgroundVariant.Dots} />
				</SvelteFlow>
			</Resizable.Pane>
			<Resizable.Handle withHandle />
			<Resizable.Pane class="overflow-y-auto! p-4" defaultSize={25}>
				{@const kind = graph.propertiesKind}
				{#if kind && graph.selected}
					{@const Properties =
						kind === 'input-link' || kind === 'output-link'
							? LinkProperties
							: (propertiesComponents[kind] ?? ConnectionProperties)}
					{#key graph.selected.id}
						<Properties
							id={graph.selected.id}
							data={graph.selected.data}
							onpatch={(_id, patch) => graph.patchSelectedProperties(patch)}
						/>
					{/key}
				{:else}
					<ModelProperties />
				{/if}
			</Resizable.Pane>
		</Resizable.PaneGroup>
	</div>
</div>

{#key menuId}
	<DropdownMenu.Root bind:open={menuOpen}>
		<DropdownMenu.Content
			class="z-50 w-56"
			avoidCollisions={false}
			customAnchor={anchor}
			oncontextmenu={(e) => e.preventDefault()}
			preventScroll={false}
		>
			{#if target.type === 'edge'}
				{@const edgeId = target.id}
				<DropdownMenu.Item
					onSelect={() => (graph.edges = graph.edges.filter((e) => e.id !== edgeId))}
					variant="destructive"
				>
					<TrashIcon />
					Delete connection
				</DropdownMenu.Item>
			{:else if target.type === 'group-child'}
				{@const childId = target.childId}
				{@const parentId = target.parentId}
				{@const node = graph.nodeById(childId)}
				{#if canGroupSelection}
					<DropdownMenu.Item onSelect={handleGroupSelected}>
						<Component />
						Group selected nodes
					</DropdownMenu.Item>
					<DropdownMenu.Separator />
				{/if}
				<DropdownMenu.Item onSelect={() => graph.removeChildFromGroup(childId, parentId)}>
					<UngroupIcon />
					Remove from group
				</DropdownMenu.Item>
				{#if node?.type === 'neuronGroupParent'}
					<DropdownMenu.Item onSelect={() => graph.ungroupNode(childId)}>
						<UngroupIcon />
						Ungroup (release children)
					</DropdownMenu.Item>
					<DropdownMenu.Separator />
					<DropdownMenu.Item
						onSelect={() => graph.deleteNodeWithChildren(childId)}
						variant="destructive"
					>
						<TrashIcon />
						Delete group with children
					</DropdownMenu.Item>
				{:else}
					<DropdownMenu.Separator />
					<DropdownMenu.Item onSelect={() => graph.deleteNode(childId)} variant="destructive">
						<TrashIcon />
						Delete node
					</DropdownMenu.Item>
				{/if}
			{:else if target.type === 'node'}
				{@const nodeId = target.id}
				{@const node = graph.nodeById(nodeId)}
				{#if canGroupSelection}
					<DropdownMenu.Item onSelect={handleGroupSelected}>
						<Component />
						Group selected nodes
					</DropdownMenu.Item>
					<DropdownMenu.Separator />
				{/if}
				{#if node?.type === 'neuronGroupParent'}
					<DropdownMenu.Item onSelect={() => graph.ungroupNode(nodeId)}>
						<UngroupIcon />
						Ungroup (release children)
					</DropdownMenu.Item>
					<DropdownMenu.Separator />
					<DropdownMenu.Item
						onSelect={() => graph.deleteNodeWithChildren(nodeId)}
						variant="destructive"
					>
						<TrashIcon />
						Delete group with children
					</DropdownMenu.Item>
				{:else}
					<DropdownMenu.Item onSelect={() => graph.deleteNode(nodeId)} variant="destructive">
						<TrashIcon />
						Delete node
					</DropdownMenu.Item>
				{/if}
			{:else}
				<DropdownMenu.Group>
					<DropdownMenu.Label>Add</DropdownMenu.Label>
					<DropdownMenu.Item
						onSelect={() => addNode('neuronGroup', menuPosition.x, menuPosition.y)}
					>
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
				</DropdownMenu.Group>
				{#if canGroupSelection}
					<DropdownMenu.Separator />
					<DropdownMenu.Group>
						<DropdownMenu.Label>Group</DropdownMenu.Label>
						<DropdownMenu.Item onSelect={handleGroupSelected}>
							<Component />
							Group selected nodes
						</DropdownMenu.Item>
					</DropdownMenu.Group>
				{/if}
			{/if}
		</DropdownMenu.Content>
	</DropdownMenu.Root>
{/key}
