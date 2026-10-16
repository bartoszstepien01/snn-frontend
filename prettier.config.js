/** @type {import("prettier").Config} */
const config = {
	overrides: [
		{
			files: '*.svelte',
			options: { parser: 'svelte', svelteSortOrder: 'options-scripts-markup-styles' }
		}
	],
	plugins: ['prettier-plugin-svelte', 'prettier-plugin-tailwindcss'],
	printWidth: 100,
	singleQuote: true,
	tailwindStylesheet: './src/routes/layout.css',
	trailingComma: 'none',
	useTabs: true
};

export default config;
