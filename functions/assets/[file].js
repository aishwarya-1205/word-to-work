/* Byte-range support for the hero films.
   Cloudflare Pages serves static files whole and ignores Range headers, and
   Safari will not play a video from a server that does that. _routes.json
   sends only the two films here; every other file is served as normal. */

export const onRequestGet = ({ request, env, waitUntil }) => serve(request, env, waitUntil, true);
export const onRequestHead = ({ request, env, waitUntil }) => serve(request, env, waitUntil, false);

async function serve(request, env, waitUntil, withBody) {
  const forward = new Headers(request.headers);
  forward.delete('Range');
  forward.delete('If-Range');
  const asset = await env.ASSETS.fetch(new Request(request.url, { headers: forward }));
  if (asset.status !== 200 || !asset.body) return asset; // 304, 404 and so on pass through

  let size = Number(asset.headers.get('Content-Length'));
  let whole = null; // used only when the asset arrives without a length
  if (!size) { whole = new Uint8Array(await asset.arrayBuffer()); size = whole.byteLength; }
  const headers = new Headers(asset.headers);
  headers.set('Accept-Ranges', 'bytes');

  const m = /^bytes=(\d*)-(\d*)$/.exec((request.headers.get('Range') || '').trim());
  if (!m || !size || (m[1] === '' && m[2] === '')) {
    headers.set('Content-Length', String(size));
    return new Response(withBody ? whole || asset.body : null, { status: 200, headers });
  }

  let start, end;
  if (m[1] === '') { start = Math.max(0, size - Number(m[2])); end = size - 1; } // last N bytes
  else { start = Number(m[1]); end = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1); }

  if (start > end || start >= size) {
    if (!whole) asset.body.cancel();
    headers.delete('Content-Length');
    headers.set('Content-Range', `bytes */${size}`);
    return new Response(null, { status: 416, headers });
  }

  const length = end - start + 1;
  headers.set('Content-Range', `bytes ${start}-${end}/${size}`);
  headers.set('Content-Length', String(length));
  if (!withBody) { if (!whole) asset.body.cancel(); return new Response(null, { status: 206, headers }); }

  if (whole) return new Response(whole.slice(start, end + 1), { status: 206, headers });
  const out = new FixedLengthStream(length);
  waitUntil(slice(asset.body, start, end + 1).pipeTo(out.writable));
  return new Response(out.readable, { status: 206, headers });
}

// Pass through only bytes [from, to) of a stream.
function slice(body, from, to) {
  const reader = body.getReader();
  let pos = 0;
  return new ReadableStream({
    async pull(ctrl) {
      for (;;) {
        if (pos >= to) { ctrl.close(); reader.cancel(); return; }
        const { done, value } = await reader.read();
        if (done) { ctrl.close(); return; }
        const a = pos;
        pos += value.byteLength;
        if (pos <= from) continue;
        ctrl.enqueue(value.subarray(Math.max(0, from - a), Math.min(value.byteLength, to - a)));
        return;
      }
    },
    cancel(reason) { return reader.cancel(reason); },
  });
}
