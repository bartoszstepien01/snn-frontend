/** Names are used as YAML keys and group paths, so keep them to a safe charset. */
export const NAME_MAX_LENGTH = 64;
export const NAME_PATTERN = /^[A-Za-z0-9_-]+$/;

export function isValidName(value: string): boolean {
	return value.length > 0 && value.length <= NAME_MAX_LENGTH && NAME_PATTERN.test(value);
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
