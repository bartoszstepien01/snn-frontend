<script lang="ts">
	import type { GroupData } from '$lib/snn/types';

	import * as Card from '$lib/components/ui/card/index.js';
	import { validateGroupData } from '$lib/snn/validation';
	import AlertCircle from '@lucide/svelte/icons/alert-circle';
	import { Handle, type NodeProps, NodeResizer, Position } from '@xyflow/svelte';

	let { data, selected }: NodeProps = $props();

	const d = $derived(data as Partial<GroupData>);
	const errors = $derived(validateGroupData(d));
	const hasErrors = $derived(errors.length > 0);
	const errorTooltip = $derived(errors.map((err) => err.message).join('\n'));
</script>

<NodeResizer
	handleClass="h-3 w-3 bg-background border-2 border-primary rounded-full shadow-sm"
	isVisible={selected}
	lineClass="border-primary"
	minHeight={250}
	minWidth={300}
/>

<div class="h-full w-full">
	<Card.Root
		class="relative flex h-full w-full flex-col border border-dashed bg-card/80 backdrop-blur-sm transition-all duration-200 {selected
			? hasErrors
				? 'border-destructive shadow-lg ring-2 ring-destructive/20'
				: 'border-primary shadow-lg ring-2 ring-primary/20'
			: hasErrors
				? 'border-destructive'
				: 'border-muted-foreground/40'}"
	>
		{#if hasErrors}
			<span
				class="absolute top-2 right-2 text-destructive"
				aria-label={errorTooltip}
				role="img"
				title={errorTooltip}
			>
				<AlertCircle class="size-4" />
			</span>
		{/if}
		<Card.Header class="pb-2">
			<div class="flex items-center justify-between pr-4">
				<Card.Title class="text-sm font-semibold text-card-foreground">
					{d.name || 'Unnamed'}
				</Card.Title>
			</div>
		</Card.Header>
	</Card.Root>
	<Handle class="rounded-none!" position={Position.Left} type="target" />
	<Handle class="rounded-none!" position={Position.Right} type="source" />
</div>
