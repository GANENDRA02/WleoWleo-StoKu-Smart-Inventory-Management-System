(() => {
  const el = s => document.querySelector(s);
  const atur = { animasi: !matchMedia('(prefers-reduced-motion: reduce)').matches, waktu: true };
  try { Object.assign(atur, JSON.parse(localStorage.getItem('stokTampilan'))); } catch (e) {}

  function terapkan() {
    const jam = new Date().getHours();
    const w = !atur.waktu ? 'siang'
      : jam >= 5 && jam < 10 ? 'pagi'
      : jam >= 10 && jam < 15 ? 'siang'
      : jam >= 15 && jam < 18 ? 'sore' : 'malam';
    document.documentElement.dataset.waktu = w;
    document.documentElement.classList.toggle('diam', !atur.animasi);
    el('.alam').style.backgroundImage = `url(img/langit-${w}.png)`;
    el('.darat').style.backgroundImage = `url(img/darat-${w}.png)`;
    el('#tblAnimasi').textContent = 'Animasi: ' + (atur.animasi ? 'On' : 'Off');
    el('#tblAnimasi').setAttribute('aria-pressed', atur.animasi);
    el('#tblWaktu').textContent = 'Waktu: ' + (atur.waktu ? 'Auto' : 'Off');
    el('#tblWaktu').setAttribute('aria-pressed', atur.waktu);
  }

  for (const [id, kunci] of [['#tblAnimasi', 'animasi'], ['#tblWaktu', 'waktu']]) {
    el(id).onclick = () => {
      atur[kunci] = !atur[kunci];
      try { localStorage.setItem('stokTampilan', JSON.stringify(atur)); } catch (e) {}
      terapkan();
    };
  }
  setInterval(terapkan, 60000);
  document.addEventListener('visibilitychange', terapkan);
  terapkan();
})();
