<script lang="ts">
	import { Menubar as MenubarPrimitive } from 'bits-ui';

	import { cn } from '#lib/utils.js';

	let {
		class: className,
		ref = $bindable(null),
		...restProps
	}: MenubarPrimitive.SeparatorProps = $props();
</script>

<MenubarPrimitive.Separator
	class={cn('-mx-1 my-1 h-px bg-border', className)}
	data-slot="menubar-separator"
	bind:ref
	{...restProps}
/>
