import { activeBrain } from '$lib/config/active-brain.svelte';
import { redirect } from '@sveltejs/kit';

export function load({ url }) {
	if (url.pathname !== '/start' && !activeBrain.name) {
		redirect(307, '/start');
	}
}
