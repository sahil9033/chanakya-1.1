import { defineCloudflareConfig } from '@opennextjs/cloudflare'

// `npm run build` is the OpenNext build (see package.json) so that Cloudflare's
// default "npm run build" build step produces the worker output.
//
// The adapter normally shells out to `npm run build` for the Next build, which
// would recurse back into itself — so point it at `next build` directly.
export default {
  ...defineCloudflareConfig({}),
  buildCommand: 'next build',
}
