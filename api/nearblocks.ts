export const config = { runtime: 'edge' };

export default async function handler(req: Request) {
  if (req.method !== 'GET') {
    return new Response('Method not allowed', { status: 405 });
  }

  const url = new URL(req.url);
  const path = (url.searchParams.get('path') || '').replace(/^\//, ''); // Strip leading slash

  // Remove 'path' param and forward all other query params
  url.searchParams.delete('path');
  const queryString = url.searchParams.toString();

  const targetUrl = `https://api.nearblocks.io/v1/nfts/${path}${queryString ? `?${queryString}` : ''}`;

  const response = await fetch(targetUrl, {
    headers: {
      Authorization: `Bearer ${process.env.NEARBLOCKS_API_KEY}`,
    },
  });

  return new Response(response.body, {
    status: response.status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 's-maxage=60, stale-while-revalidate',
    },
  });
}
