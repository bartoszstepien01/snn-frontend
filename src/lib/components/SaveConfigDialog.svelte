<script lang="ts">
	import { Button, buttonVariants } from '$lib/components/ui/button/index.js';
	import * as Dialog from '$lib/components/ui/dialog/index.js';
	import * as Field from '$lib/components/ui/field/index.js';
	import { Input } from '$lib/components/ui/input/index.js';
	import { Label } from '$lib/components/ui/label/index.js';
	import { saveState } from '$lib/config/save.svelte';
	import { NAME_MAX_LENGTH } from '$lib/snn/names';

	function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		void saveState.submitDialog();
	}
</script>

<Dialog.Root
	onOpenChange={(open) => {
		if (!open) saveState.cancelDialog();
	}}
	bind:open={saveState.dialogOpen}
>
	<Dialog.Content class="sm:max-w-sm">
		<form onsubmit={handleSubmit}>
			<Dialog.Header>
				<Dialog.Title>Save network</Dialog.Title>
				<Dialog.Description>
					Choose a name for this network. Saving also applies it to the simulation.
				</Dialog.Description>
			</Dialog.Header>
			<Field.Group>
				<Field.Field>
					<Label for="save-name">Name</Label>
					<Input
						id="save-name"
						autofocus
						maxlength={NAME_MAX_LENGTH}
						pattern="[A-Za-z0-9_-]+"
						placeholder="my-network"
						required
						bind:value={saveState.name}
					/>
					<Field.Description>Only letters, digits, _ and - are allowed.</Field.Description>
				</Field.Field>
				{#if saveState.error}
					<p
						class="border border-destructive/40 bg-destructive/10 p-2 text-xs whitespace-pre-wrap text-destructive"
					>
						{saveState.error}
					</p>
				{/if}
			</Field.Group>
			<Dialog.Footer>
				<Dialog.Close class={buttonVariants({ variant: 'outline' })} type="button">
					Cancel
				</Dialog.Close>
				<Button disabled={!saveState.canSubmit} type="submit">
					{saveState.busy ? 'Saving…' : 'Save'}
				</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>
