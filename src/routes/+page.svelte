<script lang="ts">
	import ModelSettingsDialog from '$lib/components/dialogs/ModelSettingsDialog.svelte';
	import NeuronTypesDialog from '$lib/components/dialogs/NeuronTypesDialog.svelte';
	import YamlDialog from '$lib/components/dialogs/YamlDialog.svelte';
	import * as DropdownMenu from '$lib/components/ui/dropdown-menu';
	import * as Menubar from '$lib/components/ui/menubar/index';
	import * as Resizable from '$lib/components/ui/resizable/index.js';
	import { graph } from '$lib/graph/graph-store.svelte';
	import { type ConfigIssue, deriveConfig, isGroupNode } from '$lib/model/config';
	import { parseYamlConfig } from '$lib/model/import-yaml';
	import { addNeuronType, neuronTypes } from '$lib/model/neuron-types.svelte';
	import { defaultConnectionData } from '$lib/model/node-defaults';
	import { configToYamlText } from '$lib/model/yaml-io';
	import { saveConfig } from '$lib/simulation/api';
	import BrainCircuit from '@lucide/svelte/icons/brain-circuit';
	import Cog from '@lucide/svelte/icons/cog';
	import Component from '@lucide/svelte/icons/component';
	import Eye from '@lucide/svelte/icons/eye';
	import '@xyflow/svelte/dist/style.css';
	import FileDown from '@lucide/svelte/icons/file-down';
	import FileUp from '@lucide/svelte/icons/file-up';
	import MoonIcon from '@lucide/svelte/icons/moon';
	import Play from '@lucide/svelte/icons/play';
	import SunIcon from '@lucide/svelte/icons/sun';
	import TrashIcon from '@lucide/svelte/icons/trash';
	import UngroupIcon from '@lucide/svelte/icons/ungroup';
	import {
		Background,
		BackgroundVariant,
		Controls,
		type DefaultEdgeOptions,
		MiniMap,
		SvelteFlow,
		useSvelteFlow
	} from '@xyflow/svelte';
	import { mode, toggleMode } from 'mode-watcher';
	import { toast } from 'svelte-sonner';

	import InputNode from '#lib/components/nodes/InputNode.svelte';
	import NeuronGroupNode from '#lib/components/nodes/NeuronGroupNode.svelte';
	import NeuronGroupParentNode from '#lib/components/nodes/NeuronGroupParentNode.svelte';
	import OutputNode from '#lib/components/nodes/OutputNode.svelte';
	import ConnectionProperties from '#lib/components/properties/Connection.svelte';
	import GroupProperties from '#lib/components/properties/Group.svelte';
	import InputProperties from '#lib/components/properties/Input.svelte';
	import LinkProperties from '#lib/components/properties/Link.svelte';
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

	const defaultEdgeOptions: DefaultEdgeOptions = {
		data: defaultConnectionData()
	};

	const { screenToFlowPosition } = useSvelteFlow();

	// CONTEXT MENU
	type ContextTarget =
		| { childId: string; parentId: string; type: 'group-child' }
		| { id: string; type: 'edge' }
		| { id: string; type: 'node' }
		| { type: 'pane' };

	let target = $state<ContextTarget>({ type: 'pane' });

	let menuPosition = $state({ x: 0, y: 0 });
	let menuOpen = $state(false);

	const anchor = {
		getBoundingClientRect: () =>
			DOMRect.fromRect({ height: 0, width: 0, x: menuPosition.x, y: menuPosition.y })
	};

	type MenuEvent = { clientX: number; clientY: number; preventDefault(): void };

	function openContextMenu(event: MenuEvent) {
		event.preventDefault();
		menuPosition = { x: event.clientX, y: event.clientY };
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

	// DIALOGS
	let dialogMode = $state<'export' | 'import' | 'modelSettings' | 'neuronTypes' | null>(null);
	let exportText = $state('');
	let exportIssues = $state<ConfigIssue[]>([]);

	function addNode(
		type: 'inputNode' | 'neuronGroup' | 'outputNode',
		clientX: number,
		clientY: number
	) {
		graph.addNode(type, screenToFlowPosition({ x: clientX, y: clientY }));
	}

	function importYaml(text: string) {
		const result = parseYamlConfig(text);
		if (!result.ok) {
			toast.error(result.error);
			return;
		}
		graph.nodes = result.nodes;
		graph.edges = result.edges;
		graph.clearSelection();
		dialogMode = null;
		toast.success('Configuration imported');
	}

	function openExport() {
		const { config, issues } = deriveConfig(graph.nodes, graph.edges, neuronTypes);
		exportIssues = issues;
		exportText = configToYamlText(config);
		dialogMode = 'export';
	}

	async function uploadConfig(name: string, text: string, overwrite: boolean) {
		try {
			await saveConfig(name, text, overwrite);
			toast.success(`Configuration "${name}" saved`);
		} catch (error) {
			toast.error(error instanceof Error ? error.message : 'Could not save configuration');
		}
	}
</script>

<Menubar.Root>
	<Menubar.Menu>
		<Menubar.Trigger>File</Menubar.Trigger>
		<Menubar.Content>
			<Menubar.Group>
				<Menubar.Item onclick={openExport}>
					<FileDown />
					Export YAML… <Menubar.Shortcut>⌘E</Menubar.Shortcut>
				</Menubar.Item>
				<Menubar.Item onclick={() => (dialogMode = 'import')}>
					<FileUp />
					Import YAML… <Menubar.Shortcut>⌘I</Menubar.Shortcut>
				</Menubar.Item>
				<Menubar.Separator />
				<Menubar.Item onclick={toggleMode}>
					{#if mode.current === 'dark'}
						<SunIcon class="size-4" />
					{:else}
						<MoonIcon class="size-4" />
					{/if}
					Toggle mode
				</Menubar.Item>
			</Menubar.Group>
		</Menubar.Content>
	</Menubar.Menu>
	<Menubar.Menu>
		<Menubar.Trigger>Model</Menubar.Trigger>
		<Menubar.Content>
			<Menubar.Group>
				<Menubar.Item onclick={() => (dialogMode = 'neuronTypes')}>
					<BrainCircuit />
					Neuron types…
				</Menubar.Item>
				<Menubar.Item onclick={() => (dialogMode = 'modelSettings')}>
					<Cog />
					Plasticity & reactions…
				</Menubar.Item>
			</Menubar.Group>
		</Menubar.Content>
	</Menubar.Menu>
	<Menubar.Menu>
		<Menubar.Trigger>Simulation</Menubar.Trigger>
		<Menubar.Content>
			<Menubar.Group>
				<Menubar.Item onclick={() => (window.location.href = '/simulation')}>
					<Play />
					Open Simulation…
				</Menubar.Item>
			</Menubar.Group>
		</Menubar.Content>
	</Menubar.Menu>
</Menubar.Root>
<Resizable.PaneGroup direction="horizontal">
	<Resizable.Pane defaultSize={75}>
		<SvelteFlow
			colorMode={mode.current}
			{defaultEdgeOptions}
			fitView
			isValidConnection={graph.isValidConnection}
			{nodeTypes}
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
	<Resizable.Pane class="p-4" defaultSize={25}>
		{@const kind = graph.propertiesKind}
		{#if kind && graph.selected}
			{@const Properties =
				kind === 'input-link' || kind === 'output-link'
					? LinkProperties
					: (propertiesComponents[kind] ?? ConnectionProperties)}
			<Properties
				id={graph.selected.id}
				data={graph.selected.data}
				onpatch={(_id, patch) => graph.patchSelectedProperties(patch)}
			/>
		{:else}
			<p>Select a node to configure its properties.</p>
		{/if}
	</Resizable.Pane>
</Resizable.PaneGroup>

<DropdownMenu.Root bind:open={menuOpen}>
	<DropdownMenu.Content class="z-50 w-56" avoidCollisions={false} customAnchor={anchor}>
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
			<DropdownMenu.Item onSelect={() => graph.removeChildFromGroup(childId, parentId)}>
				<UngroupIcon />
				Remove from group
			</DropdownMenu.Item>
			<DropdownMenu.Separator />
			<DropdownMenu.Item onSelect={() => graph.deleteNode(childId)} variant="destructive">
				<TrashIcon />
				Delete node
			</DropdownMenu.Item>
		{:else if target.type === 'node'}
			{@const nodeId = target.id}
			{@const node = graph.nodeById(nodeId)}
			{#if node && isGroupNode(node)}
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
			</DropdownMenu.Group>
			<DropdownMenu.Separator />
			<DropdownMenu.Group>
				<DropdownMenu.Label>Group</DropdownMenu.Label>
				<DropdownMenu.Item
					onSelect={() => {
						const res = graph.groupSelectedNodes();
						if (!res.ok) toast.error(res.reason);
					}}
				>
					<Component />
					Group selected nodes
				</DropdownMenu.Item>
			</DropdownMenu.Group>
		{/if}
	</DropdownMenu.Content>
</DropdownMenu.Root>

{#if dialogMode === 'export'}
	<YamlDialog
		issues={exportIssues}
		mode="export"
		onclose={() => (dialogMode = null)}
		onupload={uploadConfig}
		text={exportText}
	/>
{:else if dialogMode === 'import'}
	<YamlDialog mode="import" onclose={() => (dialogMode = null)} onimport={importYaml} text="" />
{:else if dialogMode === 'neuronTypes'}
	<NeuronTypesDialog
		onadd={(name) => {
			const ok = addNeuronType(name);
			if (!ok) toast.error(`Type "${name}" already exists.`);
			return ok;
		}}
		onclose={() => (dialogMode = null)}
		ondelete={(name) => graph.cascadeDeleteType(name)}
		onrename={(oldName, newName) => graph.cascadeRenameType(oldName, newName)}
	/>
{:else if dialogMode === 'modelSettings'}
	<ModelSettingsDialog onclose={() => (dialogMode = null)} />
{/if}
