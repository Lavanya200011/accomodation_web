import {serve} from '../deploy/http.mjs';

export default {
  fetch(request) {
    const url = new URL(request.url);
    const route = url.searchParams.get('gg_route');
    return route && /^\/(api|img)\/[a-z0-9./_-]+$/i.test(route)
      ? serve(request,route)
      : new Response('Not found',{status:404});
  },
};
