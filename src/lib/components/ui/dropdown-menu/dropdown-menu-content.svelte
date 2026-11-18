<script lang="ts">
	import type { ComponentProps } from 'svelte';

	import { DropdownMenu as DropdownMenuPrimitive } from 'bits-ui';

	import { cn, type WithoutChildrenOrChild } from '#lib/utils.js';

	import DropdownMenuPortal from './dropdown-menu-portal.svelte';

	let {
		align = 'start',
		class: className,
		portalProps,
		ref = $bindable(null),
		sideOffset = 4,
		...restProps
	}: DropdownMenuPrimitive.ContentProps & {
		portalProps?: WithoutChildrenOrChild<ComponentProps<typeof DropdownMenuPortal>>;
	} = $props();
</script>

<DropdownMenuPortal {...portalProps}>
	<DropdownMenuPrimitive.Content
		class={cn(
			'z-50 max-h-(--bits-floating-available-height) w-(--bits-floating-anchor-width) min-w-32 origin-(--bits-floating-transform-origin) overflow-x-hidden overflow-y-auto rounded-none bg-popover text-popover-foreground shadow-md ring-1 ring-foreground/10 duration-100 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:overflow-hidden data-closed:fade-out-0 data-closed:zoom-out-95',
			className
		)}
		{align}
		data-slot="dropdown-menu-content"
		{sideOffset}
		bind:ref
		{...restProps}
	/>
</DropdownMenuPortal>
