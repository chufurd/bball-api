import {parseQuery} from './query.mjs';
export function routeApi(method, url, provider) {
  if (!url.pathname.startsWith('/api/')) return null;
  const json = (status, body, headers = {}) => ({status, body:JSON.stringify(body), headers:{
    'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',
    'X-Content-Type-Options':'nosniff',...headers
  }});
  if (method !== 'GET') return json(405,{error:'Method not allowed'},{Allow:'GET'});
  try {
    if (url.pathname === '/api/meta') return json(200,provider.meta());
    if (url.pathname === '/api/health') return json(200,{status:'ok',version:'2.1.0',storage:provider.storage});
    if (url.pathname === '/api/players' || url.pathname === '/api/players/random') {
      return json(200,provider.search(parseQuery(url.searchParams,url.pathname.endsWith('/random'))));
    }
    if (url.pathname.startsWith('/api/players/')) {
      const id = decodeURIComponent(url.pathname.slice(13));
      if (!id || id.length > 120) return json(400,{error:'Invalid player ID'});
      const player = provider.get(id);
      return player ? json(200,player) : json(404,{error:'Player not found'});
    }
    return json(404,{error:'Not found'});
  } catch(e) {
    if (e.message === 'Invalid query parameter' || e instanceof URIError) return json(400,{error:'Invalid request'});
    console.error(e.message);
    return json(500,{error:'Internal server error'});
  }
}
export const assetHeaders = {
  'X-Content-Type-Options':'nosniff',
  'Content-Security-Policy':"default-src 'self'; style-src 'self'; script-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"
};
