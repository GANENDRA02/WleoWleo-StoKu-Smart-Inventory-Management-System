(() => {
  const grup = { gudang: ['dashboard', 'barang', 'restock', 'riwayat'], uang: ['laba'], ai: ['analis', 'chat'], upload: ['excel'] };
  const ket = {
    dashboard: 'Lihat keadaan gudang sekilas.', barang: 'Tambah dan kelola barang.',
    restock: 'Pesan ulang stok yang menipis.', riwayat: 'Jejak transaksi terakhir.',
    laba: 'Pantau penjualan dan biaya.', excel: 'Unggah atau unduh data.',
    analis: 'Minta AI membaca stokmu.', chat: 'Tanya AI soal stok.'
  };
  const menuKiri = document.querySelector('nav');
  const tab = $('tab');
  let aktif = 'dashboard';

  function selaras(menu) {
    aktif = menu;
    const g = Object.keys(grup).find(k => grup[k].includes(menu));
    for (const b of menuKiri.children) b.hidden = !grup[g].includes(b.dataset.m);
    for (const b of tab.children) b.toggleAttribute('aria-current', b.dataset.g === g);
    menuKiri.hidden = !menuKiri.querySelector('button:not([hidden])');
    $('ket').textContent = ket[menu];
  }
  const pergi = menu => { buka(menu); selaras(menu); };

  menuKiri.addEventListener('click', e => e.target.dataset.m && selaras(e.target.dataset.m));
  tab.onclick = e => e.target.dataset.g && pergi(grup[e.target.dataset.g][0]);
  document.querySelector('.bawah').onclick = e => {
    const t = e.target.closest('[data-ke]');
    if (t) pergi(t.dataset.ke);
  };
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.matches('input, textarea, select')) return;
    const arah = { q: -1, e: 1 }[e.key.toLowerCase()];
    if (!arah) return;
    const nama = Object.keys(grup);
    const i = nama.findIndex(g => grup[g].includes(aktif));
    pergi(grup[nama[(i + arah + nama.length) % nama.length]][0]);
  });

  function kabar() {
    $('kabar').innerHTML = data.riwayat.slice(0, 4)
      .map(r => `<li>${aman(r.slice(r.indexOf(' - ') + 3))}</li>`).join('')
      || '<li>Belum ada transaksi. Tambah barang di menu Barang.</li>';
    $('jmlTipis').textContent = data.barang.filter(b => b.stok <= b.min).length;
  }
  new MutationObserver(kabar).observe($('riwayat'), { childList: true });
  kabar();
  selaras(aktif);
})();
