'use strict';
let adminState;
let filter = 'pending';
const choices = ['pending','approved','hidden','rejected'];
function moderationRow(room) {
  const status = room.moderation;
  const controls = (status === 'approved' ? [['hidden','Hide']] : [['approved','Approve']]).concat(['pending','hidden'].includes(status) ? [['rejected','Reject']] : []);
  const images = (room.images || []).filter(url => typeof url === 'string' && /^\/api\/uploads\/[a-z0-9-]+$/.test(url));
  const photos = images.length ? '<div class="review-photos">' + images.map((url,i)=>'<a href="'+esc(url)+'" target="_blank" rel="noopener"><img loading="lazy" alt="Listing photo '+(i+1)+'" src="'+esc(url)+'"></a>').join('') + '</div>' : '';
  return '<article class="row"><div><h3>' + esc(room.title) + '</h3><p>' + esc(room.village) + ' · ' + money(room.rent) + '/month</p><p>' + esc(room.owner) + ' · ' + esc(room.phone) + '</p><p>Available from ' + esc(room.from) + ' · ' + esc(room.type) + '</p>' + photos + '<span class="pill">' + esc(status) + '</span></div><div class="actions">' + controls.map(([next,label])=>'<button type="button" class="'+(next==='approved'?'':'secondary')+'" data-id="'+esc(room.id)+'" data-next="'+next+'">'+label+'</button>').join('')+'</div></article>';
}
function websiteImages(slots) {
  if (!slots?.length) return '';
  const options = slots.map(slot => '<option value="'+esc(slot)+'">'+esc(slot==='hero.jpg'?'Homepage banner':slot)+'</option>');
  return '<section><h2>Website images</h2><form id="website-images"><label>Image to replace <select name="slot">'+options.join('')+'</select></label><label>New photo <input name="photo" type="file" accept="image/jpeg,image/png,image/webp" required></label><div class="actions"><button type="submit">Upload replacement</button><button type="button" id="restore-website-image" class="secondary">Restore bundled image</button></div><p>Upload a JPEG, PNG or WebP up to 1.2 MB.</p></form></section>';
}
function renderAdmin() {
  const listings=adminState.listings || [];
  const users=adminState.users || [];
  const pending=listings.filter(room=>room.moderation==='pending');
  const rows=listings.filter(room=>filter==='all' || room.moderation===filter);
  $('#workspace').innerHTML='<h1>Rental administration</h1><p>Review owner listings before they appear in room search.</p><div class="metrics">'+metric(pending.length,'Awaiting review')+metric(listings.filter(r=>r.moderation==='approved').length,'Approved listings')+metric(users.length,'Registered members')+'</div><section><div class="intro"><h2>Listing review</h2><label>Show <select id="moderationFilter">'+[...choices,'all'].map(item=>'<option value="'+item+'" '+(item===filter?'selected':'')+'>'+esc(item.charAt(0).toUpperCase()+item.slice(1))+'</option>').join('')+'</select></label></div>'+(rows.length?rows.map(moderationRow).join(''):empty('No listings in this view.'))+'</section><section><h2>Member directory</h2>'+(users.length?users.map(user=>'<article class="row"><div><h3>'+esc(user.name)+'</h3><p>'+esc(user.phone)+'</p></div><span class="pill">'+(user.role==='owner'?'Room owner':'Room searcher')+'</span></article>').join(''):empty('Registered owners and room searchers will appear here.'))+'</section>'+websiteImages(adminState.imageSlots);
}
async function refreshAdmin() {
  try {adminState=await request('admin/state');renderAdmin();$('#admin-logout').hidden=false;}
  catch(error){
    if (![401,403].includes(error.status)) {failure(error);return;}
    sessionStorage.removeItem(adminSessionKey);
    location.replace('/admin/login');
  }
}
$('#workspace').addEventListener('change',e=>{if(e.target.id==='moderationFilter'){filter=e.target.value;renderAdmin();$('#moderationFilter').focus();}});
$('#workspace').addEventListener('click',async e=>{
  const btn=e.target.closest('[data-next]');
  if (!btn) return;
  btn.disabled=true;
  try {
    await request('admin/listings/'+btn.dataset.id,'PATCH',{moderation:btn.dataset.next});
    await refreshAdmin();tell('Listing '+btn.dataset.next+'.');
  } catch(error){tell(error.message);btn.disabled=false;}
});
refreshAdmin();

$('#admin-logout').addEventListener('click',async () => {
  try {
    await request('admin/logout','POST');
    sessionStorage.removeItem(adminSessionKey);
    location.replace('/admin/login');
  } catch (error) {tell(error.message);}
});

$('#workspace').addEventListener('submit', async event => {
  if (event.target.id !== 'website-images') return;
  event.preventDefault();
  const form = event.target;
  const photo = form.elements.photo.files[0];
  if (!photo || photo.size > 1200000) {tell('Choose a photo up to 1.2 MB.');return;}
  const button = event.submitter;
  button.disabled = true;
  try {
    const data = await new Promise((resolve,reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('Could not read the photo.'));
      reader.readAsDataURL(photo);
    });
    await request('admin/images/'+encodeURIComponent(form.elements.slot.value),'PUT',{data});
    form.elements.photo.value = '';
    tell('Website image updated.');
  } catch (error) {tell(error.message);}
  finally {button.disabled = false;}
});
$('#workspace').addEventListener('click', async event => {
  const button = event.target.closest('#restore-website-image');
  if (!button) return;
  button.disabled = true;
  try {
    await request('admin/images/'+encodeURIComponent(button.form.elements.slot.value),'DELETE');
    tell('Bundled image restored.');
  } catch (error) {tell(error.message);}
  finally {button.disabled = false;}
});
