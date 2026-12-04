import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { accountPolicy, handleAccount } from './account.mjs';

const upstream = new URL(process.env.SURVEY_API_URL ??
  'https://kangleelab-modern-489345092369.northamerica-northeast2.run.app/surveys');
const surveys = new Map([
  ['anxiety_moderate', ['dass', 'anxiety']],
  ['depression_moderate', ['dass', 'depression']],
  ['stress_moderate', ['dass', 'stress']],
]);
const assets = new Map([
  ['/', ['index.html', 'text/html']],
  ['/styles.css', ['styles.css', 'text/css']],
  ['/app.js', ['app.js', 'text/javascript']],
  ['/account.js', ['account.js', 'text/javascript']],
  ['/favicon.png', ['favicon.png', 'image/png']],
  ['/apple-touch-icon.png', ['apple-touch-icon.png', 'image/png']],
]);
const headers = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': ["default-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'", accountPolicy].filter(Boolean).join('; '),
};

function send(response, status, body, type = 'application/json') {
  const contentType = type.startsWith('image/') ? type : type + '; charset=utf-8';
  response.writeHead(status, { ...headers, 'Content-Type': contentType });
  response.end(body);
}

class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function readJson(request) {
  if (request.headers['content-type']?.split(';')[0].trim() !== 'application/json') {
    throw new RequestError(415, 'Expected a JSON request.');
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > 8192) throw new RequestError(413, 'Request is too large.');
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks));
  } catch {
    throw new RequestError(400, 'Invalid JSON request.');
  }
}

async function forward(request, response, path) {
  let body;
  if (request.method === 'POST') {
    const submission = await readJson(request);
    const supported = [...surveys.values()].some(([survey, mode]) =>
      submission?.survey === survey && submission?.mode === mode);
    if (!supported || !submission.data || typeof submission.data !== 'object' ||
        Array.isArray(submission.data) || !Number.isFinite(submission.duration) || submission.duration < 0) {
      return send(response, 400, '{"message":"Invalid survey submission."}');
    }
    body = JSON.stringify(submission);
  }

  const endpoint = new URL(upstream.href);
  endpoint.pathname = upstream.pathname.replace(/\/$/, '') + path;
  const result = await fetch(endpoint, {
    method: request.method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body,
    redirect: 'error',
    signal: AbortSignal.timeout(30_000),
  });
  return send(response, result.status, JSON.stringify(await result.json()));
}

export async function handleRequest(request, response, route) {
  let accountRequest = false;
  try {
    const path = route ?? new URL(request.url, 'http://localhost').pathname;
    accountRequest = path.startsWith('/api/account/');
    if (accountRequest) {
      const [status, payload] = await handleAccount(request, path, readJson);
      return send(response, status, JSON.stringify(payload));
    }
    if (request.method === 'GET' && assets.has(path)) {
      const [file, type] = assets.get(path);
      return send(response, 200, await readFile(new URL('./public/' + file, import.meta.url)), type);
    }
    const survey = path.slice('/api/survey/'.length);
    if (request.method === 'GET' && path.startsWith('/api/survey/') && surveys.has(survey)) {
      return await forward(request, response, '/survey/' + survey);
    }
    if (request.method === 'POST' && path === '/api/results') {
      return await forward(request, response, '/results');
    }
    return send(response, 404, '{"message":"Page not found."}');
  } catch (error) {
    if (error instanceof RequestError) {
      if (error.status === 413) response.setHeader('Connection', 'close');
      return send(response, error.status, JSON.stringify({ message: error.message }));
    }
    if (accountRequest) return send(response, 502, '{"message":"Account data is temporarily unavailable."}');
    return send(response, 502, '{"message":"The survey service is temporarily unavailable."}');
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT ?? 3000);
  const host = process.env.HOST ?? '127.0.0.1';
  createServer(handleRequest).listen(port, host, () => console.log('Stillpoint listening on port ' + port));
}
