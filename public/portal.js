'use strict';
const $ = (s) => document.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[ch]));
const money = v => '₹' + Number(v).toLocaleString('en-IN');
const roomLink = id => '/?room=' + encodeURIComponent(id);
const adminSessionKey = 'gaonGharAdminSession';
async function request(path, method = 'GET', body) {
  const headers = new Headers(body ? {'Content-Type':'application/json'} : {});
  if (path.startsWith('admin/')) {
    const session = sessionStorage.getItem(adminSessionKey);
    if (session) headers.set('X-GaonGhar-Admin-Session', session);
  }
  const response = await fetch('/api/' + path, {
    method, credentials: 'same-origin', cache: 'no-store',
    headers,
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.detail || 'The request could not be completed. Please try again.');
    error.status = response.status;
    throw error;
  }
  return data;
}
function tell(message) { $('#notice').textContent = message; }
function failure(error) {
  $('#workspace').innerHTML = '<h1>Unable to load this page</h1><p>' + esc(error.message) + '</p><button onclick="location.reload()">Try again</button>';
}
function metric(n, label) { return '<div class="metric"><strong>' + esc(n) + '</strong><span>' + esc(label) + '</span></div>'; }
function empty(message) { return '<p class="empty">' + esc(message) + '</p>'; }
