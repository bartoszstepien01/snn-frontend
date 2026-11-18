<script lang="ts">
	import type { NeuronsData } from '$lib/model/types';

	import * as Card from '$lib/components/ui/card/index.js';
	import BrainCircuit from '@lucide/svelte/icons/brain-circuit';
	import { Handle, type NodeProps, Position } from '@xyflow/svelte';

	let { data, selected }: NodeProps = $props();

	const d = $derived(data as NeuronsData);
	const summary = $derived((d.neurons ?? []).map((e) => `${e.count}× ${e.type}`).join(', '));
</script>

<div>
	<Card.Root
		class="w-44 border bg-card/80 backdrop-blur-sm transition-all duration-200 {selected
			? 'border-primary shadow-lg ring-2 ring-primary/20'
			: 'border-muted-foreground/40'}"
	>
		<Card.Content class="flex gap-3">
			<div class="flex size-9 shrink-0 items-center justify-center bg-muted text-muted-foreground">
				<BrainCircuit />
			</div>
			<div class="min-w-0">
				<Card.Description>Neurons</Card.Description>
				<Card.Title class="truncate">{d.name}</Card.Title>
				<Card.Description class="truncate">{summary || 'No entries'}</Card.Description>
			</div>
		</Card.Content>
	</Card.Root>
	<Handle class="rounded-none!" position={Position.Left} type="target" />
	<Handle class="rounded-none!" position={Position.Right} type="source" />
</div>
