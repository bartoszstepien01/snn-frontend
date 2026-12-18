<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { Button, buttonVariants } from '$lib/components/ui/button/index.js';
	import { saveState } from '$lib/config/save.svelte';
	import { cn } from '$lib/utils.js';
	import { yamlEditor } from '$lib/yaml/editor-state.svelte';
	import Brain from '@lucide/svelte/icons/brain';
	import ChartLine from '@lucide/svelte/icons/chart-line';
	import GraphPath from '@lucide/svelte/icons/graph-path';
	import LogOut from '@lucide/svelte/icons/log-out';
	import MoonIcon from '@lucide/svelte/icons/moon';
	import Save from '@lucide/svelte/icons/save';
	import SunIcon from '@lucide/svelte/icons/sun';
	import TextInitial from '@lucide/svelte/icons/text-initial';
	import { mode, toggleMode } from 'mode-watcher';
	import { toast } from 'svelte-sonner';

	const tabs = [
		{ href: '/graph', icon: GraphPath, label: 'Graph Editor' },
		{ href: '/text', icon: TextInitial, label: 'Text Editor' },
		{ href: '/simulation', icon: Brain, label: 'Simulation' },
		{ href: '/analysis', icon: ChartLine, label: 'Analysis' }
	] as const;

	const pathname = $derived(page.url.pathname);

	async function handleSave(exit: boolean) {
		// On the text editor, save the document itself; elsewhere export the graph.
		if (pathname === '/text') {
			if (yamlEditor.error || !yamlEditor.text.trim()) {
				toast.error(yamlEditor.error ?? 'There is nothing to save yet.');
				return;
			}
			await saveState.save(yamlEditor.text, { exit });
			return;
		}
		const redirectToTextOnError = pathname === '/graph' || pathname === '/';
		await saveState.save(yamlEditor.exportText(), { exit, redirectToTextOnError });
	}

	function isActive(href: string): boolean {
		if (href === '/') return pathname === '/';
		if (href === '/graph') return pathname === '/graph' || pathname === '/';
		return pathname === href || pathname.startsWith(`${href}/`);
	}
</script>

<header class="grid shrink-0 grid-cols-3 items-center gap-4 border-b px-6 py-3">
	<div class="flex items-center">
		<a class="text-sm font-semibold hover:text-primary" href={resolve('/start')}>synapstudio</a>
	</div>
	<nav class="flex justify-center gap-1" aria-label="Sections">
		{#each tabs as tab (tab.href)}
			{#if tab.href === '/analysis'}
				<Button
					class="text-muted-foreground"
					disabled
					title="Analysis is not implemented yet"
					variant="ghost"
				>
					<tab.icon />
					{tab.label}
				</Button>
			{:else}
				<a
					class={cn(
						buttonVariants({ variant: isActive(tab.href) ? 'secondary' : 'ghost' }),
						'aria-current:text-foreground'
					)}
					aria-current={isActive(tab.href) ? 'page' : undefined}
					href={resolve(tab.href)}
				>
					<tab.icon />
					{tab.label}
				</a>
			{/if}
		{/each}
	</nav>
	<div class="flex justify-end gap-2">
		<Button
			disabled={saveState.busy}
			onclick={() => handleSave(false)}
			title="Save the network and apply it to the simulation"
		>
			<Save />
			Save
		</Button>
		<Button
			disabled={saveState.busy}
			onclick={() => handleSave(true)}
			title="Save the network and return to the start screen"
			variant="outline"
		>
			<LogOut />
			Save &amp; Exit
		</Button>
		<Button onclick={toggleMode} title="Toggle theme mode" variant="outline">
			{#if mode.current === 'dark'}
				<SunIcon class="size-3.5" />
			{:else}
				<MoonIcon class="size-3.5" />
			{/if}
		</Button>
	</div>
</header>
