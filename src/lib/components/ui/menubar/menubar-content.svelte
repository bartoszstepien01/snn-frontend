<script lang="ts">
	import type { ComponentProps } from 'svelte';

	import { Menubar as MenubarPrimitive } from 'bits-ui';

	import { cn, type WithoutChildrenOrChild } from '#lib/utils.js';

	import MenubarPortal from './menubar-portal.svelte';

	let {
		align = 'start',
		alignOffset = -4,
		class: className,
		portalProps,
		ref = $bindable(null),
		side = 'bottom',
		sideOffset = 8,
		...restProps
	}: MenubarPrimitive.ContentProps & {
		portalProps?: WithoutChildrenOrChild<ComponentProps<typeof MenubarPortal>>;
	} = $props();
</script>

<MenubarPortal {...portalProps}>
	<MenubarPrimitive.Content
		class={cn(
			'z-50 min-w-36 origin-(--bits-floating-transform-origin) overflow-hidden rounded-none bg-popover text-popover-foreground shadow-md ring-1 ring-foreground/10 duration-100 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95',
			className
		)}
		{align}
		{alignOffset}
		data-slot="menubar-content"
		{side}
		{sideOffset}
		bind:ref
		{...restProps}
	/>
</MenubarPortal>
