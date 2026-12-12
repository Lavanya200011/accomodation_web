'use strict';
let state;
let roomMap = new Map();
let editing;
const dateLabel = date => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) return '';
  return new Date(date + 'T12:00:00').toLocaleDateString('en-IN', {day:'numeric', month:'short', year:'numeric'});
};
function action(label, actionName, id, extra = '') {
  return '<button type="button" class="secondary" data-action="' + actionName + '" data-id="' + esc(id) + '" ' + extra + '>' + esc(label) + '</button>';
}
function listingRow(room, owned) {
  const image = room.images?.[0] || room.imgs?.[0];
  const safeImage = typeof image === 'string' && /^(?:\/api\/|\/?img\/)/.test(image);
  const details = '<div class="room-info">' + (safeImage ? '<img alt="" src="' + esc(image) + '">' : '') +
    '<div><h3>' + esc(room.title) + '</h3><p>' + esc(room.village) + ' · ' + money(room.rent) + '/month</p>' +
    (owned ? '<span class="pill">' + esc(room.moderation || 'approved') + '</span> <span class="pill">' + (room.occupied ? 'Occupied' : 'Available') + '</span>' : '') + '</div></div>';
  return '<article class="row">' + details + '<div class="actions"><a class="button secondary" href="' + roomLink(room.id) + '">' + (owned ? 'Manage room' : 'View room') + '</a>' + (owned ? action('Edit details','edit',room.id) + action('Remove','delete',room.id) : action('Unsave','unsave',room.id)) + '</div></article>';
}
function visitRow(visit, owner) {
  const room = roomMap.get(Number(visit.roomId));
  const status = visit.status || 'pending';
  const phone = String(visit.phone || '').replace(/[^0-9+]/g, '');
  const who = owner ? '<p>' + esc(visit.name) + (phone ? ' · <a href="tel:' + esc(phone) + '">' + esc(visit.phone) + '</a>' : '') + '</p>' : '';
  let tools = '';
  if (owner && status === 'pending') tools = action('Confirm visit','confirmed',visit.id) + action('Decline','declined',visit.id);
  if (!owner && status !== 'declined') tools = action('Cancel request','cancel',visit.id);
  return '<article class="row"><div><h3>' + esc(room?.title || 'Room listing') + '</h3><p>' + esc(dateLabel(visit.date)) + ' · <span class="pill">' + esc(status) + '</span></p>' + who + '</div><div class="actions">' + tools + '</div></article>';
}
function render() {
  if (!state.user) {
    $('#logout').hidden = true;
    $('#workspace').innerHTML = '<h1>Your dashboard</h1><p>Sign in to manage your room activity.</p><a class="button" href="/?signin=1">Sign in</a>';
    return;
  }
  $('#logout').hidden = false;
  const owner = state.user.role === 'owner';
  roomMap = new Map([...(window.GG_DATA?.rooms || []), ...(state.listings || [])].map(room => [Number(room.id),room]));
  const own = (state.listings || []).filter(room => room.mine);
  const saved = (state.saved || []).map(id => roomMap.get(Number(id))).filter(Boolean);
  const visits = (owner ? state.incomingVisits : state.visits) || [];
  const pending = visits.filter(v => !v.status || v.status === 'pending').length;
  const title = owner ? 'Owner dashboard' : 'Room searcher dashboard';
  const cards = owner ? metric(own.length, 'My listings') + metric(pending, 'Visits to review') : metric(saved.length, 'Saved rooms') + metric(visits.length, 'Visit requests');
  const rooms = owner ? own : saved;
  $('#workspace').innerHTML = '<div class="intro"><div><h1>' + title + '</h1><p>Welcome, ' + esc(state.user.name) + '.</p></div><a class="button" href="' + (owner ? '/?list=1' : '/#finder') + '">' + (owner ? 'List a room' : 'Find rooms') + '</a></div><div class="metrics">' + cards + '</div>' +
    '<section><h2>' + (owner ? 'My listings' : 'Saved rooms') + '</h2>' + (rooms.length ? rooms.map(room => listingRow(room,owner)).join('') : empty(owner ? 'List your first room to start receiving visit requests.' : 'Tap the heart on a room to save it here.')) + '</section>' +
    '<section><h2>' + (owner ? 'Incoming visit requests' : 'My visit requests') + '</h2>' + (visits.length ? visits.map(visit => visitRow(visit,owner)).join('') : empty(owner ? 'New requests from room searchers will appear here.' : 'When you request a room visit, you can follow its status here.')) + '</section>';
}
async function refresh() { state = await request('state'); render(); }
$('#logout').addEventListener('click', async e => { const btn=e.currentTarget;btn.disabled=true;try{await request('auth/logout','POST');location.assign('/');}catch(error){tell(error.message);btn.disabled=false;} });
$('#workspace').addEventListener('click', async e => {
  const btn = e.target.closest('button[data-action]');
  if (!btn) return;
  const {id, action:kind} = btn.dataset;
  if (kind === 'edit') {
    editing = roomMap.get(Number(id));
    const form = $('#editForm');
    for (const key of ['title','rent','deposit','near','from','phone']) {
      form.elements[key].value = editing[key] ?? '';
    }
    form.querySelector('.error').textContent=''; $('#editRoom').showModal(); return;
  }
  if (kind === 'delete' && !confirm('Remove this listing and its associated visit requests?')) return;
  if (kind === 'cancel' && !confirm('Cancel this room visit request?')) return;
  btn.disabled=true;
  try {
    if (kind === 'delete') await request('listings/' + id,'DELETE');
    if (kind === 'cancel') await request('visits/' + id,'DELETE');
    if (kind === 'unsave') await request('saved/' + id,'DELETE');
    if (['confirmed','declined'].includes(kind)) await request('visits/' + id,'PATCH',{status:kind});
    await refresh(); tell('Changes saved.');
  } catch(error) { tell(error.message); btn.disabled=false; }
});
$('#editForm').addEventListener('submit',async e=>{
  e.preventDefault();
  const form=e.target; const btn=form.querySelector('[type=submit]'); btn.disabled=true;
  try {
    await request('listings/' + editing.id,'PATCH',{title:form.elements.title.value.trim(),rent:Number(form.elements.rent.value),deposit:form.elements.deposit.value === '' ? null : Number(form.elements.deposit.value),near:form.elements.near.value.trim(),available_from:form.elements.from.value,phone:form.elements.phone.value});
    await refresh(); $('#editRoom').close(); tell('Room details updated.');
  } catch(error) { form.querySelector('.error').textContent=error.message; }
  finally {btn.disabled=false;}
});
$('[data-dismiss]').onclick=()=>$('#editRoom').close();
refresh().catch(failure);
