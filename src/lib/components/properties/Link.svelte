<script lang="ts">
	import * as Field from '$lib/components/ui/field/index';
	import Link2 from '@lucide/svelte/icons/link';

	let { data }: { data?: Record<string, unknown> } = $props();

	const d = $derived((data ?? {}) as { linkKind?: 'input-link' | 'output-link' });
	const isInput = $derived(d.linkKind === 'input-link');
</script>

<div class="flex items-center gap-3">
	<div class="flex size-16 shrink-0 items-center justify-center bg-muted text-muted-foreground">
		<Link2 size={32} />
	</div>
	<div>
		<p class="text-muted-foreground">Properties</p>
		<p class="text-lg font-semibold">{isInput ? 'Input link' : 'Output link'}</p>
	</div>
</div>

<Field.Group class="mt-4">
	<Field.Set>
		<p class="text-sm text-muted-foreground">
			{#if isInput}
				This edge feeds an input source into a neuron group. It has no options of its own —
				configure the input type and its params on the Input node at the start of this link.
			{:else}
				This edge carries a neuron group's activity to an output. It has no options of its own —
				configure the output type and its params on the Output node at the end of this link.
			{/if}
		</p>
		<Field.Description>Select the corresponding node to edit its properties.</Field.Description>
	</Field.Set>
</Field.Group>
