import { defineConfig, envField } from 'astro/config';
import netlify from '@astrojs/netlify';

// Secrets are read at runtime on the server (never inlined into the bundle or sent to the browser).
const secret = () => envField.string({ context: 'server', access: 'secret', optional: true });

export default defineConfig({
  output: 'server',
  // Edge function emulation is off in dev: @netlify/edge-functions-dev passes `--allow-scripts`,
  // which current Deno releases reject for `deno eval`. Re-enable once that's fixed upstream.
  adapter: netlify({ devFeatures: { edgeFunctions: false } }),
  env: {
    schema: {
      ANTHROPIC_API_KEY: secret(),
      ANTHROPIC_MODEL: secret(),
      ANTHROPIC_MODEL_LIGHT: secret(),
      ANTHROPIC_BASE_URL: secret(),
      GITHUB_CLIENT_ID: secret(),
      GITHUB_CLIENT_SECRET: secret(),
      ALLOWED_GITHUB_USERS: secret(),
      SESSION_SECRET: secret(),
      DATABASE_URL: secret(),
    },
  },
});
