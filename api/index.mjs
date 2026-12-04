import { handleRequest } from '../server.mjs';

export default function handler(request, response) {
  const url = new URL(request.url, 'http://localhost');
  return handleRequest(request, response, url.searchParams.get('__stillpoint_path') ?? url.pathname);
}
