<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import Combobox from '$lib/components/Combobox.svelte';
	import { Button, buttonVariants } from '$lib/components/ui/button/index.js';
	import * as Card from '$lib/components/ui/card/index.js';
	import * as Dialog from '$lib/components/ui/dialog/index.js';
	import * as Field from '$lib/components/ui/field/index.js';
	import { Input } from '$lib/components/ui/input/index.js';
	import { Label } from '$lib/components/ui/label/index.js';
	import { activeBrain } from '$lib/config/active-brain.svelte';
	import { listConfigs, readConfig, saveConfig } from '$lib/simulation/api';
	import { isValidConfigName } from '$lib/snn/names';
	import { yamlEditor } from '$lib/yaml/editor-state.svelte';
	import FilePlusCorner from '@lucide/svelte/icons/file-plus-corner';
	import FolderOpen from '@lucide/svelte/icons/folder-open';
	import MoonIcon from '@lucide/svelte/icons/moon';
	import SunIcon from '@lucide/svelte/icons/sun';
	import { mode, toggleMode } from 'mode-watcher';
	import { toast } from 'svelte-sonner';

	let createOpen = $state(false);
	let openOpen = $state(false);
	let newName = $state('');
	let selectedName = $state('');
	let configs = $state<string[]>([]);
	let loadingConfigs = $state(false);
	let busy = $state(false);

	const canCreate = $derived(isValidConfigName(newName) && !busy);

	async function handleCreate(event: SubmitEvent) {
		event.preventDefault();
		if (!canCreate) return;
		busy = true;
		try {
			await saveConfig(newName, yamlEditor.exportText(), false);
			activeBrain.name = newName;
			createOpen = false;
			toast.success(`Network "${newName}" created`);
			await goto(resolve('/graph'));
		} catch (error) {
			toast.error(error instanceof Error ? error.message : 'Could not create network');
		} finally {
			busy = false;
		}
	}

	async function handleOpen(event: SubmitEvent) {
		event.preventDefault();
		if (!selectedName || busy) return;
		busy = true;
		try {
			const yaml = await readConfig(selectedName);
			if (!yamlEditor.apply(yaml)) {
				toast.error(yamlEditor.error ?? 'Could not parse network config');
				return;
			}
			activeBrain.name = selectedName;
			openOpen = false;
			toast.success(`Opened "${selectedName}"`);
			await goto(resolve('/graph'));
		} catch (error) {
			toast.error(error instanceof Error ? error.message : 'Could not open network');
		} finally {
			busy = false;
		}
	}

	async function loadConfigs() {
		loadingConfigs = true;
		try {
			configs = await listConfigs();
			if (!selectedName || !configs.includes(selectedName)) selectedName = configs[0] ?? '';
		} catch (error) {
			configs = [];
			toast.error(error instanceof Error ? error.message : 'Could not load networks');
		} finally {
			loadingConfigs = false;
		}
	}
</script>

<svelte:head>
	<title>Start — SynapStudio</title>
</svelte:head>

<div class="flex h-full items-center justify-center">
	<Card.Root class="w-4xl">
		<Card.Header class="ml-1">
			<Card.Title class="text-5xl">synapstudio</Card.Title>
			<Card.Description class="ml-1 text-base">Maciej Rozpędek, Bartosz Stępień</Card.Description>
			<Card.Action>
				<Button onclick={toggleMode} variant="outline">
					{#if mode.current === 'dark'}
						<SunIcon class="size-3.5" />
					{:else}
						<MoonIcon class="size-3.5" />
					{/if}
				</Button>
			</Card.Action>
		</Card.Header>
		<Card.Content class="grid h-96 grid-cols-2">
			<div>
				<p class="mb-1 ml-2 text-muted-foreground">Actions</p>
				<Dialog.Root bind:open={createOpen}>
					<Dialog.Trigger class={buttonVariants({ variant: 'ghost' })} type="button">
						<FilePlusCorner />
						New network
					</Dialog.Trigger>
					<Dialog.Content class="sm:max-w-sm">
						<form onsubmit={handleCreate}>
							<Dialog.Header>
								<Dialog.Title>New network</Dialog.Title>
								<Dialog.Description>Create a new network config</Dialog.Description>
							</Dialog.Header>
							<Field.Group>
								<Field.Field>
									<Label for="new-name">Name</Label>
									<Input
										id="new-name"
										name="name"
										placeholder="my-network"
										required
										bind:value={newName}
									/>
								</Field.Field>
							</Field.Group>
							<Dialog.Footer>
								<Dialog.Close class={buttonVariants({ variant: 'outline' })} type="button">
									Cancel
								</Dialog.Close>
								<Button disabled={!canCreate} type="submit">
									{busy ? 'Creating…' : 'Create network'}
								</Button>
							</Dialog.Footer>
						</form>
					</Dialog.Content>
				</Dialog.Root>
				<br />
				<Dialog.Root
					onOpenChange={(open) => {
						if (open) void loadConfigs();
					}}
					bind:open={openOpen}
				>
					<Dialog.Trigger class={buttonVariants({ variant: 'ghost' })} type="button">
						<FolderOpen />
						Open network
					</Dialog.Trigger>
					<Dialog.Content class="sm:max-w-sm">
						<form onsubmit={handleOpen}>
							<Dialog.Header>
								<Dialog.Title>Open network</Dialog.Title>
								<Dialog.Description>Choose which network to open</Dialog.Description>
							</Dialog.Header>
							<Field.Group>
								<Field.Field>
									<Label for="open-name">Network</Label>
									{#if loadingConfigs}
										<p class="text-sm text-muted-foreground">Loading…</p>
									{:else if configs.length === 0}
										<p class="text-sm text-muted-foreground">No networks available.</p>
									{:else}
										<Combobox
											models={configs}
											placeholder="Select network"
											bind:value={selectedName}
										/>
									{/if}
								</Field.Field>
							</Field.Group>
							<Dialog.Footer>
								<Dialog.Close class={buttonVariants({ variant: 'outline' })} type="button">
									Cancel
								</Dialog.Close>
								<Button disabled={!selectedName || busy} type="submit">
									{busy ? 'Opening…' : 'Open network'}
								</Button>
							</Dialog.Footer>
						</form>
					</Dialog.Content>
				</Dialog.Root>
			</div>
			<div>
				<p class="mb-1 text-muted-foreground">Recent</p>
				<p>No recent networks...</p>
			</div>
		</Card.Content>
	</Card.Root>
</div>
