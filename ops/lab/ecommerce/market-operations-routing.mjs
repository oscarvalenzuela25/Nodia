// Browser traffic is local. A compiled hosted API URL is only an interception match.
export function marketRequestRouting(clientOrigin, labApiBase, compiledApiBase = '') {
  if (!/^http:\/\/127\.0\.0\.1:\d+\/api\/v1$/.test(labApiBase)) {
    throw new Error('Market fixture must target the isolated Nest API');
  }
  const hosted = compiledApiBase ? new URL(compiledApiBase) : null;
  if (hosted && (!['http:', 'https:'].includes(hosted.protocol) || hosted.username || hosted.password ||
      hosted.search || hosted.hash || !['/', '/api/v1', '/api/v1/'].includes(hosted.pathname))) {
    throw new Error('Invalid compiled Market API base');
  }
  return href => {
    const url = new URL(href);
    const crossOrigin = url.origin !== clientOrigin;
    const api = url.pathname.startsWith('/api/v1/');
    if (crossOrigin && (!api || url.origin !== hosted?.origin)) return null;
    if (!api) return {};
    return {
      pathname: url.pathname,
      target: new URL(url.pathname + url.search, labApiBase).href,
      cors: crossOrigin ? {
        'access-control-allow-origin': clientOrigin,
        'access-control-allow-credentials': 'true',
        'access-control-allow-methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
        'access-control-allow-headers': 'authorization, content-type, idempotency-key',
        'access-control-expose-headers': 'content-disposition',
      } : null,
    };
  };
}
