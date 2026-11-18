<script lang="ts">
	import type { GroupData } from '$lib/model/types';

	import * as Card from '$lib/components/ui/card/index.js';
	import { Handle, type NodeProps, NodeResizer, Position } from '@xyflow/svelte';

	let { data, selected }: NodeProps = $props();

	const d = $derived(data as Partial<GroupData>);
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
		class="flex h-full w-full flex-col border border-dashed bg-card/80 backdrop-blur-sm transition-all duration-200 {selected
			? 'border-primary shadow-lg ring-2 ring-primary/20'
			: 'border-muted-foreground/40'}"
	>
		<Card.Header class="pb-2">
			<div class="flex items-center justify-between">
				<Card.Title class="text-sm font-semibold text-card-foreground">
					{d.name ?? data.label ?? 'Group'}
				</Card.Title>
			</div>
		</Card.Header>
	</Card.Root>
	<Handle class="rounded-none!" position={Position.Left} type="target" />
	<Handle class="rounded-none!" position={Position.Right} type="source" />
</div>
