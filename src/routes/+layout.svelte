<script lang="ts">
	import './layout.css';
	import { Toaster } from '$lib/components/ui/sonner/index.js';
	import { SvelteFlowProvider } from '@xyflow/svelte';
	import { ModeWatcher } from 'mode-watcher';

	import favicon from '#lib/assets/favicon.svg';

	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<link href={favicon} rel="icon" />
</svelte:head>

<Toaster />
<ModeWatcher />
<SvelteFlowProvider>
	{@render children()}
</SvelteFlowProvider>
