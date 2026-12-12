/* Sample listings around Nagpur district (Maharashtra). Coordinates are approximate town centres. */
window.GG_DATA = (function () {
  const PLACES = [
    { name: "Nagpur (city centre)", lat: 21.1458, lng: 79.0882, origin: true },
    { name: "Kalmeshwar", lat: 21.2326, lng: 78.9187, near: "MIDC Kalmeshwar" },
    { name: "Saoner", lat: 21.3858, lng: 78.9203, near: "Saoner bus stand" },
    { name: "Hingna", lat: 21.0676, lng: 78.9853, near: "Hingna MIDC" },
    { name: "Butibori", lat: 20.9350, lng: 78.9400, near: "Butibori MIDC" },
    { name: "Kamptee", lat: 21.2236, lng: 79.1969, near: "Kamptee railway station" },
    { name: "Mauda", lat: 21.1550, lng: 79.3900, near: "NTPC Mauda" },
    { name: "Umred", lat: 20.8530, lng: 79.3260, near: "Umred market" },
    { name: "Katol", lat: 21.2700, lng: 78.5850, near: "Katol college road" },
    { name: "Ramtek", lat: 21.3950, lng: 79.3270, near: "Ramtek temple road" },
    { name: "Parseoni", lat: 21.3820, lng: 79.1580, near: "Parseoni chowk" },
    { name: "Kuhi", lat: 21.0130, lng: 79.3500, near: "Kuhi gram panchayat" },
    { name: "Bhiwapur", lat: 20.7700, lng: 79.5100, near: "Bhiwapur bus stand" },
    { name: "Kondhali", lat: 21.1330, lng: 78.6200, near: "NH-53 highway" },
    { name: "Khapa", lat: 21.4220, lng: 78.9800, near: "Khapa river ghat" },
    { name: "Wadi", lat: 21.1500, lng: 78.9900, near: "Wadi naka" },
    { name: "Mouda Khurd", lat: 21.1800, lng: 79.3500, near: "primary health centre" },
    { name: "Narkhed", lat: 21.4700, lng: 78.5300, near: "Narkhed junction" }
  ];

  const TYPES = [
    { id: "single", label: "Single room", hi: "सिंगल कमरा" },
    { id: "shared", label: "Shared room", hi: "साझा कमरा" },
    { id: "family", label: "Family house", hi: "पारिवारिक घर" },
    { id: "pg", label: "PG / Hostel", hi: "पीजी / हॉस्टल" },
    { id: "farm", label: "Farm stay", hi: "खेत आवास" }
  ];

  const AMENITIES = [
    { id: "water", label: "24h water", hi: "24 घंटे पानी", icon: "droplets" },
    { id: "toilet", label: "Attached toilet", hi: "अटैच्ड शौचालय", icon: "bath" },
    { id: "kitchen", label: "Kitchen", hi: "रसोई", icon: "cooking-pot" },
    { id: "power", label: "Power backup", hi: "बिजली बैकअप", icon: "zap" },
    { id: "wifi", label: "Wi‑Fi / signal", hi: "वाई-फाई", icon: "wifi" },
    { id: "parking", label: "Bike parking", hi: "पार्किंग", icon: "bike" },
    { id: "furnished", label: "Furnished", hi: "फर्निश्ड", icon: "bed" },
    { id: "bus", label: "Near bus stop", hi: "बस स्टॉप पास", icon: "bus" }
  ];

  const OWNERS = ["Sunita Patil", "Ramesh Wankhede", "Kavita Thakre", "Prakash Bhoyar", "Anil Meshram", "Shobha Gaikwad", "Vijay Raut", "Meena Dhote", "Sanjay Kale", "Rekha Chaudhari", "Ganesh Ingle", "Lata Borkar", "Dinesh Sontakke", "Pushpa Nimje", "Mahesh Tidke"];

  const IMG = {
    single: ["img/room1.jpg", "img/room4.jpg", "img/room6.jpg"],
    shared: ["img/room2.jpg", "img/room4.jpg", "img/room1.jpg"],
    family: ["img/room3.jpg", "img/room4.jpg", "img/room2.jpg"],
    pg: ["img/room5.jpg", "img/room2.jpg", "img/room4.jpg"],
    farm: ["img/room3.jpg", "img/room1.jpg", "img/room4.jpg"]
  };

  const TITLES = {
    single: ["Quiet room with window to fields", "Upstairs room, separate entrance", "Clean single room near {near}", "Simple room in owner's house"],
    shared: ["Twin-sharing room near {near}", "Shared room for 2, low rent", "Bed in shared room, meals optional"],
    family: ["1BHK house with courtyard", "Small family home near {near}", "2-room house with verandah"],
    pg: ["Student PG near {near}", "Three-bed shared hostel room", "PG with on-site warden, {near}"],
    farm: ["Farmhouse room among orchards", "Peaceful farm stay near {near}"]
  };

  // Seeded random so the sample data is stable across reloads
  let s = 20261025;
  const r = () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
  const pick = (a) => a[Math.floor(r() * a.length)];

  const RENT = { single: [900, 2600], shared: [600, 1500], family: [2200, 6500], pg: [1500, 4000], farm: [1800, 4500] };
  const TENANT = { single: ["Working men", "Students", "Women", "Any"], shared: ["Students", "Working men"], family: ["Family"], pg: ["Students", "Women", "Working men"], farm: ["Family", "Any"] };

  const today = new Date(); today.setHours(0, 0, 0, 0);
  const addDays = (n) => { const d = new Date(today); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };

  const rooms = [];
  let id = 1;
  PLACES.filter(p => !p.origin).forEach((p) => {
    const n = 2 + Math.floor(r() * 2);
    for (let i = 0; i < n; i++) {
      const type = pick(TYPES).id;
      const [lo, hi] = RENT[type];
      const rent = Math.round((lo + r() * (hi - lo)) / 50) * 50;
      const roll = r();
      const status = roll < 0.55 ? "now" : roll < 0.85 ? "soon" : "occupied";
      const from = status === "now" ? addDays(0) : status === "soon" ? addDays(2 + Math.floor(r() * 30)) : addDays(35 + Math.floor(r() * 40));
      const amen = AMENITIES.filter(() => r() < 0.5).map(a => a.id);
      if (!amen.includes("water") && r() < 0.6) amen.push("water");
      const daily = (type === "single" || type === "farm") && r() < 0.45;
      rooms.push({
        id: id++,
        title: pick(TITLES[type]).replace("{near}", p.near),
        type,
        village: p.name,
        near: p.near,
        lat: p.lat + (r() - 0.5) * 0.03,
        lng: p.lng + (r() - 0.5) * 0.03,
        rent,
        perDay: daily ? Math.max(200, Math.round(rent / 12 / 10) * 10) : null,
        deposit: Math.round(rent * (1 + Math.floor(r() * 2)) / 100) * 100,
        status,
        from,
        amen,
        tenant: pick(TENANT[type]),
        food: r() < 0.3,
        verified: (r(), false),
        // No sample ratings: real ratings come from signed-in users via the API.
        // (Two r() calls kept so every other generated field stays identical.)
        rating: (r(), null),
        reviews: (r(), 0),
        size: type === "family" ? 350 + Math.floor(r() * 300) : 100 + Math.floor(r() * 120),
        owner: pick(OWNERS),
        phone: "98" + String(10000000 + Math.floor(r() * 89999999)),
        listed: addDays(-Math.floor(r() * 60)),
        imgs: IMG[type]
      });
    }
  });

  return { PLACES, TYPES, AMENITIES, rooms, IMG };
})();
