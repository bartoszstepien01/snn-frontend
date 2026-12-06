<script lang="ts">
	import { Button } from '$lib/components/ui/button/index.js';
	import { saveState } from '$lib/config/save.svelte';
	import { serverDiagnostic } from '$lib/yaml/diagnostics';
	import { yamlEditor } from '$lib/yaml/editor-state.svelte';
	import AlignLeft from '@lucide/svelte/icons/align-left';
	import CircleAlert from '@lucide/svelte/icons/circle-alert';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import Copy from '@lucide/svelte/icons/copy';
	import Download from '@lucide/svelte/icons/download';
	import Save from '@lucide/svelte/icons/save';
	import X from '@lucide/svelte/icons/x';
	import { onDestroy, onMount } from 'svelte';
	import { toast } from 'svelte-sonner';
	import { parse, stringify } from 'yaml';

	import YamlEditor from '#lib/components/YamlEditor.svelte';

	const AUTO_APPLY_DELAY = 700;

	let applyTimer: null | ReturnType<typeof setTimeout> = null;

	const serverDiagnostics = $derived(saveState.error ? [serverDiagnostic(saveState.error)] : []);

	onMount(() => {
		yamlEditor.pullFromGraph();
	});

	function applyNow() {
		if (applyTimer) {
			clearTimeout(applyTimer);
			applyTimer = null;
		}
		yamlEditor.apply();
	}

	function copyYaml() {
		navigator.clipboard
			?.writeText(yamlEditor.text)
			.then(() => toast.success('YAML copied to clipboard'))
			.catch(() => toast.error('Could not copy to clipboard'));
	}

	function downloadYaml() {
		const blob = new Blob([yamlEditor.text], { type: 'text/yaml' });
		const url = URL.createObjectURL(blob);
		const a = document.createElement('a');
		a.href = url;
		a.download = 'SNNConfig.yaml';
		a.click();
		URL.revokeObjectURL(url);
	}

	function formatDocument() {
		try {
			const formatted = stringify(parse(yamlEditor.text), { aliasDuplicateObjects: false });
			yamlEditor.text = formatted;
			applyNow();
		} catch (error) {
			toast.error(error instanceof Error ? error.message : 'Could not format YAML');
		}
	}

	function handleChange(text: string) {
		yamlEditor.text = text;
		if (applyTimer) clearTimeout(applyTimer);
		applyTimer = setTimeout(() => {
			applyTimer = null;
			yamlEditor.apply();
		}, AUTO_APPLY_DELAY);
	}

	function save() {
		if (yamlEditor.error) {
			toast.error('Fix the YAML errors before saving.');
			return;
		}
		applyNow();
		void saveState.save(yamlEditor.text);
	}

	onDestroy(() => {
		if (!applyTimer) return;
		clearTimeout(applyTimer);
		yamlEditor.apply();
	});
</script>

<svelte:head>
	<title>Text Editor — SynapStudio</title>
</svelte:head>

<div class="flex h-full flex-col">
	<div class="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b px-4 py-2">
		<div class="flex flex-wrap items-center gap-1.5">
			<Button
				disabled={Boolean(yamlEditor.error) || saveState.busy}
				onclick={save}
				title="Save and apply this config to the simulation"
			>
				<Save />
				{saveState.busy ? 'Saving…' : 'Save'}
			</Button>
			<Button onclick={formatDocument} title="Format YAML" variant="ghost">
				<AlignLeft />
				Format
			</Button>
			<Button onclick={copyYaml} variant="ghost">
				<Copy />
				Copy
			</Button>
			<Button onclick={downloadYaml} variant="ghost">
				<Download />
				Download
			</Button>
		</div>

		<div class="flex items-center gap-1.5 text-[11px]">
			{#if yamlEditor.error}
				<CircleAlert class="size-3.5 shrink-0 text-destructive" />
				<span class="text-destructive">{yamlEditor.error}</span>
			{:else if yamlEditor.isDirty}
				<span class="text-amber-600 dark:text-amber-400">Pending sync…</span>
			{:else}
				<CircleCheck class="size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
				<span class="text-muted-foreground"> OK </span>
			{/if}
		</div>
	</div>

	{#if saveState.error}
		<div
			class="flex shrink-0 items-start justify-between gap-3 border-b border-destructive/40 bg-destructive/10 px-4 py-2 text-xs text-destructive"
			role="alert"
		>
			<div class="flex items-start gap-2">
				<CircleAlert class="mt-0.5 size-3.5 shrink-0" />
				<span class="whitespace-pre-wrap">{saveState.error}</span>
			</div>
			<button
				class="shrink-0 text-xs font-medium hover:underline"
				onclick={() => saveState.clearError()}
				type="button"
			>
				<X class="size-3.5" />
			</button>
		</div>
	{/if}

	<div class="min-h-0 flex-1 overflow-hidden">
		<YamlEditor onchange={handleChange} serverErrors={serverDiagnostics} value={yamlEditor.text} />
	</div>
</div>
