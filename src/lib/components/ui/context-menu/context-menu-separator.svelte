<script lang="ts">
	import { ContextMenu as ContextMenuPrimitive } from 'bits-ui';

	import { cn } from '#lib/utils.js';

	let {
		class: className,
		ref = $bindable(null),
		...restProps
	}: ContextMenuPrimitive.SeparatorProps = $props();
</script>

<ContextMenuPrimitive.Separator
	class={cn('-mx-1 h-px bg-border', className)}
	data-slot="context-menu-separator"
	bind:ref
	{...restProps}
/>
