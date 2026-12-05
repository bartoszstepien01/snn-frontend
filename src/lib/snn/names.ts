/** Names are used as YAML keys and group paths, so keep them to a safe charset. */

/** Config names may contain folders: name parts separated by "/". */
const CONFIG_NAME_PATTERN = /^[A-Za-z0-9_-]{1,64}(\/[A-Za-z0-9_-]{1,64})*$/;

export function isValidConfigName(value: string): boolean {
	return CONFIG_NAME_PATTERN.test(value);
}

/** Sanitize a name input both in the DOM and in the returned value. */
export function readNameInput(event: Event): string {
	const input = event.currentTarget as HTMLInputElement;
	const next = sanitizeName(input.value);
	if (input.value !== next) input.value = next;
	return next;
}

/** Drop every character that is not a letter, digit, underscore or hyphen. */
export function sanitizeName(value: string): string {
	return value.replace(/[^A-Za-z0-9_-]/g, '');
}
