(() => {
  const { PLACES, TYPES, AMENITIES, rooms: SEED, IMG } = window.GG_DATA;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  const API = "";
  let online = false;
  async function api(path, method = 'GET', body) {
    const res = await fetch(`${API}${path}`, {
      method, credentials: 'same-origin',
      headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(state.token ? { Authorization: `Bearer ${state.token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) {
      let detail = '';
      try { detail = (await res.json()).detail || ''; } catch {}
      const err = new Error(`API ${method} ${path} failed: ${res.status}`);
      err.status = res.status; err.detail = typeof detail === 'string' ? detail : '';
      if (res.status === 401 && !path.startsWith('/api/auth/')) onUnauthorized();
      throw err;
    }
    return res.json();
  }
  // Session expired on the server: drop private data and ask to sign in again
  function onUnauthorized() {
    if (!state.user) return;
    clearPrivate();
    renderAccount(); refreshSavedViews();
    openAuth('login', state.lang === 'hi' ? 'आपका सत्र समाप्त हो गया — कृपया फिर से साइन इन करें।' : 'Your session expired. Please sign in again.');
  }
  const offlineMsg = () => (state.lang === 'hi' ? 'सर्वर से कनेक्ट नहीं हो पाया — यह बदलाव सेव नहीं हुआ।' : "Couldn't reach the server — this change wasn't saved.");
  function savePref(key, value) { if (!state.user) return; api(`/api/prefs/${key}`, 'PUT', { value }).catch(() => {}); }
  // Turn a stored listing into a full room object for the UI
  const hydrate = (l) => ({ ...l, perDay: null, deposit: l.deposit ?? null, status: l.occupied ? 'occupied' : daysUntil(l.from) <= 0 ? 'now' : 'soon', from: l.occupied ? (l.until || '9999-12-31') : l.from, until: l.until || null, occNoDate: !!l.occupied && !l.until, tenant: l.tenant || 'Any', food: false, verified: !!l.verified, rating: null, reviews: 0, size: l.size ?? null, images: l.images || [], imgs: (l.images && l.images.length) ? l.images.map(u => `${API}${u}`) : [], mine: !!l.mine });

  /* ---------- i18n ---------- */
  const HI = {
    nav_find: 'कमरे खोजें', nav_how: 'कैसे काम करता है', nav_saved: 'सेव किए', list_room: 'अपना कमरा जोड़ें',
    hero_eyebrow: 'नागपुर ज़िला, महाराष्ट्र', hero_title: 'कमरा खोजें।<br><em>घर जैसा महसूस करें।</em>',
    hero_sub: 'अपने गाँव, कॉलेज, फैक्ट्री या बस स्टैंड के पास सत्यापित कमरे खोजें। असली उपलब्धता देखें और सीधे मालिक से बात करें — कोई ब्रोकर फीस नहीं।',
    q_where: 'कहाँ', q_where_ph: 'गाँव या शहर, जैसे सावनेर', q_budget: 'अधिकतम किराया / माह', near_me: 'मेरे पास', search: 'खोजें',
    chip_cheap: '₹1,500 से कम', chip_now: 'आज उपलब्ध', chip_family: 'पारिवारिक घर', chip_students: 'छात्रों के लिए', chip_short: 'कम दिनों के लिए',
    stat_rooms: 'कमरे उपलब्ध', stat_villages: 'गाँव और शहर', stat_avg: 'औसत किराया / माह', stat_fee: 'ब्रोकर फीस',
    finder_title: 'आपके पास के कमरे', filters: 'फ़िल्टर', sort_near: 'सबसे पास पहले', sort_low: 'किराया: कम से ज़्यादा', sort_high: 'किराया: ज़्यादा से कम', sort_rating: 'सबसे अच्छी रेटिंग', sort_new: 'नए पहले',
    f_avail: 'उपलब्धता', f_avail_all: 'सभी दिखाएँ', f_avail_now: 'अभी उपलब्ध', f_avail_7: '7 दिनों में', f_avail_30: '30 दिनों में', f_movein: 'या इस तारीख तक आना है',
    f_rent: 'अधिकतम किराया', f_dist: 'दूरी', f_type: 'कमरे का प्रकार', f_stay: 'रुकना', any: 'कोई भी', monthly: 'मासिक', daily: 'कम दिनों के लिए',
    f_for: 'किसके लिए', t_family: 'परिवार', t_students: 'छात्र', t_men: 'कामकाजी पुरुष', t_women: 'महिलाएँ',
    f_amen: 'ज़रूरी सुविधाएँ', f_verified: 'केवल सत्यापित मालिक', f_food: 'खाना उपलब्ध', reset: 'फ़िल्टर हटाएँ', show: 'दिखाएँ',
    map_off: 'लो-डेटा मोड में नक्शा बंद है।', load_map: 'फिर भी नक्शा लोड करें',
    how_eyebrow: 'पड़ोसी से पूछने जितना आसान', how_title: 'गाँवघर कैसे काम करता है',
    s1_t: 'पास में खोजें', s1_d: 'अपना गाँव लिखें या “मेरे पास” दबाएँ। कमरे असली दूरी के हिसाब से दिखते हैं।',
    s2_t: 'उपलब्धता देखें', s2_d: 'हर कमरे पर लिखा है कि वह आज खाली है या किस तारीख से मिलेगा।',
    s3_t: 'कॉल करें या देखने जाएँ', s3_d: 'मालिक को कॉल, व्हाट्सऐप करें या विज़िट बुक करें। ब्रोकर को कुछ नहीं देना।',
    tips_t: 'एडवांस देने से पहले', tip1: 'दिन में कमरा देखें, पानी और बिजली जाँचें।', tip2: 'लिखित किराया रसीद या सरल अनुबंध माँगें।', tip3: 'जिससे मिले नहीं, उसे पैसे न भेजें।',
    owner_t: 'घर में खाली कमरा है?', owner_d: 'दो मिनट में मुफ़्त जोड़ें। आस-पास के छात्र, शिक्षक, स्वास्थ्य कर्मी और परिवार ढूँढ रहे हैं।',
    foot_d: 'सस्ते ग्रामीण कमरे किराये पर। नागपुर ज़िले, महाराष्ट्र के आस-पास के नमूना कमरे।',
    sign_in: 'साइन इन', sign_in_tab: 'साइन इन', create_acc: 'खाता बनाएँ', password: 'पासवर्ड', pw_hint: 'कम से कम 6 अक्षर।', remember: 'इस डिवाइस पर साइन इन रहें',
    your_name_l: 'आपका नाम', my_account: 'मेरा खाता', auth_why: 'कमरे सेव करने, विज़िट बुक करने और अपना कमरा जोड़ने के लिए साइन इन करें। आपके सेव किए कमरे सिर्फ़ आपको दिखते हैं।',
    sign_out: 'साइन आउट', acct_saved: 'सेव किए', acct_visits: 'विज़िट', acct_listings: 'मेरे कमरे', view_saved: 'सेव किए कमरे देखें',
    private_note: 'आपके सेव किए कमरे, विज़िट अनुरोध और सेटिंग्स निजी हैं। आपके जोड़े गए कमरे सबको दिखते हैं।', member_since: 'सदस्य',
    t_male: 'पुरुष', t_female: 'महिला', t_any: 'कोई भी', t_male_only: 'सिर्फ़ पुरुष', t_female_only: 'सिर्फ़ महिलाएँ', pick_map: 'मैप पर अपनी जगह चुनें',
    lf_title_ph: 'जैसे: बस स्टैंड के पास साफ़ कमरा', lf_village_ph: 'लिखना शुरू करें, जैसे सावनेर', lf_near: 'पास की पहचान (वैकल्पिक)', lf_near_ph: 'जैसे बस स्टैंड, कॉलेज, MIDC गेट',
    lf_loc: 'सही जगह', use_my_loc: 'मेरी जगह', lf_map_hint: 'मैप पर टैप करके कमरे पर पिन लगाएँ। सही करने के लिए पिन खींचें।', lf_pref: 'किराएदार पसंद',
    lf_photos: 'कमरे की फ़ोटो (4 तक)', add_photos: 'फ़ोटो जोड़ें', take_photo: 'फ़ोटो खींचें', choose_photos: 'गैलरी से चुनें', edit_photos: 'कमरे की फ़ोटो', save_photos: 'फ़ोटो सेव करें', photo_tip: 'साफ़ फ़ोटो वाले कमरों पर ज़्यादा कॉल आते हैं। पहली फ़ोटो कमरे के कार्ड पर कवर के रूप में दिखती है।',
    lf_title: 'कमरे का नाम', lf_village: 'गाँव / शहर', lf_rent: 'मासिक किराया (₹)', lf_avail: 'कब से उपलब्ध', lf_name: 'आपका नाम', lf_phone: 'फ़ोन नंबर',
    cancel: 'रद्द करें', publish: 'समीक्षा के लिए भेजें', saved_t: 'सेव किए कमरे और विज़िट',
    // dynamic
    st_now: 'अभी उपलब्ध', st_soon: 'से उपलब्ध', st_occ: 'भरा हुआ', mo: '/माह', day: '/दिन', km_away: 'किमी दूर', from_origin: 'से दूरी दिखाई जा रही है',
    results: 'कमरे मिले', none_t: 'इन फ़िल्टर से कोई कमरा नहीं मिला', none_d: 'दूरी या किराया बढ़ाकर देखें, या फ़िल्टर हटाएँ।',
    call: 'कॉल करें', whatsapp: 'व्हाट्सऐप', book: 'विज़िट बुक करें', directions: 'रास्ता देखें', deposit: 'जमा राशि', size: 'आकार', distance: 'दूरी',
    suitable: 'किसके लिए', meals: 'खाना', yes: 'हाँ', no: 'नहीं', amenities: 'सुविधाएँ', new_l: 'नया', verified: 'सत्यापित', visit_date: 'विज़िट की तारीख', your_name: 'आपका नाम', your_phone: 'आपका फ़ोन',
    saved_none: 'अभी कोई कमरा सेव नहीं किया। किसी कमरे पर दिल का निशान दबाएँ।', visits: 'विज़िट अनुरोध', saved_rooms: 'सेव किए कमरे', remove: 'हटाएँ',
    owner_l: 'मालिक', open: 'देखें', my_listings: 'मेरे कमरे', save: 'सेव करें', saved_l: 'सेव किया ✓', rating: 'रेटिंग'
  };
  const EN = {
    st_now: 'Available now', st_soon: 'Available from', st_occ: 'Occupied', mo: '/month', day: '/day', km_away: 'km away', from_origin: '',
    results: 'rooms found', none_t: 'No rooms match these filters', none_d: 'Try a larger distance or budget, or reset the filters.',
    call: 'Call', whatsapp: 'WhatsApp', book: 'Request a visit', directions: 'Directions', deposit: 'Deposit', size: 'Size', distance: 'Distance',
    suitable: 'Suitable for', meals: 'Meals', yes: 'Yes', no: 'No', amenities: 'Amenities', new_l: 'New', verified: 'Verified', visit_date: 'Visit date', your_name: 'Your name', your_phone: 'Your phone',
    saved_none: 'No saved rooms yet. Tap the heart on any room to keep it here.', visits: 'Visit requests', saved_rooms: 'Saved rooms', remove: 'Remove',
    t_men: 'Working men', t_women: 'Women', sign_in: 'Sign in', create_acc: 'Create account', sign_out: 'Sign out', acct_saved: 'Saved', acct_visits: 'Visits', acct_listings: 'My listings', view_saved: 'View saved rooms',
    private_note: 'Your saved rooms, visit requests and settings are private to you. Rooms you list are public so renters can find them.', member_since: 'Member since',
    owner_l: 'Owner', open: 'View', my_listings: 'My listings', save: 'Save room', saved_l: 'Saved ✓', rating: 'Rating'
  };
  const enDefaults = {};
  $$('[data-i18n]').forEach(el => { enDefaults[el.dataset.i18n] = el.innerHTML; });
  $$('[data-i18n-ph]').forEach(el => { enDefaults[el.dataset.i18nPh] = el.placeholder; });

  const state = {
    lang: 'en', user: null, token: null, ratings: new Map(), myRatings: new Map(),
    theme: matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light',
    lowData: false,
    saved: new Set(),
    visits: [],
    userRooms: [],
    origin: { lat: PLACES[0].lat, lng: PLACES[0].lng, label: 'Nagpur city centre' },
    view: 'list',
    hot: null,
  };
  const t = (k) => (state.lang === 'hi' ? HI[k] : EN[k]) ?? enDefaults[k] ?? k;
  const typeLabel = (id) => { const x = TYPES.find(t => t.id === id); return state.lang === 'hi' ? x.hi : x.label; };
  const amenLabel = (a) => (state.lang === 'hi' ? a.hi : a.label);
  const tenantLabel = (v) => ({ Family: t('t_family'), Students: t('t_students'), 'Working men': t('t_men'), Women: t('t_women'), Male: t('t_male_only'), Female: t('t_female_only'), Any: t('t_any') }[v] || v);
  // Which room preferences suit a renter filter
  const TENANT_OK = { Male: ['Any', 'Male', 'Working men', 'Students'], Female: ['Any', 'Female', 'Women', 'Students'], Family: ['Any', 'Family'], Students: ['Any', 'Students'] };
  const clampRent = (v) => Math.max(500, Math.min(20000, Math.round(+v || 0)));
  function setRent(v) { v = clampRent(v); $('#rentNum').value = v; $('#rent').value = Math.min(15000, v); $('#qBudget').value = v; }
  const getTenant = () => ($('input[name="tenant"]:checked') || {}).value || 'any';
  const setTenant = (v) => { const i = $(`input[name="tenant"][value="${v}"]`); if (i) i.checked = true; };
  const rupee = (n) => '₹' + n.toLocaleString('en-IN');
  const esc = (s) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const allRooms = () => SEED.concat(state.userRooms.filter(r => r.moderation === 'approved'));

  const today = new Date(); today.setHours(0, 0, 0, 0);
  const daysUntil = (iso) => Math.round((new Date(iso + 'T00:00:00') - today) / 86400000);
  const fmtDate = (iso) => new Date(iso + 'T00:00:00').toLocaleDateString(state.lang === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short' });

  function haversine(a, b) {
    const R = 6371, toR = (d) => d * Math.PI / 180;
    const dLat = toR(b.lat - a.lat), dLng = toR(b.lng - a.lng);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(toR(a.lat)) * Math.cos(toR(b.lat)) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }

  const icons = () => window.lucide && lucide.createIcons({ attrs: { 'aria-hidden': 'true' } });
  let toastTimer;
  function toast(msg) {
    const el = $('#toast'); el.textContent = msg; el.hidden = false;
    // Show in the top layer so it stays visible above any open dialog
    if (el.showPopover) { try { el.hidePopover(); } catch {} try { el.showPopover(); } catch {} }
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.hidden = true; if (el.hidePopover) try { el.hidePopover(); } catch {} }, 3200);
  }

  /* ---------- Build filter controls ---------- */
  function buildControls() {
    $('#typeSet').innerHTML = TYPES.map(x => `<label class="pill"><input type="checkbox" name="type" value="${x.id}"><span>${esc(typeLabel(x.id))}</span></label>`).join('');
    const amenHtml = (name) => AMENITIES.map(a => `<label class="check"><input type="checkbox" name="${name}" value="${a.id}"><i data-lucide="${a.icon}"></i><span>${esc(amenLabel(a))}</span></label>`).join('');
    const keepA = $$('input[name="amen"]:checked').map(i => i.value);
    const keepT = $$('input[name="type"]:checked').map(i => i.value);
    $('#amenSet').innerHTML = amenHtml('amen');
    $('#lfAmen').innerHTML = amenHtml('lfamen');
    keepA.forEach(v => { const i = $(`input[name="amen"][value="${v}"]`); if (i) i.checked = true; });
    keepT.forEach(v => { const i = $(`input[name="type"][value="${v}"]`); if (i) i.checked = true; });
    const keepLT = ($('input[name="lftype"]:checked') || {}).value || 'single';
    $('#lfTypes').innerHTML = TYPES.map(x => `<label class="pill"><input type="radio" name="lftype" value="${x.id}" ${x.id === keepLT ? 'checked' : ''}><span>${esc(typeLabel(x.id))}</span></label>`).join('');
  }

  /* ---------- Filtering ---------- */
  function readFilters() {
    return {
      avail: $('input[name="avail"]:checked').value,
      moveIn: $('#moveIn').value,
      rent: clampRent($('#rentNum').value || $('#rent').value),
      dist: +$('#dist').value,
      types: $$('input[name="type"]:checked').map(i => i.value),
      stay: $('input[name="stay"]:checked').value,
      tenant: getTenant(),
      amen: $$('input[name="amen"]:checked').map(i => i.value),
      verified: $('#verified').checked,
      food: $('#food').checked,
      sort: $('#sortBy').value,
    };
  }
  function activeFilterCount(f) {
    let n = 0;
    if (f.avail !== 'now' || f.moveIn) n++;
    if (f.rent !== 4000) n++;
    if (f.dist !== 40) n++;
    n += f.types.length ? 1 : 0;
    if (f.stay !== 'any') n++;
    if (f.tenant !== 'any') n++;
    n += f.amen.length;
    if (f.verified) n++;
    if (f.food) n++;
    return n;
  }
  function filtered() {
    const f = readFilters();
    let list = allRooms().map(r => ({ ...r, km: haversine(state.origin, r) }));
    list = list.filter(r => {
      if (r.rent > f.rent) return false;
      if (r.km > f.dist) return false;
      if (f.types.length && !f.types.includes(r.type)) return false;
      if (f.stay === 'daily' && !r.perDay) return false;
      if (f.stay === 'monthly' && r.perDay) return false;
      if (f.tenant !== 'any' && !(TENANT_OK[f.tenant] || [f.tenant, 'Any']).includes(r.tenant)) return false;
      if (f.amen.some(a => !r.amen.includes(a))) return false;
      if (f.verified && !r.verified) return false;
      if (f.food && !r.food) return false;
      const d = Math.max(0, daysUntil(r.from));
      if (f.moveIn) { if (r.from > f.moveIn) return false; }
      else if (f.avail === 'now' && r.status !== 'now') return false;
      else if (f.avail === '7' && d > 7) return false;
      else if (f.avail === '30' && d > 30) return false;
      return true;
    });
    const by = {
      near: (a, b) => a.km - b.km,
      low: (a, b) => a.rent - b.rent,
      high: (a, b) => b.rent - a.rent,
      rating: (a, b) => { const x = rt(a.id), y = rt(b.id); return ((y ? y.avg : 0) - (x ? x.avg : 0)) || ((y ? y.count : 0) - (x ? x.count : 0)) || a.km - b.km; },
      new: (a, b) => (b.listed > a.listed ? 1 : b.listed < a.listed ? -1 : b.id - a.id),
    };
    list.sort(by[f.sort]);
    return { list, f };
  }

  /* ---------- Rendering ---------- */
  const availFrom = (iso) => (state.lang === 'hi' ? `${fmtDate(iso)} ${HI.st_soon}` : `${EN.st_soon} ${fmtDate(iso)}`);
  function statusHtml(r) {
    if (r.occNoDate) return `<span class="status occupied">${t('st_occ')}</span>`;
    if (r.status === 'occupied' && daysUntil(r.from) > 0) return `<span class="status occupied">${t('st_occ')} · ${L('free', 'खाली')} ${fmtDate(r.from)}</span>`;
    if (r.status === 'now' || daysUntil(r.from) <= 0) return `<span class="status now">${t('st_now')}</span>`;
    return `<span class="status soon">${availFrom(r.from)}</span>`;
  }
  function cardHtml(r) {
    const saved = state.saved.has(r.id);
    const amen = r.amen.slice(0, 3).map(id => { const a = AMENITIES.find(x => x.id === id); return `<span class="tag"><i data-lucide="${a.icon}"></i>${esc(amenLabel(a))}</span>`; }).join('');
    return `<article class="card" data-id="${r.id}" tabindex="0" aria-label="${esc(r.title)}, ${rupee(r.rent)} per month, ${r.km.toFixed(1)} km">
      ${state.lowData ? '' : `<div class="card-img">${r.imgs.length ? `<img src="${esc(r.imgs[0])}" alt="" loading="lazy" width="900" height="675">` : '<span class="no-photo">No room photo yet</span>'}${statusHtml(r)}</div>`}
      <div class="card-body">
        <div class="card-top">
          <div>
            <h3>${esc(r.title)}</h3>
            <div class="card-loc"><i data-lucide="map-pin"></i>${esc(r.village)} · ${esc(typeLabel(r.type))}</div>
          </div>
          <button class="save-btn ${saved ? 'is-on' : ''}" type="button" data-save="${r.id}" aria-pressed="${saved}" aria-label="${saved ? 'Remove from saved' : 'Save room'}"><i data-lucide="heart"></i></button>
        </div>
        <div class="card-meta">
          ${state.lowData ? statusHtml(r) : ''}
          ${r.verified ? `<span class="badge-ver"><i data-lucide="badge-check"></i>${t('verified')}</span>` : ''}
          ${SEED.some(sample => sample.id === r.id) ? '<span class="tag">Sample listing</span>' : ''}
          ${r.mine || -daysUntil(r.listed) <= 7 ? `<span class="tag">${t('new_l')}</span>` : ''}
          ${amen}
        </div>
        <div class="card-foot">
          <div class="price">${rupee(r.rent)}<small>${t('mo')}</small>${r.perDay ? `<small> · ${rupee(r.perDay)}${t('day')}</small>` : ''}</div>
          <div class="dist"><strong>${r.km.toFixed(1)} km</strong>${esc(tenantLabel(r.tenant))}</div>
        </div>
        ${cardRateRow(r)}
      </div>
    </article>`;
  }

  let current = [];
  function render() {
    const { list, f } = filtered();
    current = list;
    $('#distOut').textContent = f.dist + ' km';
    const n = activeFilterCount(f);
    $('#filterCount').hidden = !n; $('#filterCount').textContent = n;
    $('#applyCount').textContent = list.length;
    $('#resultCount').textContent = `${list.length} ${t('results')}`;
    $('#originText').textContent = state.lang === 'hi' ? `${state.origin.label} ${HI.from_origin}` : `Showing distances from ${state.origin.label}`;
    $('#cards').innerHTML = list.length ? list.map(cardHtml).join('') : `<div class="empty"><i data-lucide="search-x"></i><h3>${t('none_t')}</h3><p>${t('none_d')}</p><button class="btn btn-ghost btn-sm" type="button" data-reset>${t('reset')}</button></div>`;
    syncChips(f);
    icons();
    updateMap(list, f);
  }

  function renderStats() {
    const all = allRooms();
    $('#statRooms').textContent = all.length;
    $('#statVillages').textContent = new Set(all.map(r => r.village)).size;
    $('#statAvg').textContent = rupee(Math.round(all.reduce((s, r) => s + r.rent, 0) / all.length / 50) * 50);
  }

  /* ---------- Map ---------- */
  let map = null, markers = new Map(), meMarker = null, popup = null, mapReady = false, pendingFit = true;
  const styleUrl = () => `https://tiles.openfreemap.org/styles/${state.theme === 'dark' ? 'dark' : 'liberty'}`;
  function circle(center, km) {
    const pts = [], n = 64;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * 2 * Math.PI;
      pts.push([center.lng + (km / (111.32 * Math.cos(center.lat * Math.PI / 180))) * Math.cos(a), center.lat + (km / 110.57) * Math.sin(a)]);
    }
    return { type: 'Feature', geometry: { type: 'Polygon', coordinates: [pts] } };
  }
  function addRadiusLayer() {
    if (!map || map.getSource('radius')) return;
    map.addSource('radius', { type: 'geojson', data: circle(state.origin, +$('#dist').value) });
    map.addLayer({ id: 'radius-fill', type: 'fill', source: 'radius', paint: { 'fill-color': '#a8482a', 'fill-opacity': 0.07 } });
    map.addLayer({ id: 'radius-line', type: 'line', source: 'radius', paint: { 'line-color': '#a8482a', 'line-width': 1.5, 'line-dasharray': [2, 2] } });
  }
  function mapFallback() {
    $('#mapFallback').hidden = false;
    $('#pickOnMap').hidden = true;
    $('#areaMap').href = 'https://www.openstreetmap.org/#map=12/' + state.origin.lat + '/' + state.origin.lng;
    $('#coordForm').latitude.value = state.origin.lat.toFixed(5);
    $('#coordForm').longitude.value = state.origin.lng.toFixed(5);
  }
  function initMap() {
    if (map) return;
    if (!window.maplibregl) { mapFallback(); return; }
    $('#mapFallback').hidden = true;
    $('#pickOnMap').hidden = false;
    $('#mapOff').hidden = true;
    try { map = new maplibregl.Map({ container: 'map', style: styleUrl(), center: [state.origin.lng, state.origin.lat], zoom: 9, attributionControl: { compact: true }, cooperativeGestures: matchMedia('(max-width: 960px)').matches }); } catch { mapFallback(); return; }
    map.on('error', () => { if (!mapReady) mapFallback(); });
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    map.on('load', () => { mapReady = true; $('#mapFallback').hidden = true; $('#pickOnMap').hidden = false; $$('.maplibregl-ctrl-attrib.maplibregl-compact-show').forEach(el => { el.classList.remove('maplibregl-compact-show'); el.removeAttribute('open'); }); addRadiusLayer(); render(); });
    map.on('style.load', () => { if (mapReady) addRadiusLayer(); });
    map.on('click', (e) => {
      if (!pickMode) return;
      setPickMode(false);
      setOrigin({ lat: e.lngLat.lat, lng: e.lngLat.lng, label: L('your pinned spot', 'आपकी चुनी जगह') });
      $('#qPlace').value = '';
      widenIfEmpty();
      toast(L('Showing rooms nearest to your pinned spot.', 'आपकी चुनी जगह के सबसे पास के कमरे दिखा रहे हैं।'));
    });
  }
  function setMe() {
    if (!map) return;
    if (!meMarker) { const el = document.createElement('div'); el.className = 'me-dot'; el.title = 'Search centre'; meMarker = new maplibregl.Marker({ element: el }); }
    meMarker.setLngLat([state.origin.lng, state.origin.lat]).addTo(map);
  }
  function updateMap(list, f) {
    if (!map || !mapReady) return;
    const ids = new Set(list.map(r => r.id));
    markers.forEach((m, id) => { if (!ids.has(id)) { m.remove(); markers.delete(id); } });
    list.forEach(r => {
      if (markers.has(r.id)) return;
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'pin ' + (r.status === 'occupied' ? 'occupied' : daysUntil(r.from) > 0 ? 'soon' : '');
      el.textContent = r.rent >= 1000 ? '₹' + (r.rent / 1000).toFixed(r.rent % 1000 ? 1 : 0) + 'k' : '₹' + r.rent;
      el.setAttribute('aria-label', `${r.title}, ${rupee(r.rent)}`);
      el.addEventListener('mouseenter', () => hot(r.id, false));
      el.addEventListener('mouseleave', () => hot(null));
      el.addEventListener('click', (e) => { e.stopPropagation(); showPopup(r.id); hot(r.id, true); });
      markers.set(r.id, new maplibregl.Marker({ element: el }).setLngLat([r.lng, r.lat]).addTo(map));
    });
    const src = map.getSource('radius');
    if (src) src.setData(circle(state.origin, f.dist));
    setMe();
    if (pendingFit) { fitTo(list, f); pendingFit = false; }
  }
  function fitTo(list, f) {
    if (!map) return;
    const b = new maplibregl.LngLatBounds();
    b.extend([state.origin.lng, state.origin.lat]);
    if (list.length) list.forEach(r => b.extend([r.lng, r.lat]));
    else { const c = circle(state.origin, f.dist).geometry.coordinates[0]; c.forEach(p => b.extend(p)); }
    map.fitBounds(b, { padding: 48, maxZoom: 12, duration: 600 });
  }
  function showPopup(id) {
    const r = current.find(x => x.id === id) || allRooms().find(x => x.id === id);
    if (!map || !r) return;
    popup && popup.remove();
    const div = document.createElement('div'); div.className = 'pop';
    div.innerHTML = `<strong>${esc(r.title)}</strong><span>${esc(r.village)} · ${rupee(r.rent)}${t('mo')}</span><br><button type="button">${t('open')} →</button>`;
    div.querySelector('button').addEventListener('click', () => openRoom(r.id));
    popup = new maplibregl.Popup({ offset: 18, closeButton: false, maxWidth: '240px' }).setLngLat([r.lng, r.lat]).setDOMContent(div).addTo(map);
  }
  function hot(id, scroll) {
    state.hot = id;
    $$('.card.is-hot').forEach(c => c.classList.remove('is-hot'));
    markers.forEach((m, mid) => m.getElement().classList.toggle('is-hot', mid === id));
    if (id == null) return;
    const card = $(`.card[data-id="${id}"]`);
    if (card) { card.classList.add('is-hot'); if (scroll && state.view !== 'map') card.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
  }

  /* ---------- Room detail ---------- */
  function openRoom(id) {
    const base = allRooms().find(x => x.id === id) || state.userRooms.find(x => x.id === id && x.mine); if (!base) return;
    const r = { ...base, km: haversine(state.origin, base) };
    const demo = SEED.some(sample => sample.id === r.id);
    const saved = state.saved.has(r.id);
    const msg = encodeURIComponent(`Namaste ${r.owner}, I saw your room "${r.title}" in ${r.village} on GaonGhar. Is it available?`);
    const minDate = new Date().toISOString().slice(0, 10);
    $('#roomBody').innerHTML = `
      <button class="icon-btn close-x" type="button" data-close aria-label="Close"><i data-lucide="x"></i></button>
      ${state.lowData || !r.imgs.length ? '' : `<div class="gallery n${Math.min(r.imgs.length, 4)}">${r.imgs.slice(0, 4).map((s, i) => `<img src="${s}" alt="${i ? 'Room photo' : esc(r.title)}" width="900" height="675">`).join('')}</div>`}
      <div class="detail-grid">
        <div>
          ${statusHtml(r)}
          <h2 id="roomTitle">${esc(r.title)}</h2>
          <p class="muted">${esc(r.village)}${r.near ? ` · ${state.lang === 'hi' ? esc(r.near) + ' के पास' : 'near ' + esc(r.near)}` : ''} · ${esc(typeLabel(r.type))}</p>
          <div class="facts">
            <div><span>${t('distance')}</span><strong>${r.km.toFixed(1)} km</strong></div>
            <div><span>${t('deposit')}</span><strong>${r.deposit == null ? L('Ask owner', 'मालिक से पूछें') : rupee(r.deposit)}</strong></div>
            ${r.size ? `<div><span>${t('size')}</span><strong>${r.size} sq ft</strong></div>` : ''}
            <div><span>${t('suitable')}</span><strong>${esc(tenantLabel(r.tenant))}</strong></div>
            <div><span>${t('meals')}</span><strong>${r.food ? t('yes') : t('no')}</strong></div>
            <div><span>${t('rating')}</span><strong>${ratingText(r.id)}</strong></div>
          </div>
          ${ownerBox(r)}
          ${detailRateBox(r)}
          <h3 style="font-size:var(--text-base)">${t('amenities')}</h3>
          <div class="amen-list">${AMENITIES.map(a => `<div class="${r.amen.includes(a.id) ? '' : 'no'}"><i data-lucide="${a.icon}"></i>${esc(amenLabel(a))}</div>`).join('')}</div>
        </div>
        <aside class="side-box">
          <div class="price">${rupee(r.rent)}<small>${t('mo')}</small></div>
          ${r.perDay ? `<p class="muted small">${rupee(r.perDay)}${t('day')} · ${t('daily')}</p>` : ''}
          <div class="owner"><div class="avatar">${esc(r.owner.split(' ').map(w => w[0]).join(''))}</div><div><strong>${esc(r.owner)}</strong><div class="small muted">${t('owner_l')}${r.verified ? ' · ✓ ' + t('verified') : ''}</div></div></div>
          ${demo ? '<p class="sample-note">Sample room for exploring GaonGhar. Owner contact and visit requests are available on real listings.</p>' : `<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"> 
            <a class="btn btn-primary btn-sm" href="tel:+91${r.phone}"><i data-lucide="phone"></i>${t('call')}</a>
            <a class="btn btn-green btn-sm" href="https://wa.me/91${r.phone}?text=${msg}" target="_blank" rel="noopener"><i data-lucide="message-circle"></i>${t('whatsapp')}</a>
          </div>`}
          <a class="btn btn-ghost btn-sm" href="https://www.google.com/maps/dir/?api=1&destination=${r.lat.toFixed(5)},${r.lng.toFixed(5)}" target="_blank" rel="noopener"><i data-lucide="navigation"></i>${t('directions')}</a>
          <button class="btn btn-ghost btn-sm" type="button" data-save="${r.id}" aria-pressed="${saved}"><i data-lucide="heart"></i><span>${saved ? t('saved_l') : t('save')}</span></button>
          <form class="visit-form" id="visitForm" ${demo || (state.user && state.user.role !== 'searcher') ? 'hidden' : ''}>
            <label>${t('visit_date')}<input type="date" name="date" required min="${minDate}" value="${r.from > minDate ? r.from : minDate}"></label>
            <label>${t('your_name')}<input name="name" required maxlength="40" value="${esc(state.user?.name || '')}"></label>
            <label>${t('your_phone')}<input name="phone" type="tel" required pattern="[0-9]{10}" placeholder="10 digit number" value="${esc(state.user?.phone || '')}"></label>
            <button class="btn btn-primary btn-sm" type="submit"><i data-lucide="calendar-check"></i>${t('book')}</button>
          </form>
        </aside>
      </div>`;
    $('#visitForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!state.user) { requireAuth(() => openRoom(r.id), 'visit'); return; }
      const fd = new FormData(e.target);
      const btn = e.target.querySelector('button[type=submit]'); btn.disabled = true;
      try {
        const v = await api('/api/visits', 'POST', { room_id: r.id, date: fd.get('date'), name: fd.get('name'), phone: fd.get('phone') });
        state.visits.push(v);
      } catch (err) { btn.disabled = false; if (err.status !== 401) toast(err.detail || offlineMsg()); return; }
      $('#roomModal').close();
      toast(state.lang === 'hi' ? `विज़िट अनुरोध भेजा गया — ${r.owner} आपसे संपर्क करेंगे।` : `Visit requested for ${fmtDate(fd.get('date'))}. ${r.owner} will call you to confirm.`);
    });
    icons();
    $('#roomModal').showModal();
  }

  function refreshSavedViews(id) {
    $('#savedCount').textContent = state.saved.size;
    render();
    if ($('#roomModal').open && id != null) openRoom(id);
    if ($('#savedModal').open) { renderSaved(); icons(); }
  }
  async function toggleSave(id) {
    if (!state.user) { requireAuth(() => { if (!state.saved.has(id)) toggleSave(id); }, 'save'); return; }
    if (state.user.role !== 'searcher') return toast(L('Use a room searcher account to save rooms.', 'कमरा सेव करने के लिए रूम सर्चर खाता चाहिए।'));
    const wasSaved = state.saved.has(id);
    wasSaved ? state.saved.delete(id) : state.saved.add(id);
    refreshSavedViews(id);
    try { await api(`/api/saved/${id}`, wasSaved ? 'DELETE' : 'PUT'); }
    catch {
      wasSaved ? state.saved.add(id) : state.saved.delete(id);
      refreshSavedViews(id);
      if (state.user) toast(offlineMsg());
    }
  }

  function renderSaved() {
    const all = allRooms();
    const savedRooms = all.filter(r => state.saved.has(r.id));
    const row = (r, extra, act, below = '') => `<div class="saved-row">${state.lowData || !r.imgs.length ? '' : `<img src="${r.imgs[0]}" alt="">`}<div><button class="link" type="button" data-open="${r.id}">${esc(r.title)}</button><div class="small muted">${esc(r.village)} · ${rupee(r.rent)}${t('mo')}${extra || ''}</div></div>${act}${below ? `<div class="saved-row-below">${below}</div>` : ''}</div>`;
    if (!state.user) {
      $('#savedBody').innerHTML = `<div class="saved-section"><p class="muted" style="padding:12px 0">${t('auth_why')}</p><button class="btn btn-primary" type="button" data-signin>${t('sign_in')}</button></div>`;
      return;
    }
    let html = `<div class="saved-section"><h3>${t('saved_rooms')}</h3>`;
    html += savedRooms.length ? savedRooms.map(r => row(r, '', `<button class="btn btn-ghost btn-sm" type="button" data-save="${r.id}">${t('remove')}</button>`)).join('') : `<p class="muted" style="padding:12px 0">${t('saved_none')}</p>`;
    html += '</div>';
    if (state.visits.length) {
      html += `<div class="saved-section"><h3>${t('visits')}</h3>` + state.visits.map((v) => { const r = all.find(x => x.id === v.roomId); return r ? row(r, ` · ${t('visit_date')}: ${fmtDate(v.date)}`, `<button class="btn btn-ghost btn-sm" type="button" data-unvisit="${v.id}">${t('cancel')}</button>`) : ''; }).join('') + '</div>';
    }
    if (state.userRooms.some(r => r.mine)) {
      html += `<div class="saved-section"><h3>${t('my_listings')}</h3>` + state.userRooms.filter(r => r.mine).map(r => row(r, '', `<button class="btn btn-ghost btn-sm" type="button" data-unlist="${r.id}">${t('remove')}</button>`, occControls(r) + `<div class="own-photo-row">${photoBtn(r)}</div>`)).join('') + '</div>';
    }
    $('#savedBody').innerHTML = html;
  }

  /* ---------- Occupancy (owner only): mark occupied / release ---------- */
  function occControls(r) {
    const tomorrow = new Date(Date.now() + 864e5).toISOString().slice(0, 10);
    if (r.status === 'occupied') {
      return `<div class="occ" data-occbox="${r.id}">${statusHtml(r)}
        <button class="btn btn-green btn-sm" type="button" data-release="${r.id}"><i data-lucide="door-open"></i>${L('Release room', 'कमरा खाली करें')}</button></div>`;
    }
    return `<div class="occ" data-occbox="${r.id}">${statusHtml(r)}
      <button class="btn btn-ghost btn-sm" type="button" data-occ="${r.id}" aria-expanded="false"><i data-lucide="lock"></i>${L('Mark occupied', 'भरा हुआ मार्क करें')}</button></div>
      <form class="occ-form" data-occform="${r.id}" hidden>
        <label>${L('Free again from (optional)', 'फिर से खाली कब होगा (वैकल्पिक)')}<input type="date" name="until" min="${tomorrow}"></label>
        <div class="occ-form-btns"><button class="btn btn-primary btn-sm" type="submit">${L('Mark occupied', 'भरा हुआ मार्क करें')}</button><button class="btn btn-ghost btn-sm" type="button" data-occcancel>${t('cancel')}</button></div>
        <p class="small muted">${L('Leave the date empty if you are not sure. You can release the room any time.', 'पक्का न हो तो तारीख खाली छोड़ें। आप कभी भी कमरा खाली कर सकते हैं।')}</p>
      </form>`;
  }
  const photoBtn = (r) => `<button class="btn btn-ghost btn-sm" type="button" data-editphotos="${r.id}"><i data-lucide="images"></i>${(r.images || []).length ? L(`Edit photos (${r.images.length})`, `फ़ोटो बदलें (${r.images.length})`) : L('Add photos', 'फ़ोटो जोड़ें')}</button>`;
  function ownerBox(r) {
    if (!r.mine) return '';
    return `<div class="rate-box owner-box"><div class="rate-box-head"><h3>${L('Manage your room', 'अपना कमरा संभालें')}</h3>${photoBtn(r)}</div>${occControls(r)}</div>`;
  }
  async function setOccupancy(id, occupied, until, btn) {
    if (btn) btn.disabled = true;
    try {
      const res = await api(`/api/listings/${id}/occupancy`, 'PATCH', { occupied, until: until || null });
      const i = state.userRooms.findIndex(x => x.id === id);
      if (i >= 0) state.userRooms[i] = hydrate(res);
    } catch (err) { if (btn) btn.disabled = false; toast(err.detail ? (Array.isArray(err.detail) ? err.detail[0].msg.replace(/^Value error, /, '') : err.detail) : offlineMsg()); return; }
    render();
    if ($('#savedModal').open) { renderSaved(); icons(); }
    if ($('#roomModal').open) openRoom(id);
    toast(occupied
      ? (until ? L(`Marked occupied. It will show as free again from ${fmtDate(until)}.`, `भरा हुआ मार्क किया। ${fmtDate(until)} से फिर खाली दिखेगा।`) : L('Marked occupied. Renters will see it is taken.', 'भरा हुआ मार्क किया। किराएदारों को दिखेगा कि कमरा भरा है।'))
      : L('Room released. It now shows as available.', 'कमरा खाली किया गया। अब यह उपलब्ध दिखेगा।'));
  }
  function onOccClick(e) {
    const ep = e.target.closest('[data-editphotos]');
    if (ep) { openPhotoEditor(+ep.dataset.editphotos); return true; }
    const o = e.target.closest('[data-occ]');
    if (o) { const f = document.querySelector(`[data-occform="${o.dataset.occ}"]`); if (f) { f.hidden = !f.hidden; o.setAttribute('aria-expanded', String(!f.hidden)); if (!f.hidden) f.querySelector('input').focus(); } return true; }
    const c = e.target.closest('[data-occcancel]');
    if (c) { const f = c.closest('form'); f.hidden = true; const b = document.querySelector(`[data-occ="${f.dataset.occform}"]`); b && (b.setAttribute('aria-expanded', 'false'), b.focus()); return true; }
    const rl = e.target.closest('[data-release]');
    if (rl) { setOccupancy(+rl.dataset.release, false, null, rl); return true; }
    return false;
  }
  function onOccSubmit(e) {
    const f = e.target.closest('[data-occform]'); if (!f) return;
    e.preventDefault();
    setOccupancy(+f.dataset.occform, true, f.querySelector('input[name=until]').value, f.querySelector('button[type=submit]'));
  }

  /* ---------- Ratings (real, one per signed-in user per room) ---------- */
  const rt = (id) => { const x = state.ratings.get(id); return x && x.count ? x : null; };
  const starWord = (n) => [, L('Poor', 'खराब'), L('Fair', 'ठीक-ठाक'), L('Good', 'अच्छा'), L('Very good', 'बहुत अच्छा'), L('Excellent', 'शानदार')][n];
  const ratingText = (id) => { const x = rt(id); return x ? `★ ${x.avg.toFixed(1)} (${x.count})` : L('No ratings yet', 'अभी कोई रेटिंग नहीं'); };
  function ratingSummary(id) {
    const x = rt(id);
    return x
      ? `<span class="rating"><i data-lucide="star"></i>${x.avg.toFixed(1)} <span class="muted">(${x.count}<span class="rating-n"> ${x.count === 1 ? L('rating', 'रेटिंग') : L('ratings', 'रेटिंग')}</span>)</span></span>`
      : `<span class="rating is-none">${L('No ratings yet', 'अभी कोई रेटिंग नहीं')}</span>`;
  }
  function cardRateRow(r) {
    const mine = state.myRatings.get(r.id);
    if (state.user?.role === 'owner' && !r.mine) return `<div class="card-rate">${ratingSummary(r.id)}</div>`;
    const btn = r.mine
      ? `<span class="rate-own">${L('Your listing', 'आपका कमरा')}</span>`
      : `<button class="rate-btn ${mine ? 'is-mine' : ''}" type="button" data-rate="${r.id}" aria-haspopup="dialog"><i data-lucide="star"></i>${mine ? L(`You rated ${mine}★`, `आपने ${mine}★ दिया`) : L('Rate<span class="rate-long"> this room</span>', '<span class="rate-long">इस कमरे को </span>रेट करें')}</button>`;
    return `<div class="card-rate">${ratingSummary(r.id)}${btn}</div>`;
  }
  function starsPicker(id) {
    const mine = state.myRatings.get(id) || 0;
    return `<div class="stars-pick" role="radiogroup" aria-label="${L('Rate this room', 'इस कमरे को रेट करें')}">${[1, 2, 3, 4, 5].map(n =>
      `<button type="button" role="radio" aria-checked="${n === mine}" class="${n <= mine ? 'on' : ''}" data-star="${n}" data-room="${id}" aria-label="${n} ${L('star', 'स्टार')} – ${starWord(n)}" title="${starWord(n)}"><svg viewBox="0 0 24 24"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4L2.8 9.5l6.4-.8z"/></svg></button>`).join('')}</div>`;
  }
  function rateHint(id) {
    const mine = state.myRatings.get(id);
    if (!state.user) return L('Sign in to rate. One rating per person, you can change it any time.', 'रेट करने के लिए साइन इन करें। हर व्यक्ति एक रेटिंग, कभी भी बदल सकते हैं।');
    return mine ? `${L('Your rating', 'आपकी रेटिंग')}: ${mine}★ ${starWord(mine)} · <button type="button" class="link" data-unrate="${id}">${L('Remove', 'हटाएँ')}</button>` : L('Tap a star to rate. You can change it later.', 'रेट करने के लिए स्टार पर टैप करें। बाद में बदल सकते हैं।');
  }
  function detailRateBox(r) {
    if (state.user?.role === 'owner' && !r.mine) return `<div class="rate-box">${ratingSummary(r.id)}</div>`;
    if (r.mine) return `<div class="rate-box"><div class="rate-box-head"><h3>${t('rating')}</h3>${ratingSummary(r.id)}</div><p class="small muted">${L('Renters who visit can rate your room here.', 'कमरा देखने वाले किराएदार यहाँ रेटिंग दे सकते हैं।')}</p></div>`;
    return `<div class="rate-box"><div class="rate-box-head"><h3>${L('Rate this room', 'इस कमरे को रेट करें')}</h3>${ratingSummary(r.id)}</div>${starsPicker(r.id)}<p class="small muted rate-hint">${rateHint(r.id)}</p></div>`;
  }
  let ratePop = null;
  function closeRatePop() { if (ratePop) { ratePop.remove(); ratePop = null; document.removeEventListener('mousedown', outsideRate, true); } }
  function placeRatePop() {
    if (!ratePop) return;
    const a = ratePop._anchor;
    if (!a || !a.isConnected) { closeRatePop(); return; }
    const b = a.getBoundingClientRect(), w = ratePop.offsetWidth, h = ratePop.offsetHeight;
    if (b.bottom < 0 || b.top > window.innerHeight) { closeRatePop(); return; }
    const left = Math.min(window.innerWidth - w - 8, Math.max(8, b.right - w));
    let top = b.bottom + 8; if (top + h > window.innerHeight - 8) top = Math.max(8, b.top - h - 8);
    ratePop.style.left = left + 'px'; ratePop.style.top = top + 'px';
  }
  function outsideRate(e) { if (ratePop && !ratePop.contains(e.target) && !e.target.closest('[data-rate]')) closeRatePop(); }
  function openRatePop(id, anchor) {
    closeRatePop();
    const r = allRooms().find(x => x.id === id); if (!r) return;
    ratePop = document.createElement('div');
    ratePop.className = 'rate-pop'; ratePop.dataset.room = id; ratePop.setAttribute('role', 'dialog'); ratePop.setAttribute('aria-label', L('Rate this room', 'इस कमरे को रेट करें'));
    ratePop.innerHTML = `<div class="rate-pop-head"><strong>${esc(r.title)}</strong><button type="button" class="icon-btn" data-closepop aria-label="Close"><i data-lucide="x"></i></button></div>${starsPicker(id)}<p class="small muted rate-hint">${rateHint(id)}</p>`;
    document.body.appendChild(ratePop); icons();
    ratePop._anchor = anchor; placeRatePop();
    ratePop.addEventListener('click', onRateClick);
    ratePop.addEventListener('keydown', (e) => { if (e.key === 'Escape') { closeRatePop(); anchor.focus(); } });
    setTimeout(() => document.addEventListener('mousedown', outsideRate, true), 0);
    const first = ratePop.querySelector('[aria-checked="true"]') || ratePop.querySelector('[data-star]'); first && first.focus({ preventScroll: true });
  }
  function afterRating(id) {
    render();
    if ($('#roomModal').open) openRoom(id);
    closeRatePop();
  }
  async function submitRating(id, stars) {
    if (!state.user) { closeRatePop(); requireAuth(() => submitRating(id, stars), 'rate'); return; }
    try {
      const res = await api(`/api/ratings/${id}`, 'PUT', { stars });
      state.ratings.set(id, { avg: res.avg, count: res.count });
      state.myRatings.set(id, res.mine);
      afterRating(id);
      toast(L(`Thanks. You rated this room ${stars}★ (${starWord(stars)}).`, `धन्यवाद। आपने इस कमरे को ${stars}★ (${starWord(stars)}) दिया।`));
    } catch (ex) { if (ex.status !== 401) toast(ex.detail || offlineMsg()); }
  }
  async function removeRating(id) {
    try {
      const res = await api(`/api/ratings/${id}`, 'DELETE');
      if (res.count) state.ratings.set(id, { avg: res.avg, count: res.count }); else state.ratings.delete(id);
      state.myRatings.delete(id);
      afterRating(id);
      toast(L('Your rating was removed.', 'आपकी रेटिंग हटा दी गई।'));
    } catch (ex) { if (ex.status !== 401) toast(ex.detail || offlineMsg()); }
  }
  function onRateClick(e) {
    const st = e.target.closest('[data-star]'); if (st) { e.stopPropagation(); submitRating(+st.dataset.room, +st.dataset.star); return true; }
    const un = e.target.closest('[data-unrate]'); if (un) { e.stopPropagation(); removeRating(+un.dataset.unrate); return true; }
    if (e.target.closest('[data-closepop]')) { closeRatePop(); return true; }
    return false;
  }

  /* ---------- Accounts ---------- */
  let pendingAction = null, authMode = 'login';
  const L = (en, hi) => (state.lang === 'hi' ? hi : en);
  const initials = (n) => n.trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();
  function clearPrivate() {
    state.user = null; state.token = null;
    state.saved = new Set(); state.visits = []; state.myRatings = new Map();
    state.userRooms.forEach(r => { r.mine = false; });
  }
  function renderAccount() {
    const b = $('#accountBtn');
    if (state.user) {
      b.innerHTML = `<span class="avatar-sm">${esc(initials(state.user.name))}</span><span id="accountLabel">${esc(state.user.name.split(' ')[0])}</span>`;
      b.setAttribute('aria-label', L('My account', 'मेरा खाता'));
    } else {
      b.innerHTML = `<i data-lucide="user-round"></i><span id="accountLabel">${t('sign_in')}</span>`;
      b.setAttribute('aria-label', t('sign_in'));
    }
    $('#savedCount').textContent = state.saved.size;
    icons();
  }
  function setAuthMode(m) {
    authMode = m;
    window.ggRoleMode?.(m);
    const f = $('#authForm');
    $$('.auth-tabs .seg-btn').forEach(b => { const on = b.dataset.mode === m; b.classList.toggle('is-on', on); b.setAttribute('aria-selected', on); });
    $('#authNameRow').hidden = m !== 'register';
    f.elements.namedItem('name').required = m === 'register';
    $('#pwHint').hidden = m !== 'register';
    f.password.autocomplete = m === 'register' ? 'new-password' : 'current-password';
    $('#authTitle').textContent = m === 'register' ? t('create_acc') : t('sign_in');
    $('#authSubmit').textContent = m === 'register' ? t('create_acc') : t('sign_in');
    $('#authErr').hidden = true;
  }
  function openAuth(mode = 'login', why) {
    $$('dialog[open]').forEach(d => { if (d.id !== 'authModal') d.close(); });
    setAuthMode(mode);
    $('#authWhy').textContent = why || t('auth_why');
    $('#authForm').password.value = '';
    if (!$('#authModal').open) $('#authModal').showModal();
    setTimeout(() => (mode === 'register' ? $('#authForm').elements.namedItem('name') : $('#authForm').phone).focus(), 30);
  }
  function requireAuth(action, reason) {
    pendingAction = action;
    const why = { save: L('Sign in to save this room. Saved rooms are private to your account.', 'यह कमरा सेव करने के लिए साइन इन करें। सेव किए कमरे सिर्फ़ आपके खाते में दिखते हैं।'),
      visit: L('Sign in to request a visit. The owner gets your name and phone.', 'विज़िट बुक करने के लिए साइन इन करें। मालिक को आपका नाम और फ़ोन मिलेगा।'),
      list: L('Sign in to list your room, so only you can edit or remove it.', 'अपना कमरा जोड़ने के लिए साइन इन करें, ताकि सिर्फ़ आप उसे हटा सकें।'),
      rate: L('Sign in to rate this room. Each person can rate a room once and change it later.', 'इस कमरे को रेट करने के लिए साइन इन करें। हर व्यक्ति एक बार रेट कर सकता है और बाद में बदल सकता है।') }[reason];
    openAuth('login', why);
  }
  async function loadState() {
    const s = await api('/api/state');
    if (s.showSamples === false) SEED.length = 0;
    online = true;
    state.user = s.user || null;
    state.saved = new Set(s.saved || []);
    state.visits = s.visits || [];
    state.userRooms = (s.listings || []).map(hydrate);
    state.ratings = new Map(Object.entries(s.ratings || {}).map(([k, v]) => [+k, { avg: v[0], count: v[1] }]));
    state.myRatings = new Map(Object.entries(s.myRatings || {}).map(([k, v]) => [+k, v]));
    return s;
  }
  function renderAcctDialog() {
    const u = state.user; if (!u) return;
    const mine = state.userRooms.filter(r => r.mine).length;
    $('#acctBody').innerHTML = `
      <div class="acct-card"><div class="avatar">${esc(initials(u.name))}</div><div><strong>${esc(u.name)}</strong><div class="small muted">+91 ${esc(u.phone)}</div></div></div>
      <div class="acct-stats">
        <div><strong>${state.saved.size}</strong><span>${t('acct_saved')}</span></div>
        <div><strong>${state.visits.length}</strong><span>${t('acct_visits')}</span></div>
        <div><strong>${mine}</strong><span>${t('acct_listings')}</span></div>
      </div>
      <div class="acct-actions"><a class="btn btn-primary" href="/account.html">${L('My dashboard','मेरा डैशबोर्ड')}</a>
        <button class="btn btn-ghost" type="button" id="acctSaved"><i data-lucide="heart"></i>${t('view_saved')}</button>
        <button class="btn btn-ghost" type="button" id="signOut"><i data-lucide="log-out"></i>${t('sign_out')}</button>
      </div>
      <p class="private-note"><i data-lucide="lock"></i><span>${t('private_note')}</span></p>`;
    icons();
  }
  async function signOut() {
    const btn = $('#signOut'); if (btn) btn.disabled = true;
    try { await api('/api/auth/logout', 'POST'); } catch {}
    clearPrivate();
    try { await loadState(); } catch {}
    $('#acctModal').close();
    renderAccount(); refreshSavedViews();
    toast(L('Signed out. Your saved rooms stay in your account.', 'साइन आउट हो गया। आपके सेव किए कमरे आपके खाते में सुरक्षित हैं।'));
  }
  function bindAuth() {
    $('#accountBtn').addEventListener('click', () => {
      if (state.user) { renderAcctDialog(); $('#acctModal').showModal(); } else { pendingAction = null; openAuth('login'); }
    });
    $$('.auth-tabs .seg-btn').forEach(b => b.addEventListener('click', () => setAuthMode(b.dataset.mode)));
    $('#acctBody').addEventListener('click', (e) => {
      if (e.target.closest('#signOut')) signOut();
      if (e.target.closest('#acctSaved')) { $('#acctModal').close(); renderSaved(); icons(); $('#savedModal').showModal(); }
    });
    $('#savedBody').addEventListener('click', (e) => { if (e.target.closest('[data-signin]')) { pendingAction = () => { renderSaved(); icons(); $('#savedModal').showModal(); }; openAuth('login'); } });
    $('#authModal').addEventListener('close', () => { if (!state.user) pendingAction = null; });
    $('#authForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = e.target, err = $('#authErr');
      const phone = f.phone.value.replace(/\D/g, ''), pw = f.password.value, name = f.elements.namedItem('name').value.trim();
      const bad = (m) => { err.textContent = m; err.hidden = false; };
      if (authMode === 'register' && name.length < 2) return bad(L('Please enter your name.', 'कृपया अपना नाम लिखें।'));
      if (!/^\d{10}$/.test(phone) || (authMode === 'register' && !/^[6-9]/.test(phone))) return bad(L('Enter a valid 10 digit mobile number.', 'सही 10 अंकों का मोबाइल नंबर लिखें।'));
      if (pw.length < 6) return bad(L('Password must be at least 6 characters.', 'पासवर्ड कम से कम 6 अक्षर का होना चाहिए।'));
      err.hidden = true;
      const btn = $('#authSubmit'); btn.disabled = true;
      try {
        const body = { phone, password: pw, remember: f.remember.checked };
        if (authMode === 'register') { body.name = name; body.role = f.elements.role?.value || 'searcher'; }
        const r = await api(`/api/auth/${authMode}`, 'POST', body);
        state.token = r.token || null;
        await loadState();
        applyPrefs((await api('/api/state')).prefs || {});
      } catch (ex) {
        btn.disabled = false;
        return bad(ex.detail || (ex.status ? L('Something went wrong. Please try again.', 'कुछ गड़बड़ हुई, फिर से कोशिश करें।') : offlineMsg()));
      }
      btn.disabled = false;
      f.reset(); f.remember.checked = true;
      $('#authModal').close();
      renderAccount(); renderStats(); refreshSavedViews();
      toast(authMode === 'register' ? L(`Welcome, ${state.user.name.split(' ')[0]}. Your account is ready.`, `स्वागत है, ${state.user.name.split(' ')[0]}। आपका खाता बन गया।`) : L(`Signed in as ${state.user.name}.`, `${state.user.name} के रूप में साइन इन।`));
      const a = pendingAction; pendingAction = null;
      if (a) setTimeout(a, 120);
    });
  }
  function applyPrefs(pr) {
    if (pr.lang === 'hi' || pr.lang === 'en') state.lang = pr.lang;
    if (pr.theme === 'dark' || pr.theme === 'light') state.theme = pr.theme;
    if (typeof pr.lowData === 'boolean') state.lowData = pr.lowData;
    applyLang();
    document.documentElement.dataset.theme = state.theme;
    $('#themeBtn').innerHTML = `<i data-lucide="${state.theme === 'dark' ? 'sun' : 'moon'}"></i>`;
    document.body.classList.toggle('low-data', state.lowData);
    $('#dataBtn').setAttribute('aria-pressed', state.lowData);
    icons();
  }

  /* ---------- Places: search, suggestions, location ---------- */
  let heroPick = null, pickMode = false;
  const exactPlace = (q) => PLACES.find(p => p.name.toLowerCase() === String(q).trim().toLowerCase());
  const geoCache = new Map();
  // OpenStreetMap place search (India) for villages that are not in our local list
  async function geocode(q) {
    q = q.trim(); if (q.length < 3) return [];
    const k = q.toLowerCase(); if (geoCache.has(k)) return geoCache.get(k);
    try {
      const r = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=in&limit=5&addressdetails=1&accept-language=en&q=${encodeURIComponent(q)}`);
      if (!r.ok) return [];
      const out = (await r.json()).map(x => {
        const parts = x.display_name.split(',').map(v => v.trim());
        return { name: x.name || parts[0], sub: parts.slice(1, 4).join(', '), lat: +x.lat, lng: +x.lon, geo: true };
      }).filter(x => isFinite(x.lat) && isFinite(x.lng));
      geoCache.set(k, out); return out;
    } catch { return []; }
  }
  async function reverseGeocode(lat, lng) {
    try {
      const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=14&addressdetails=1&accept-language=en&lat=${lat}&lon=${lng}`);
      if (!r.ok) return '';
      const a = (await r.json()).address || {};
      return a.village || a.hamlet || a.town || a.suburb || a.city_district || a.city || a.county || '';
    } catch { return ''; }
  }
  // Lightweight autocomplete (avoids native <datalist>/<select>, which fail in some phone browsers)
  function attachSuggest(input, onPick, { excludeOrigin = false } = {}) {
    const ul = document.createElement('ul');
    ul.className = 'suggest'; ul.hidden = true; ul.setAttribute('role', 'listbox');
    ul.id = input.id + 'Sug';
    input.setAttribute('role', 'combobox'); input.setAttribute('aria-autocomplete', 'list'); input.setAttribute('aria-controls', ul.id); input.setAttribute('aria-expanded', 'false');
    input.parentElement.appendChild(ul);
    let items = [], idx = -1, timer = 0, seq = 0;
    const close = () => { ul.hidden = true; idx = -1; input.setAttribute('aria-expanded', 'false'); };
    const draw = (note) => {
      ul.innerHTML = items.map((p, i) => `<li role="option" data-i="${i}" aria-selected="${i === idx}"><i data-lucide="${p.geo ? 'map' : 'map-pin'}"></i><div>${esc(p.name)}${p.sub || p.near ? `<small>${esc(p.sub || p.near)}</small>` : ''}</div></li>`).join('') + (note ? `<li class="s-note">${note}</li>` : '');
      ul.hidden = !items.length && !note; input.setAttribute('aria-expanded', String(!ul.hidden)); icons();
    };
    const pick = (p) => { input.value = p.name; close(); onPick(p); };
    input.addEventListener('input', () => {
      const q = input.value.trim().toLowerCase(); idx = -1; clearTimeout(timer);
      if (!q) { items = PLACES.filter(p => !(excludeOrigin && p.origin)).slice(0, 6); draw(); return; }
      items = PLACES.filter(p => !(excludeOrigin && p.origin) && p.name.toLowerCase().includes(q))
        .sort((a, b) => a.name.toLowerCase().indexOf(q) - b.name.toLowerCase().indexOf(q)).slice(0, 6);
      if (q.length < 3) { draw(); return; }
      draw(L('Searching more places…', 'और जगहें खोज रहे हैं…'));
      const my = ++seq;
      timer = setTimeout(async () => {
        const g = await geocode(input.value);
        if (my !== seq) return;
        const local = items.map(p => p.name.toLowerCase());
        items = items.concat(g.filter(x => !local.includes(x.name.toLowerCase()))).slice(0, 8);
        draw(items.length ? '' : L('No match. You can still type the name and drop a pin on the map.', 'कोई जगह नहीं मिली। नाम लिखें और मैप पर पिन लगाएँ।'));
      }, 450);
    });
    input.addEventListener('focus', () => { if (!input.value.trim()) input.dispatchEvent(new Event('input')); });
    input.addEventListener('keydown', (e) => {
      if (ul.hidden || !items.length) return;
      if (e.key === 'ArrowDown') { e.preventDefault(); idx = (idx + 1) % items.length; draw(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); idx = (idx - 1 + items.length) % items.length; draw(); }
      else if (e.key === 'Enter' && idx >= 0) { e.preventDefault(); pick(items[idx]); }
      else if (e.key === 'Escape') { e.stopPropagation(); close(); }
    });
    ul.addEventListener('mousedown', (e) => e.preventDefault());
    ul.addEventListener('click', (e) => { const li = e.target.closest('li[data-i]'); if (li) pick(items[+li.dataset.i]); });
    input.addEventListener('blur', () => setTimeout(close, 120));
  }
  // Exact GPS first; if the browser blocks it (common inside embedded previews), fall back to network location
  function gps() {
    return new Promise((res) => {
      if (!navigator.geolocation) return res(null);
      const hard = setTimeout(() => res(null), 10000);
      navigator.geolocation.getCurrentPosition(
        (pos) => { clearTimeout(hard); res({ lat: pos.coords.latitude, lng: pos.coords.longitude, approx: false }); },
        () => { clearTimeout(hard); res(null); },
        { enableHighAccuracy: true, timeout: 9000, maximumAge: 120000 });
    });
  }
  async function ipLocation() {
    const tries = [
      ['https://get.geojs.io/v1/ip/geo.json', (j) => ({ lat: +j.latitude, lng: +j.longitude, city: j.city })],
      ['https://ipwho.is/', (j) => ({ lat: +j.latitude, lng: +j.longitude, city: j.city })],
    ];
    for (const [url, map] of tries) {
      try {
        const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 6000);
        const r = await fetch(url, { signal: ctl.signal }); clearTimeout(tm);
        if (!r.ok) continue;
        const v = map(await r.json());
        if (isFinite(v.lat) && isFinite(v.lng) && (v.lat || v.lng)) return { ...v, approx: true };
      } catch {}
    }
    return null;
  }
  async function locateMe({ quiet = false } = {}) {
    if (!quiet) toast(L('Finding your location…', 'आपकी जगह खोज रहे हैं…'));
    let loc = await gps();
    if (loc) return { ...loc, label: L('your location', 'आपकी जगह') };
    loc = await ipLocation();
    if (loc) {
      if (!quiet) toast(L(`Using your approximate location${loc.city ? ` (${loc.city})` : ''}. For exact results, tap “Pick my location on map”.`, `अनुमानित जगह${loc.city ? ` (${loc.city})` : ''} से दिखा रहे हैं। सही जगह के लिए “मैप पर अपनी जगह चुनें” दबाएँ।`));
      return { ...loc, label: loc.city || L('your area', 'आपका इलाका') };
    }
    if (!quiet) toast(L('Could not get your location here. Tap the map to set where you are.', 'यहाँ लोकेशन नहीं मिल पाई। मैप पर टैप करके अपनी जगह चुनें।'));
    return null;
  }
  // If nothing is within the distance limit, widen it and explain
  function widenIfEmpty() {
    const f = readFilters();
    const near = allRooms().map(r => haversine(state.origin, r));
    if (!near.some(k => k <= f.dist)) {
      const min = Math.min(...near);
      if (min <= 80) { $('#dist').value = Math.min(80, Math.ceil(min + 5)); pendingFit = true; render(); toast(L(`No rooms within ${f.dist} km. Showing rooms up to ${$('#dist').value} km away.`, `${f.dist} किमी में कोई कमरा नहीं। ${$('#dist').value} किमी तक के कमरे दिखा रहे हैं।`)); }
      else { $('#dist').value = 80; render(); toast(L(`No rooms listed near ${state.origin.label} yet (closest is ${Math.round(min)} km). Listings are currently around Nagpur.`, `${state.origin.label} के पास अभी कोई कमरा नहीं (सबसे पास ${Math.round(min)} किमी)। अभी कमरे नागपुर के आसपास हैं।`)); }
    }
  }
  function setPickMode(on) {
    pickMode = on;
    if (on) {
      if (state.view === 'list') setView('split');
      if (!map) initMap();
      if (!map) { $('#coordForm').latitude.focus(); return; }
      document.getElementById('finder').scrollIntoView({ behavior: 'smooth' });
      toast(L('Tap the map where you are (or where you want a room).', 'मैप पर अपनी जगह (या जहाँ कमरा चाहिए) टैप करें।'));
    }
    $('#pickOnMap').setAttribute('aria-pressed', String(on));
    $('#map').classList.toggle('picking', on);
  }

  /* ---------- Listing form: map pin + photos ---------- */
  let lfMap = null, lfMarker = null, lfPin = null, lfVillageAuto = false;
  const PH_MAX = 4;
  const photoSets = { lf: [], ed: [] };
  function lfHint() {
    const h = $('#lfMapHint');
    if (lfPin) { h.textContent = L(`Pin set at ${lfPin.lat.toFixed(4)}, ${lfPin.lng.toFixed(4)}. Drag it to adjust.`, `पिन लगा: ${lfPin.lat.toFixed(4)}, ${lfPin.lng.toFixed(4)}। सही करने के लिए खींचें।`); h.classList.add('is-set'); }
    else { h.textContent = t('lf_map_hint'); h.classList.remove('is-set'); }
  }
  function initListMap() {
    if (!window.maplibregl) { $('#lfMap').hidden = true; $('#lfMapHint').textContent = 'Choose a suggested town, use your location or enter exact coordinates.'; return; }
    $('#lfMap').hidden = false;
    if (lfMap) { setTimeout(() => lfMap.resize(), 60); return; }
    const c = lfPin || state.origin;
    try { lfMap = new maplibregl.Map({ container: 'lfMap', style: styleUrl(), center: [c.lng, c.lat], zoom: lfPin ? 14 : 9, attributionControl: { compact: true } }); } catch { $('#lfMap').hidden = true; return; }
    lfMap.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    lfMap.on('click', (e) => setListPin(e.lngLat.lat, e.lngLat.lng, { reverse: true, fly: false }));
    lfMap.on('load', () => { lfMap.resize(); if (lfPin) placeListMarker(); $$('#lfMap .maplibregl-ctrl-attrib.maplibregl-compact-show').forEach(el => { el.classList.remove('maplibregl-compact-show'); el.removeAttribute('open'); }); });
  }
  function placeListMarker() {
    if (!lfMap) return;
    if (!lfMarker) {
      const el = document.createElement('div'); el.className = 'lf-pin';
      el.innerHTML = '<svg viewBox="0 0 24 24" stroke-width="1.5"><path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.6" fill="#fff" stroke="none"/></svg>';
      lfMarker = new maplibregl.Marker({ element: el, draggable: true, anchor: 'bottom' });
      lfMarker.on('dragend', () => { const p = lfMarker.getLngLat(); setListPin(p.lat, p.lng, { reverse: true, fly: false }); });
    }
    lfMarker.setLngLat([lfPin.lng, lfPin.lat]).addTo(lfMap);
  }
  async function setListPin(lat, lng, { zoom = 15, reverse = false, fly = true } = {}) {
    lfPin = { lat, lng }; lfHint(); placeListMarker();
    if (lfMap && fly) lfMap.flyTo({ center: [lng, lat], zoom, duration: 600 });
    const v = $('#lfVillage');
    if (reverse && (lfVillageAuto || !v.value.trim())) {
      const name = await reverseGeocode(lat, lng);
      if (name && (lfVillageAuto || !v.value.trim())) { v.value = name; lfVillageAuto = true; }
    }
  }
  function resetListForm() {
    lfPin = null; lfVillageAuto = false; photoSets.lf = [];
    if (lfMarker) lfMarker.remove();
    lfHint(); renderPhotos('lf');
  }
  function renderPhotos(k) {
    const list = photoSets[k], box = $(`#${k}Photos`);
    box.innerHTML = list.map((ph, i) => `<div class="ph${ph.status === 'up' ? ' is-up' : ''}${ph.status === 'err' ? ' is-err' : ''}">
      <img src="${ph.thumb}" alt="${L('Room photo', 'कमरे की फ़ोटो')} ${i + 1}">
      ${i === 0 && ph.status === 'ok' ? `<span class="ph-cover">${L('Cover', 'कवर')}</span>` : ''}
      ${ph.status !== 'ok' ? `<span class="ph-state">${ph.status === 'up' ? L('Uploading…', 'अपलोड…') : esc(ph.err || L('Failed', 'विफल'))}</span>` : ''}
      ${i > 0 && ph.status === 'ok' ? `<button type="button" class="ph-make-cover" data-cover="${ph.key}" aria-label="${L('Make cover photo', 'कवर फ़ोटो बनाएँ')}" title="${L('Make cover photo', 'कवर फ़ोटो बनाएँ')}"><i data-lucide="star"></i></button>` : ''}
      <button type="button" class="ph-rm" data-rmphoto="${ph.key}" aria-label="${L('Remove photo', 'फ़ोटो हटाएँ')}"><i data-lucide="x"></i></button></div>`).join('');
    box.hidden = !list.length;
    $(`#${k}PhotoEmpty`).hidden = list.length > 0;
    $(`#${k}PhotoBtns`).hidden = list.length >= PH_MAX;
    $(`#${k}PhotoCount`).textContent = `${list.length}/${PH_MAX}`;
    icons();
  }
  async function shrinkImage(file) {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url; });
      const k = Math.min(1, 1280 / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      return c.toDataURL('image/jpeg', 0.82);
    } finally { URL.revokeObjectURL(url); }
  }
  async function addPhotos(k, files) {
    const list = photoSets[k];
    files = files.filter(f => f && (f.type.startsWith('image/') || /\.(jpe?g|png|webp|heic|heif)$/i.test(f.name)));
    const room = PH_MAX - list.length;
    if (files.length > room) toast(L(`You can add up to ${PH_MAX} photos.`, `आप ज़्यादा से ज़्यादा ${PH_MAX} फ़ोटो जोड़ सकते हैं।`));
    for (const file of files.slice(0, Math.max(0, room))) {
      let data;
      try { data = await shrinkImage(file); } catch { toast(L('That photo could not be opened. Please try a JPG or PNG photo.', 'यह फ़ोटो खुल नहीं पाई। कृपया JPG या PNG फ़ोटो चुनें।')); continue; }
      const ph = { key: Math.random().toString(36).slice(2), thumb: data, status: 'up' };
      list.push(ph); renderPhotos(k);
      api('/api/uploads', 'POST', { data })
        .then((r) => { ph.url = r.url; ph.thumb = `${API}${r.url}`; ph.status = 'ok'; })
        .catch((ex) => { ph.status = 'err'; ph.err = ex.detail ? L('Failed', 'विफल') : L('Offline', 'ऑफ़लाइन'); if (ex.detail) toast(ex.detail); })
        .finally(() => renderPhotos(k));
    }
  }
  function onPhotoGridClick(k, e) {
    const x = e.target.closest('[data-rmphoto]');
    if (x) { photoSets[k] = photoSets[k].filter(ph => ph.key !== x.dataset.rmphoto); renderPhotos(k); return; }
    const c = e.target.closest('[data-cover]');
    if (c) { const l = photoSets[k], i = l.findIndex(ph => ph.key === c.dataset.cover); if (i > 0) { l.unshift(...l.splice(i, 1)); renderPhotos(k); } }
  }
  function bindPhotoPicker(k) {
    $$(`[data-pick="${k}"]`).forEach(inp => inp.addEventListener('change', (e) => { addPhotos(k, [...e.target.files]); e.target.value = ''; }));
    $(`#${k}Photos`).addEventListener('click', (e) => onPhotoGridClick(k, e));
    const drop = $(`[data-drop="${k}"]`);
    drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('is-drag'); });
    drop.addEventListener('dragleave', (e) => { if (!drop.contains(e.relatedTarget)) drop.classList.remove('is-drag'); });
    drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('is-drag'); addPhotos(k, [...(e.dataTransfer?.files || [])]); });
  }

  /* ---------- Owner: edit photos of a posted room ---------- */
  let edRoom = null;
  function openPhotoEditor(id) {
    const r = state.userRooms.find(x => x.id === id && x.mine); if (!r) return;
    edRoom = id;
    photoSets.ed = (r.images || []).map(u => ({ key: Math.random().toString(36).slice(2), url: u, thumb: `${API}${u}`, status: 'ok' }));
    $('#photoRoom').textContent = r.title; $('#photoErr').hidden = true;
    renderPhotos('ed');
    $('#photoForm button[type=submit]').disabled = false;
    $('#photoModal').showModal();
  }
  async function savePhotoEditor(e) {
    e.preventDefault();
    const err = (m) => { $('#photoErr').textContent = m; $('#photoErr').hidden = false; };
    if (photoSets.ed.some(ph => ph.status === 'up')) return err(L('Please wait, photos are still uploading.', 'कृपया रुकें, फ़ोटो अपलोड हो रही हैं।'));
    const btn = $('#photoForm button[type=submit]'); btn.disabled = true;
    try {
      const res = await api(`/api/listings/${edRoom}/images`, 'PUT', { images: photoSets.ed.filter(ph => ph.url).map(ph => ph.url) });
      const i = state.userRooms.findIndex(x => x.id === edRoom); if (i >= 0) state.userRooms[i] = hydrate(res);
    } catch (ex) { btn.disabled = false; return err(ex.detail ? String(Array.isArray(ex.detail) ? ex.detail[0].msg : ex.detail) : offlineMsg()); }
    $('#photoModal').close();
    render();
    if ($('#savedModal').open) { renderSaved(); icons(); }
    if ($('#roomModal').open) openRoom(edRoom);
    toast(L('Photos updated.', 'फ़ोटो अपडेट हो गईं।'));
  }

  /* ---------- Quick search ---------- */
  function setOrigin(o) { state.origin = o; pendingFit = true; render(); }
  function findPlace(q) {
    q = q.trim().toLowerCase(); if (!q) return null;
    return PLACES.find(p => p.name.toLowerCase() === q) || PLACES.find(p => p.name.toLowerCase().startsWith(q)) || PLACES.find(p => p.name.toLowerCase().includes(q));
  }
  function goFinder() { document.getElementById('finder').scrollIntoView({ behavior: 'smooth' }); }

  function syncChips(f) {
    const on = { cheap: f.rent <= 1500, now: f.avail === 'now' && !f.moveIn, family: f.types.length === 1 && f.types[0] === 'family', students: f.tenant === 'Students', short: f.stay === 'daily' };
    $$('.chip').forEach(c => c.classList.toggle('is-on', !!on[c.dataset.quick]));
  }
  function applyQuick(k) {
    const f = readFilters();
    const setRadio = (name, v) => { $(`input[name="${name}"][value="${v}"]`).checked = true; };
    if (k === 'cheap') { setRent(f.rent <= 1500 ? 4000 : 1500); }
    if (k === 'now') { $('#moveIn').value = ''; setRadio('avail', f.avail === 'now' ? 'all' : 'now'); }
    if (k === 'family') { const on = f.types.length === 1 && f.types[0] === 'family'; $$('input[name="type"]').forEach(i => (i.checked = !on && i.value === 'family')); }
    if (k === 'students') { setTenant(f.tenant === 'Students' ? 'any' : 'Students'); }
    if (k === 'short') { setRadio('stay', f.stay === 'daily' ? 'any' : 'daily'); }
    render();
  }

  function resetFilters() {
    setRadioVal('avail', 'now'); setRadioVal('stay', 'any');
    $('#moveIn').value = ''; setRent(4000); $('#dist').value = 40; setTenant('any');
    $$('input[name="type"], input[name="amen"]').forEach(i => (i.checked = false));
    $('#verified').checked = false; $('#food').checked = false;
    pendingFit = true; render();
  }
  const setRadioVal = (name, v) => { $(`input[name="${name}"][value="${v}"]`).checked = true; };

  /* ---------- Modes ---------- */
  function applyLang() {
    document.documentElement.lang = state.lang;
    $$('[data-i18n]').forEach(el => { const k = el.dataset.i18n; el.innerHTML = state.lang === 'hi' && HI[k] ? HI[k] : enDefaults[k]; });
    $$('[data-i18n-ph]').forEach(el => { const k = el.dataset.i18nPh; el.placeholder = state.lang === 'hi' && HI[k] ? HI[k] : enDefaults[k]; });
    $('#langBtn').textContent = state.lang === 'hi' ? 'EN' : 'हिं';
    $('#langBtn').setAttribute('aria-label', state.lang === 'hi' ? 'Switch to English' : 'हिंदी में देखें');
    buildControls(); renderAccount(); setAuthMode(authMode); icons();
  }
  function applyTheme() {
    document.documentElement.dataset.theme = state.theme;
    $('#themeBtn').innerHTML = `<i data-lucide="${state.theme === 'dark' ? 'sun' : 'moon'}"></i>`;
    icons();
    if (map) map.setStyle(styleUrl());
  }
  function applyLowData() {
    document.body.classList.toggle('low-data', state.lowData);
    $('#dataBtn').setAttribute('aria-pressed', state.lowData);
    if (state.lowData) $('#mapFallback').hidden = true;
    if (state.lowData && !map) $('#mapOff').hidden = false;
    else if (!state.lowData) initMap();
  }
  function setView(v) {
    state.view = v;
    $('#finderBody').dataset.view = v;
    $$('.seg-btn[data-view]').forEach(b => { const on = b.dataset.view === v; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on); });
    if (v !== 'list' && !map && !state.lowData) initMap();
    if (map) setTimeout(() => map.resize(), 60);
  }

  /* ---------- Events ---------- */
  function bind() {
    $('#mobileSaved').addEventListener('click', () => {
      $('.display-options').open = false; $('#openSaved').click();
    });
    $('#coordForm').addEventListener('submit', event => {
      event.preventDefault();
      const form = event.currentTarget;
      setOrigin({lat: Number(form.latitude.value), lng: Number(form.longitude.value), label: L('your coordinates', 'आपकी जगह')});
      widenIfEmpty(); setView('list');
    });
    $('#mapLibrary').addEventListener('load', () => {
      if (!state.lowData && state.view !== 'list') initMap();
      if ($('#listModal').open) initListMap();
    });
    $('#filters').addEventListener('input', (e) => {
      if (e.target.id === 'rent') { $('#rentNum').value = $('#rent').value; $('#qBudget').value = $('#rent').value; }
      if (e.target.id === 'rentNum') { const v = +e.target.value; if (v >= 500) { $('#rent').value = Math.min(15000, v); $('#qBudget').value = v; } else return; }
      render();
    });
    $('#rentNum').addEventListener('change', () => { setRent($('#rentNum').value); render(); });
    $('#dist').addEventListener('change', () => { pendingFit = true; render(); });
    $('#moveIn').addEventListener('input', () => { if ($('#moveIn').value) setRadioVal('avail', 'all'); render(); });
    $('#sortBy').addEventListener('change', render);
    $('#resetFilters').addEventListener('click', resetFilters);

    $('#cards').addEventListener('click', (e) => {
      const s = e.target.closest('[data-save]'); if (s) { e.stopPropagation(); toggleSave(+s.dataset.save); return; }
      const rb = e.target.closest('[data-rate]'); if (rb) { e.stopPropagation(); if (ratePop && ratePop.dataset.room === rb.dataset.rate) closeRatePop(); else openRatePop(+rb.dataset.rate, rb); return; }
      if (e.target.closest('[data-reset]')) { resetFilters(); return; }
      const c = e.target.closest('.card'); if (c) openRoom(+c.dataset.id);
    });
    $('#cards').addEventListener('keydown', (e) => { const c = e.target.closest('.card'); if (c && e.target === c && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openRoom(+c.dataset.id); } });
    $('#cards').addEventListener('mouseover', (e) => { const c = e.target.closest('.card'); if (c && state.hot !== +c.dataset.id) hot(+c.dataset.id, false); });
    $('#cards').addEventListener('mouseleave', () => hot(null));

    $('#quickForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      if ($('#qBudget').value) setRent($('#qBudget').value);
      const q = $('#qPlace').value.trim();
      if (!q) { render(); goFinder(); return; }
      let p = (heroPick && heroPick.name === q) ? heroPick : findPlace(q);
      if (!p) { const g = await geocode(q); if (g.length) p = g[0]; }
      if (p) { setOrigin({ lat: p.lat, lng: p.lng, label: p.origin ? 'Nagpur city centre' : p.name }); $('#qPlace').value = p.name; widenIfEmpty(); }
      else { toast(L(`We couldn't find “${q}”. Try a nearby town, or pick your spot on the map.`, `“${q}” नहीं मिला। पास का शहर लिखें या मैप पर अपनी जगह चुनें।`)); render(); }
      goFinder();
    });
    attachSuggest($('#qPlace'), (p) => { heroPick = p; });
    $('#nearMe').addEventListener('click', async () => {
      const btn = $('#nearMe'); btn.disabled = true;
      const loc = await locateMe();
      btn.disabled = false;
      if (!loc) { goFinder(); setTimeout(() => setPickMode(true), 500); return; }
      setOrigin({ lat: loc.lat, lng: loc.lng, label: loc.label });
      $('#qPlace').value = '';
      widenIfEmpty();
      goFinder();
    });
    $('#pickOnMap').addEventListener('click', () => setPickMode(!pickMode));
    $$('.chip').forEach(c => c.addEventListener('click', () => applyQuick(c.dataset.quick)));

    $$('.seg-btn[data-view]').forEach(b => b.addEventListener('click', () => setView(b.dataset.view)));
    $('#openFilters').addEventListener('click', () => $('#filters').classList.add('is-open'));
    $('#closeFilters').addEventListener('click', () => $('#filters').classList.remove('is-open'));
    $('#applyFilters').addEventListener('click', () => { $('#filters').classList.remove('is-open'); $('#results').scrollIntoView({ behavior: 'smooth' }); });

    $('#langBtn').addEventListener('click', () => { state.lang = state.lang === 'hi' ? 'en' : 'hi'; savePref('lang', state.lang); applyLang(); render(); });
    $('#themeBtn').addEventListener('click', () => { state.theme = state.theme === 'dark' ? 'light' : 'dark'; savePref('theme', state.theme); applyTheme(); });
    $('#dataBtn').addEventListener('click', () => { state.lowData = !state.lowData; savePref('lowData', state.lowData); applyLowData(); render(); toast(state.lowData ? (state.lang === 'hi' ? 'लो-डेटा मोड चालू: फ़ोटो छिपी हैं' : 'Low-data mode on: photos hidden to save mobile data') : (state.lang === 'hi' ? 'लो-डेटा मोड बंद' : 'Low-data mode off')); });
    $('#loadMapAnyway').addEventListener('click', initMap);

    // Dialogs
    $$('dialog').forEach(d => d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-close]')) d.close(); }));
    $('#roomBody').addEventListener('submit', onOccSubmit);
    $('#roomBody').addEventListener('click', (e) => { if (onOccClick(e) || onRateClick(e)) return; const s = e.target.closest('[data-save]'); if (s) toggleSave(+s.dataset.save); });
    window.addEventListener('scroll', placeRatePop, { passive: true }); window.addEventListener('resize', placeRatePop);
    bindAuth();
    $('#openSaved').addEventListener('click', () => { renderSaved(); icons(); $('#savedModal').showModal(); });
    $('#savedBody').addEventListener('submit', onOccSubmit);
    $('#savedBody').addEventListener('click', (e) => {
      if (onOccClick(e)) return;
      const s = e.target.closest('[data-save]'); if (s) { toggleSave(+s.dataset.save); return; }
      const u = e.target.closest('[data-unvisit]');
      if (u) {
        const id = +u.dataset.unvisit; u.disabled = true;
        api(`/api/visits/${id}`, 'DELETE').then(() => { state.visits = state.visits.filter(v => v.id !== id); renderSaved(); })
          .catch(() => { u.disabled = false; toast(offlineMsg()); });
        return;
      }
      const ul = e.target.closest('[data-unlist]');
      if (ul) {
        const id = +ul.dataset.unlist;
        if (!confirm(state.lang === 'hi' ? 'यह कमरा हटाएँ?' : 'Remove this listing? It will no longer appear in search.')) return;
        ul.disabled = true;
        api(`/api/listings/${id}`, 'DELETE').then(() => {
          state.userRooms = state.userRooms.filter(r => r.id !== id);
          state.saved.delete(id); state.visits = state.visits.filter(v => v.roomId !== id);
          renderStats(); refreshSavedViews(null);
          toast(state.lang === 'hi' ? 'कमरा हटा दिया गया।' : 'Listing removed.');
        }).catch(() => { ul.disabled = false; toast(offlineMsg()); });
        return;
      }
      const o = e.target.closest('[data-open]'); if (o) { $('#savedModal').close(); openRoom(+o.dataset.open); }
    });
    const openList = () => {
      if (!state.user) { requireAuth(openList, 'list'); return; }
      if (state.user.role !== 'owner') { toast(L('An owner account is required to list a room.', 'कमरा जोड़ने के लिए मालिक का खाता चाहिए।')); return; }
      const lf = $('#listForm');
      if (!lf.owner.value) lf.owner.value = state.user.name;
      if (!lf.phone.value) lf.phone.value = state.user.phone;
      $('#lfFrom').value = new Date().toISOString().slice(0, 10); $('#lfFrom').min = $('#lfFrom').value; $('#listErr').hidden = true;
      $('#listModal').showModal();
      initListMap();
    };
    $('#openList').addEventListener('click', openList);
    $('#openList2').addEventListener('click', openList);
    attachSuggest($('#lfVillage'), (p) => {
      lfVillageAuto = false;
      if (p.near && !$('#lfNear').value) $('#lfNear').value = p.near;
      setListPin(p.lat, p.lng, { zoom: 13, reverse: false });
    }, { excludeOrigin: true });
    $('#lfVillage').addEventListener('input', () => { lfVillageAuto = false; });
    $('#lfLocate').addEventListener('click', async () => {
      const b = $('#lfLocate'); b.disabled = true;
      const loc = await locateMe({ quiet: true });
      b.disabled = false;
      if (loc) { setListPin(loc.lat, loc.lng, { zoom: loc.approx ? 11 : 15, reverse: true, approx: loc.approx }); if (loc.approx) toast(L('Approximate location from your network. Tap the map to place the pin exactly.', 'नेटवर्क से अनुमानित जगह मिली। सही जगह के लिए मैप पर टैप करें।')); }
      else toast(L('Location is not available here. Tap the map to place your room.', 'यहाँ लोकेशन उपलब्ध नहीं है। मैप पर टैप करके कमरे की जगह चुनें।'));
    });
    bindPhotoPicker('lf'); bindPhotoPicker('ed');
    $('#photoForm').addEventListener('submit', savePhotoEditor);
    $('#listForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const form = e.target, err = $('#listErr');
      const bad = (m) => { err.textContent = m; err.hidden = false; err.scrollIntoView({ block: 'nearest' }); };
      if (!form.checkValidity()) { form.reportValidity(); return bad(L('Please fill every field correctly (phone must be 10 digits).', 'कृपया सभी जानकारी सही भरें (फ़ोन 10 अंक)।')); }
      const fd = new FormData(form);
      const village = fd.get('village').trim();
      if (photoSets.lf.some(ph => ph.status === 'up')) return bad(L('Please wait, photos are still uploading.', 'कृपया रुकें, फ़ोटो अपलोड हो रही हैं।'));
      const submitBtn = form.querySelector('button[type=submit]'); submitBtn.disabled = true;
      // Location: pin on map, else known place, else look the name up
      let pos = lfPin;
      const lat = $('#manualLat').value, lng = $('#manualLng').value;
      if (lat || lng) {
        if (lat === '' || lng === '') { submitBtn.disabled = false; return bad('Enter both latitude and longitude.'); }
        pos = {lat: Number(lat), lng: Number(lng)};
      }
      if (!pos) { const p = exactPlace(village); if (p && !p.origin) pos = { lat: p.lat, lng: p.lng }; }
      if (!pos) { const g = await geocode(village); if (g.length) pos = { lat: g[0].lat, lng: g[0].lng }; }
      if (!pos) { submitBtn.disabled = false; return bad(L('We could not find this village. Please tap the map to drop a pin on your room.', 'यह गाँव नहीं मिला। कृपया मैप पर टैप करके कमरे की जगह चुनें।')); }
      const known = exactPlace(village);
      let room;
      try {
        const saved = await api('/api/listings', 'POST', {
          title: fd.get('title').trim(), type: fd.get('lftype') || 'single', village, near: (fd.get('near') || '').trim() || (known && known.near) || '',
          lat: +pos.lat.toFixed(6), lng: +pos.lng.toFixed(6), tenant: fd.get('lftenant') || 'Any',
          rent: +fd.get('rent'), deposit: fd.get('deposit') === '' ? null : Number(fd.get('deposit')), available_from: fd.get('from'), amenities: fd.getAll('lfamen'),
          owner: fd.get('owner').trim(), phone: fd.get('phone'), images: photoSets.lf.filter(ph => ph.url).map(ph => ph.url),
        });
        room = hydrate({ ...saved, mine: true });
      } catch (ex) {
        submitBtn.disabled = false;
        if (ex.status === 401) return;
        return bad(ex.detail || offlineMsg());
      }
      submitBtn.disabled = false;
      state.userRooms.push(room);
      form.reset(); resetListForm(); $('#listModal').close();
      renderStats(); render();
      toast(L('Room submitted for review. Track it in your owner dashboard.', 'कमरा समीक्षा के लिए भेज दिया गया है।'));
      location.assign('/account.html');
    });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') $('#filters').classList.remove('is-open'); });
  }

  window.GaonGhar = {state, api, openAuth, loadState, render, renderAccount, toast, openRoom, renderSaved, renderAcctDialog};
  /* ---------- Init ---------- */
  buildControls();
  bind();
  applyLang();
  document.documentElement.dataset.theme = state.theme;
  $('#themeBtn').innerHTML = `<i data-lucide="${state.theme === 'dark' ? 'sun' : 'moon'}"></i>`;
  $('#savedCount').textContent = state.saved.size;
  renderStats();
  document.body.classList.toggle('low-data', state.lowData);
  $('#dataBtn').setAttribute('aria-pressed', state.lowData);
  render();

  // Load persisted data, then start the map with the saved low-data preference
  (async () => {
    try {
      const s = await loadState();
      if (state.user) applyPrefs(s.prefs || {});
      const query = new URLSearchParams(location.search);
      if (query.get('signin') === '1' && !state.user) openAuth();
      if (query.has('room')) openRoom(Number(query.get('room')));
      if (query.get('list') === '1') $('#openList').click();
      renderAccount();
      renderStats();
      render();
    } catch (err) {
      console.warn(err);
      toast(state.lang === 'hi' ? 'सर्वर से कनेक्ट नहीं हो पाया — सेव किए कमरे अभी नहीं दिखेंगे।' : "Couldn't reach the server — saved rooms and your listings can't load right now.");
    }
    if (state.lowData) $('#mapOff').hidden = false; else if (state.view !== 'list') initMap();
    icons();
  })();
})();
