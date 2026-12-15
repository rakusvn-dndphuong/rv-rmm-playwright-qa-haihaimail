import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';

export type HostedPage = {
  url: string;
  close(): Promise<void>;
};

/**
 * Serves one HTML page from 127.0.0.1 for the length of a test.
 *
 * Needed because a popup only appears on a page that carries the tenant's 共通タグ, and there is no
 * such page in this environment — the manual suite uses a `common.html` a tester maintains by hand.
 *
 * A real server rather than `page.route()`, and the difference is not cosmetic. A fulfilled route
 * has no address space as far as Chrome is concerned, so importing the popup client from the
 * tenant's port 8002 dies with 「Permission was denied for this request to access the `local`
 * address space」 — Private Network Access, not CORS, and not something the app is doing wrong.
 * Served from loopback the same import is allowed.
 */
export async function serveHtml(html: string, path = '/e2e-host.html'): Promise<HostedPage> {
  const server = createServer((_request, response) => {
    response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    response.end(html);
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;

  return {
    url: `http://127.0.0.1:${port}${path}`,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}
