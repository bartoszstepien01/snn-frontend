<script lang="ts">
	import type { ComponentProps } from 'svelte';

	import { DropdownMenu as DropdownMenuPrimitive } from 'bits-ui';

	import { cn } from '#lib/utils.js';

	let {
		class: className,
		inset,
		ref = $bindable(null),
		...restProps
	}: ComponentProps<typeof DropdownMenuPrimitive.GroupHeading> & {
		inset?: boolean;
	} = $props();
</script>

<DropdownMenuPrimitive.GroupHeading
	class={cn('px-2 py-2 text-xs text-muted-foreground data-inset:pl-7', className)}
	data-inset={inset}
	data-slot="dropdown-menu-group-heading"
	bind:ref
	{...restProps}
/>
