<script lang="ts">
	import './layout.css';
	import { page } from '$app/state';
	import AppHeader from '$lib/components/AppHeader.svelte';
	import SaveConfigDialog from '$lib/components/SaveConfigDialog.svelte';
	import { Toaster } from '$lib/components/ui/sonner/index.js';
	import { saveState } from '$lib/config/save.svelte';
	import { SvelteFlowProvider } from '@xyflow/svelte';
	import { ModeWatcher } from 'mode-watcher';
	import { untrack } from 'svelte';

	import favicon from '#lib/assets/favicon.svg';

	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	const showHeader = $derived(page.url.pathname !== '/start');

	// A save error only belongs to the page where it is shown (or its error redirect).
	$effect(() => {
		const pathname = page.url.pathname;
		untrack(() => {
			if (saveState.error && saveState.errorPath && pathname !== saveState.errorPath) {
				saveState.clearError();
			}
		});
	});
</script>

<svelte:head>
	<link href={favicon} rel="icon" />
</svelte:head>

<Toaster />
<SaveConfigDialog />
<ModeWatcher />
<SvelteFlowProvider>
	<div class="flex h-dvh w-full flex-col overflow-hidden">
		{#if showHeader}<AppHeader />{/if}
		<main class="min-h-0 flex-1 overflow-hidden">
			{@render children()}
		</main>
	</div>
</SvelteFlowProvider>
