<script lang="ts">
	import { ContextMenu as ContextMenuPrimitive } from 'bits-ui';

	import { cn } from '#lib/utils.js';

	let {
		class: className,
		inset,
		ref = $bindable(null),
		...restProps
	}: ContextMenuPrimitive.GroupHeadingProps & {
		inset?: boolean;
	} = $props();
</script>

<ContextMenuPrimitive.GroupHeading
	class={cn('px-2 py-2 text-xs text-muted-foreground data-inset:pl-7', className)}
	data-inset={inset}
	data-slot="context-menu-group-heading"
	bind:ref
	{...restProps}
/>
