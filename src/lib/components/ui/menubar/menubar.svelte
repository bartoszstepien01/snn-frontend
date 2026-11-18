<script lang="ts">
	import { Menubar as MenubarPrimitive } from 'bits-ui';

	import { cn } from '#lib/utils.js';

	let {
		class: className,
		ref = $bindable(null),
		...restProps
	}: MenubarPrimitive.RootProps = $props();
</script>

<MenubarPrimitive.Root
	class={cn('flex h-8 items-center gap-0.5 rounded-none border p-1', className)}
	data-slot="menubar"
	bind:ref
	{...restProps}
/>
