<script lang="ts">
	import type { ComponentProps } from 'svelte';

	import { Menubar as MenubarPrimitive } from 'bits-ui';

	import { cn } from '#lib/utils.js';

	let {
		class: className,
		inset,
		ref = $bindable(null),
		...restProps
	}: ComponentProps<typeof MenubarPrimitive.GroupHeading> & {
		inset?: boolean;
	} = $props();
</script>

<MenubarPrimitive.GroupHeading
	class={cn('px-2 py-2 text-xs data-inset:pl-8', className)}
	data-inset={inset}
	data-slot="menubar-group-heading"
	bind:ref
	{...restProps}
/>
