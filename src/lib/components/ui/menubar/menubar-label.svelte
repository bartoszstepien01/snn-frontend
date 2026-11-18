<script lang="ts">
	import type { HTMLAttributes } from 'svelte/elements';

	import { type WithElementRef } from 'bits-ui';

	import { cn } from '#lib/utils.js';

	let {
		children,
		class: className,
		inset,
		ref = $bindable(null),
		...restProps
	}: WithElementRef<HTMLAttributes<HTMLElement>> & {
		inset?: boolean;
	} = $props();
</script>

<div
	bind:this={ref}
	class={cn('px-2 py-2 text-xs data-inset:pl-8', className)}
	data-inset={inset}
	data-slot="menubar-label"
	{...restProps}
>
	{@render children?.()}
</div>
