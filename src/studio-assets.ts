const STUDIO_VALUES: Readonly<Record<string, string>> = {
  MASTRA_AGENT_SIGNALS: 'false',
  MASTRA_API_PREFIX: '/api',
  MASTRA_AUTO_DETECT_URL: 'true',
  MASTRA_CLOUD_API_ENDPOINT: '',
  MASTRA_EXPERIMENTAL_FEATURES: 'false',
  MASTRA_EXPERIMENTAL_UI: 'false',
  MASTRA_HIDE_CLOUD_CTA: 'true',
  MASTRA_ORGANIZATION_ID: '',
  MASTRA_PLATFORM_OBSERVABILITY_ENDPOINT: '',
  MASTRA_PLATFORM_PROJECT_ID: '',
  MASTRA_REQUEST_CONTEXT_PRESETS: '',
  MASTRA_SERVER_HOST: '',
  MASTRA_SERVER_PORT: '',
  MASTRA_SERVER_PROTOCOL: '',
  MASTRA_SIGNALS_UI: 'false',
  MASTRA_STUDIO_BASE_PATH: '',
  MASTRA_TELEMETRY_DISABLED: 'true',
  MASTRA_TEMPLATES: 'false',
};

const PLACEHOLDER = /%%([A-Z0-9_]+)%%/g;

export const STUDIO_BUCKET = 'mastra-studio';

export function configureStudioHtml(template: string, endpoint: string, studioUrl?: string): string {
  const configured = template.replaceAll(PLACEHOLDER, (_placeholder, key: string) => {
    const value = STUDIO_VALUES[key];
    if (value === undefined) {
      throw new Error(`Unsupported Mastra Studio placeholder: ${key}`);
    }
    return value;
  });

  if (PLACEHOLDER.test(configured)) {
    throw new Error('Mastra Studio HTML contains unresolved placeholders');
  }

  const title = 'Mastra Studio on Neon';
  const description = 'Chat with a Mastra agent, run tools, and inspect traces in a self-hosted Studio demo powered by Neon Functions and Postgres.';
  const origin = studioUrl === undefined ? undefined : new URL(studioUrl).origin;
  const image = origin ? `${origin}/studio-share.png` : publicObjectUrl(endpoint, 'studio-share.png');
  const page = origin ? `\n    <meta property="og:url" content="${origin}/" />` : '';
  const alt = 'Mastra Studio on Neon: the calculate tool returns 56 when asked to multiply 7 by 8.';

  return configured
    .replace('./mastra.svg', '/studio-icon.svg')
    .replace('<title>Mastra Studio</title>', `<title>${title}</title>
    <link rel="apple-touch-icon" href="/apple-touch-icon.png" sizes="180x180" />
    <meta name="description" content="${description}" />
    <meta property="og:type" content="website" />${page}
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${description}" />
    <meta property="og:image" content="${image}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="${alt}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${title}" />
    <meta name="twitter:description" content="${description}" />
    <meta name="twitter:image" content="${image}" />
    <meta name="twitter:image:alt" content="${alt}" />`);
}

export type StudioAsset =
  | { type: 'asset'; key: string }
  | { type: 'index' }
  | { type: 'not-found' }
  | { type: 'invalid' };

export function resolveStudioAsset(pathname: string, accept: string | undefined): StudioAsset {
  if (pathname === '/') {
    return { type: 'index' };
  }

  if (pathname === '/api' || pathname.startsWith('/api/')) {
    return { type: 'not-found' };
  }

  let decoded: string;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return { type: 'invalid' };
  }

  const segments = decoded.split('/').filter(Boolean);
  if (decoded.includes('\\') || segments.some((segment) => segment === '.' || segment === '..')) {
    return { type: 'invalid' };
  }

  const key = segments.join('/');
  if (key.includes('.')) {
    return { type: 'asset', key };
  }

  return accept?.includes('text/html') ? { type: 'index' } : { type: 'not-found' };
}

export function publicObjectUrl(endpoint: string, key: string): string {
  const encodedKey = key.split('/').map(encodeURIComponent).join('/');
  return `${endpoint.replace(/\/$/, '')}/${STUDIO_BUCKET}/${encodedKey}`;
}
