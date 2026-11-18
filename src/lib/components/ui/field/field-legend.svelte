<script lang="ts">
	import type { HTMLAttributes } from 'svelte/elements';

	import { cn, type WithElementRef } from '#lib/utils.js';

	let {
		children,
		class: className,
		ref = $bindable(null),
		variant = 'legend',
		...restProps
	}: WithElementRef<HTMLAttributes<HTMLLegendElement>> & {
		variant?: 'label' | 'legend';
	} = $props();
</script>

<legend
	bind:this={ref}
	class={cn(
		'mb-2.5 font-medium data-[variant=label]:text-xs data-[variant=legend]:text-sm',
		className
	)}
	data-slot="field-legend"
	data-variant={variant}
	{...restProps}
>
	{@render children?.()}
</legend>
