<script lang="ts">
	import Unplug from '@lucide/svelte/icons/unplug';
	import { type EdgeProps, useSvelteFlow } from '@xyflow/svelte';

	let { data, id }: EdgeProps = $props();

	let { updateEdge } = useSvelteFlow();
</script>

<div class="flex items-center gap-3">
	<div class="flex size-16 shrink-0 items-center justify-center bg-muted text-muted-foreground">
		<Unplug size={32} />
	</div>
	<div>
		<p class="text-muted-foreground">Properties</p>
		<p class="text-lg font-semibold">Connection</p>
	</div>
</div>
