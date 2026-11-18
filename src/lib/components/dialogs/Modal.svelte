<script lang="ts">
	import X from '@lucide/svelte/icons/x';
	import { type Snippet } from 'svelte';

	let {
		children,
		description,
		onclose,
		title,
		width = 'max-w-xl'
	}: {
		children: Snippet;
		description?: string;
		onclose: () => void;
		title: string;
		width?: string;
	} = $props();
</script>

<div
	class="fixed inset-0 z-100 flex items-center justify-center bg-black/40 p-4"
	aria-modal="true"
	onclick={(e) => {
		if (e.currentTarget === e.target) onclose();
	}}
	onkeydown={(e) => {
		if (e.key === 'Escape') onclose();
	}}
	role="dialog"
	tabindex="-1"
>
	<div class="w-full {width} rounded-none border bg-background p-6 shadow-xl">
		<div class="mb-4 flex items-start justify-between">
			<div>
				<h2 class="text-lg font-semibold">{title}</h2>
				{#if description}
					<p class="text-sm text-muted-foreground">{description}</p>
				{/if}
			</div>
			<button
				class="text-muted-foreground hover:text-foreground"
				aria-label="Close"
				onclick={onclose}
				type="button"
			>
				<X />
			</button>
		</div>

		{@render children()}
	</div>
</div>
