/**
 * Side-effect module: select the クルメル profile.
 *
 * `playwright.curumeru.config.ts` imports this before anything that reads `@config/env`, which makes
 * `env.ts` load `.env.curumeru` and use `playwright/.auth/curumeru.json`. Workers load the same
 * config, so they land on the same profile.
 */
process.env.E2E_PRODUCT = 'curumeru';
