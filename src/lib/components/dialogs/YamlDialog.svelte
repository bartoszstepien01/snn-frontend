<script lang="ts">
	import type { ConfigIssue } from '$lib/model/config';

	import { Input } from '$lib/components/ui/input/index';
	import { toast } from 'svelte-sonner';

	import Modal from './Modal.svelte';

	let {
		issues = [],
		mode,
		onclose,
		onimport,
		onupload,
		text
	}: {
		issues?: ConfigIssue[];
		mode: 'export' | 'import';
		onclose: () => void;
		/** export mode: pre-generated YAML; import mode: current textarea content */
		onimport?: (text: string) => void;
		onupload?: (name: string, text: string, overwrite: boolean) => Promise<void>;
		text: string;
	} = $props();

	let importText = $state('');
	let configName = $state('');
	let overwrite = $state(false);
	let uploading = $state(false);
	let fileInput = $state<HTMLInputElement | null>(null);

	const errors = $derived(issues.filter((i) => i.level === 'error'));
	const warnings = $derived(issues.filter((i) => i.level === 'warning'));

	function copyYaml() {
		navigator.clipboard
			?.writeText(text)
			.then(() => toast.success('YAML copied to clipboard'))
			.catch(() => toast.error('Could not copy to clipboard'));
	}

	function downloadYaml() {
		const blob = new Blob([text], { type: 'text/yaml' });
		const url = URL.createObjectURL(blob);
		const a = document.createElement('a');
		a.href = url;
		a.download = 'SNNConfig.yaml';
		a.click();
		URL.revokeObjectURL(url);
	}

	function readFile(files: FileList | undefined) {
		const file = files?.[0];
		if (!file) return;
		file.text().then((content) => (importText = content));
	}

	const canExport = $derived(errors.length === 0 && text.length > 0);
</script>

<Modal
	description={mode === 'export'
		? 'YAML generated from the current graph. Replace the loading config in the Java project with it to start a run of this network.'
		: 'Paste or load YAML. Import replaces the current canvas and neuron types.'}
	{onclose}
	title={mode === 'export' ? 'Export SNN configuration' : 'Import SNN configuration'}
>
	{#if mode === 'export'}
		{#if issues.length > 0}
			<div class="mb-4 space-y-1 rounded-none border p-3 text-sm">
				{#each errors as issue (issue.message)}
					<p class="text-destructive">✗ {issue.message}</p>
				{/each}
				{#each warnings as issue (issue.message)}
					<p class="text-amber-600 dark:text-amber-400">! {issue.message}</p>
				{/each}
			</div>
		{/if}
		<textarea
			class="h-96 w-full rounded-none border bg-muted/40 p-3 font-mono text-xs"
			readonly
			spellcheck="false"
			wrap="off">{text}</textarea
		>
		<div class="mt-4 flex justify-end gap-2">
			<button
				class="rounded-none border bg-secondary px-4 py-2 text-sm text-secondary-foreground hover:bg-secondary/90 disabled:cursor-not-allowed disabled:opacity-50"
				disabled={!canExport}
				onclick={copyYaml}
				type="button"
			>
				Copy
			</button>
			<button
				class="rounded-none bg-primary px-4 py-2 text-sm text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
				disabled={!canExport}
				onclick={downloadYaml}
				type="button"
			>
				Download SNNConfig.yaml
			</button>
		</div>
		<div class="mt-5 border-t pt-4">
			<p class="mb-3 text-sm font-medium">Save configuration to backend</p>
			<div class="flex flex-wrap items-center gap-3">
				<Input aria-label="Configuration name" bind:value={configName} maxlength={64} placeholder="Config name" />
				<label class="flex items-center gap-2 text-sm">
					<input type="checkbox" bind:checked={overwrite} /> Overwrite existing
				</label>
				<button
					class="rounded-none bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-50"
					disabled={!canExport || !/^[A-Za-z0-9_-]{1,64}$/.test(configName) || uploading}
					onclick={async () => {
						if (!onupload) return;
						uploading = true;
						try { await onupload(configName, text, overwrite); }
						finally { uploading = false; }
					}}
					type="button"
				>
					{uploading ? 'Saving…' : 'Save to backend'}
				</button>
			</div>
			<p class="mt-2 text-xs text-muted-foreground">Use 1–64 letters, numbers, underscores, or hyphens.</p>
		</div>
	{:else}
		<div class="mb-4 flex gap-2">
			<Input
				accept=".yaml,.yml,text/yaml"
				onchange={(e) => readFile(e.currentTarget.files ?? undefined)}
				type="file"
				bind:ref={fileInput}
			/>
			<button
				class="shrink-0 rounded-none border bg-secondary px-3 text-sm text-secondary-foreground hover:bg-secondary/90"
				onclick={() => fileInput?.click()}
				type="button"
			>
				Load file…
			</button>
		</div>
		<textarea
			class="h-96 w-full rounded-none border bg-muted/40 p-3 font-mono text-xs"
			placeholder="Paste the content of SNNConfig.yaml here…"
			spellcheck="false"
			wrap="off"
			bind:value={importText}></textarea>
		<div class="mt-4 flex justify-end gap-2">
			<button
				class="rounded-none border bg-secondary px-4 py-2 text-sm text-secondary-foreground hover:bg-secondary/90"
				onclick={onclose}
				type="button"
			>
				Cancel
			</button>
			<button
				class="rounded-none bg-primary px-4 py-2 text-sm text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
				disabled={importText.trim() === ''}
				onclick={() => importText.trim() !== '' && onimport?.(importText)}
				type="button"
			>
				Import &amp; replace canvas
			</button>
		</div>
	{/if}
</Modal>
