<script lang="ts">
	import type { OutputData } from '$lib/model/types';

	import * as Card from '$lib/components/ui/card/index.js';
	import Cog from '@lucide/svelte/icons/cog';
	import { Handle, type NodeProps, Position } from '@xyflow/svelte';

	let { data, selected }: NodeProps = $props();

	const d = $derived(data as Partial<OutputData>);
</script>

<div>
	<Card.Root
		class="w-48 border bg-card/80 backdrop-blur-sm transition-all duration-200 {selected
			? 'border-primary shadow-lg ring-2 ring-primary/20'
			: 'border-muted-foreground/40'}"
	>
		<Card.Content class="flex gap-3">
			<div class="flex size-9 shrink-0 items-center justify-center bg-muted text-muted-foreground">
				<Cog />
			</div>
			<div class="min-w-0">
				<Card.Description>Output</Card.Description>
				<Card.Title class="truncate">{d.name ?? 'Unnamed'}</Card.Title>
				<Card.Description class="truncate">{d.outputType ?? 'No output type'}</Card.Description>
			</div>
		</Card.Content>
	</Card.Root>
	<Handle class="rounded-none!" position={Position.Left} type="target" />
</div>
