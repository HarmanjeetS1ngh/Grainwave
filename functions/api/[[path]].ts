// Cloudflare Pages runs this for /api/*. It hands the request to the same code `wrangler dev` uses.
import worker from '../../worker';

export const onRequest = ({ request, env }: { request: Request; env: Parameters<typeof worker.fetch>[1] }) => worker.fetch(request, env);
