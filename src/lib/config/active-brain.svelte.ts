/**
 * Name of the brain config currently opened in the editor, if any. It is the
 * target for the PUT that syncs the graph into the simulation backend.
 */
export const activeBrain = $state<{ name: null | string }>({ name: null });
