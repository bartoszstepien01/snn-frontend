<script lang="ts">
	import type { InputData } from '$lib/model/types';

	import * as Card from '$lib/components/ui/card/index.js';
	import Eye from '@lucide/svelte/icons/eye';
	import { Handle, type NodeProps, Position } from '@xyflow/svelte';

	let { data, selected }: NodeProps = $props();

	const d = $derived(data as Partial<InputData>);
</script>

<div>
	<Card.Root
		class="w-48 border bg-card/80 backdrop-blur-sm transition-all duration-200 {selected
			? 'border-primary shadow-lg ring-2 ring-primary/20'
			: 'border-muted-foreground/40'}"
	>
		<Card.Content class="flex gap-3">
			<div class="flex size-9 shrink-0 items-center justify-center bg-muted text-muted-foreground">
				<Eye />
			</div>
			<div class="min-w-0">
				<Card.Description>Input</Card.Description>
				<Card.Title class="truncate">{d.name ?? 'Unnamed'}</Card.Title>
				<Card.Description class="truncate">{d.inputType ?? 'No input type'}</Card.Description>
			</div>
		</Card.Content>
	</Card.Root>
	<Handle class="rounded-none!" position={Position.Right} type="source" />
</div>
