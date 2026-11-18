<script lang="ts">
	import type { ComponentProps } from 'svelte';

	import { ContextMenu as ContextMenuPrimitive } from 'bits-ui';

	import { cn, type WithoutChildrenOrChild } from '#lib/utils.js';

	import ContextMenuPortal from './context-menu-portal.svelte';

	let {
		align = 'start',
		alignOffset = -3,
		class: className,
		portalProps,
		ref = $bindable(null),
		...restProps
	}: ContextMenuPrimitive.SubContentProps & {
		portalProps?: WithoutChildrenOrChild<ComponentProps<typeof ContextMenuPortal>>;
	} = $props();
</script>

<ContextMenuPortal {...portalProps}>
	<ContextMenuPrimitive.SubContent
		class={cn(
			'z-50 min-w-32 origin-(--bits-floating-transform-origin) overflow-hidden rounded-none border bg-popover text-popover-foreground shadow-lg duration-100 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95',
			className
		)}
		{align}
		{alignOffset}
		data-slot="context-menu-sub-content"
		bind:ref
		{...restProps}
	/>
</ContextMenuPortal>
