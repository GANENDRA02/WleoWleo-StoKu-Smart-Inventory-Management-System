const KUNCI = 'stokGudang'; 
    let data = { barang: [], riwayat: [] };
    let editKode = null;
    let semuaRiwayat = false; 

    try {
      data = JSON.parse(localStorage.getItem(KUNCI)) || data;
    } catch (e) {}
    data.jual = data.jual || [];
    data.biaya = data.biaya || [];
    data.pesanan = data.pesanan || []; 

    const $ = id => document.getElementById(id);
    const form = $('form');
    const input = form.elements;

    const aman = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');

    const rp = n => (n < 0 ? '-' : '') + 'Rp' + Math.abs(n || 0).toLocaleString('id-ID');

    const pesan = teks => $('pesan').textContent = teks;

    function simpan() {
      try {
        localStorage.setItem(KUNCI, JSON.stringify(data));
      } catch (e) {
        pesan('Data tidak bisa disimpan di browser ini.');
      }
      tampil();
    }

    function catat(teks) {
      data.riwayat.unshift(new Date().toLocaleString('id-ID') + ' - ' + teks);
    }

    function tampil() {
      const q = $('cari').value.toLowerCase();
      const daftar = data.barang.filter(b =>
        [b.kode, b.nama, b.kategori, b.rak].join(' ').toLowerCase().includes(q)
      );

      const kosong = data.barang.length
        ? 'Tidak ada barang yang cocok.'
        : 'Belum ada barang. Isi formulir di atas untuk menambahkan.';

      $('isi').innerHTML = daftar.map(b => `
        <tr class="${b.stok <= b.min ? 'menipis' : ''}" data-kode="${aman(b.kode)}">
          <td>${aman(b.kode)}</td>
          <td>${aman(b.nama)}</td>
          <td>${aman(b.kategori)}</td>
          <td>${aman(b.rak)}</td>
          <td><b>${b.stok}</b>${b.stok <= b.min ? ' (menipis)' : ''}</td>
          <td>${rp(b.beli)}</td>
          <td>${rp(b.jual)}</td>
          <td>
            <input type="number" min="1" value="1" aria-label="Jumlah">
            <button data-a="masuk">Masuk</button>
            <button data-a="keluar">Keluar</button>
          </td>
          <td>
            <button data-a="ubah">Ubah</button>
            <button class="hapus" data-a="hapus">Hapus</button>
          </td>
        </tr>`).join('') || `<tr><td colspan="9">${kosong}</td></tr>`;

      const total = data.barang.reduce((n, b) => n + b.stok, 0);
      const tipis = data.barang.filter(b => b.stok <= b.min).length;
      $('ringkasan').innerHTML = `
        <span><b>${data.barang.length}</b>jenis barang</span>
        <span><b>${total}</b>total unit</span>
        <span><b>${tipis}</b>stok menipis</span>`;

      const perlu = data.barang
        .filter(b => b.stok <= b.min && b.tolak !== b.stok && !data.pesanan.some(p => p.kode === b.kode))
        .sort((a, b) => (a.stok > 0) - (b.stok > 0) || (b.min - b.stok) - (a.min - a.stok));
      $('restock').innerHTML = perlu.map(b => `
        <tr data-kode="${aman(b.kode)}">
          <td>${aman(b.nama)} (${aman(b.kode)})</td>
          <td>${b.stok} / ${b.min}${b.stok === 0 ? ' (habis)' : ''}</td>
          <td><input type="number" min="1" value="${Math.max(b.min * 2 - b.stok, 1)}" aria-label="Jumlah pesan"></td>
          <td><button data-a="setuju">Setujui</button> <button class="hapus" data-a="tolak">Tolak</button></td>
        </tr>`).join('') || '<tr><td colspan="4">Belum ada barang yang perlu dipesan.</td></tr>';

      $('pesanan').innerHTML = data.pesanan.map((p, i) => {
        const b = data.barang.find(x => x.kode === p.kode);
        return `<li>${aman(b.nama)}: ${p.jumlah} unit
          <button data-i="${i}" data-a="terima">Barang diterima</button>
          <button data-i="${i}" data-a="batal" class="hapus">Batalkan</button></li>`;
      }).join('') || '<li>Belum ada pesanan.</li>';

      const omzet = data.jual.reduce((n, j) => n + j.jumlah * j.jual, 0);
      const modal = data.jual.reduce((n, j) => n + j.jumlah * j.beli, 0);
      const biaya = data.biaya.reduce((n, x) => n + x.nilai, 0);
      $('laba').innerHTML = [['Penjualan', omzet], ['Modal terjual', modal], ['Keuntungan kotor', omzet - modal],
        ['Biaya operasional', biaya], ['Keuntungan bersih', omzet - modal - biaya]]
        .map(([n, v]) => `<span>${n}<b>${rp(v)}</b></span>`).join('');

      const produk = {};
      for (const j of data.jual) {
        const x = produk[j.nama] = produk[j.nama] || { unit: 0, omzet: 0, laba: 0 };
        x.unit += j.jumlah;
        x.omzet += j.jumlah * j.jual;
        x.laba += j.jumlah * (j.jual - j.beli);
      }
      $('perProduk').innerHTML = Object.entries(produk).map(([nama, x]) =>
        `<tr><td>${aman(nama)}</td><td>${x.unit}</td><td>${rp(x.omzet)}</td><td>${rp(x.laba)}</td></tr>`
      ).join('') || '<tr><td colspan="4">Belum ada penjualan.</td></tr>';

      $('biaya').innerHTML = data.biaya.map((x, i) =>
        `<li>${aman(x.ket)}: ${rp(x.nilai)} <button class="hapus" data-i="${i}">Hapus</button></li>`
      ).join('');

      for (const tabel of document.querySelectorAll('table')) {
        const judul = [...tabel.querySelectorAll('th')].map(th => th.textContent);
        for (const tr of tabel.tBodies[0].rows) {
          [...tr.cells].forEach((td, i) => { if (td.colSpan === 1) td.dataset.label = judul[i]; });
        }
      }

      $('judulRiwayat').textContent = semuaRiwayat ? 'Seluruh riwayat' : '20 riwayat terakhir';
      $('tblRiwayat').textContent = semuaRiwayat ? 'Tampilkan 20 terakhir' : `Seluruh riwayat (${data.riwayat.length})`;
      $('riwayat').innerHTML =
        data.riwayat.slice(0, semuaRiwayat ? undefined : 20).map((r, i) => `<li>${aman(r)} <button type="button" data-i="${i}">Ubah waktu</button></li>`).join('') || '<li>Belum ada transaksi.</li>';
    }

    function kosongkan() {
      editKode = null;
      form.reset();
      input.kode.readOnly = false;
      input.stok.disabled = false;
      $('judulForm').textContent = 'Tambah barang';
      $('batal').hidden = true;
    }

    form.onsubmit = e => {
      e.preventDefault();

      const kode = input.kode.value.trim();
      const nama = input.nama.value.trim();
      if (!kode || !nama) return pesan('Isi kode dan nama barang.');

      const isian = {
        kode,
        nama,
        kategori: input.kategori.value.trim(),
        rak: input.rak.value.trim(),
        min: Number(input.min.value),
        beli: Number(input.beli.value),
        jual: Number(input.jual.value)
      };

      if (editKode) {
        Object.assign(data.barang.find(b => b.kode === editKode), isian);
      } else {
        if (data.barang.some(b => b.kode.toLowerCase() === kode.toLowerCase())) {
          return pesan('Kode ' + kode + ' sudah dipakai.');
        }
        const stok = Number(input.stok.value);
        data.barang.push({ ...isian, stok });
        catat(`${nama} ditambahkan, stok awal ${stok}`);
      }

      kosongkan();
      pesan(nama + ' disimpan.');
      simpan();
    };

    $('isi').onclick = e => {
      const tombol = e.target.closest('button');
      if (!tombol) return;

      const baris = tombol.closest('tr');
      const b = data.barang.find(x => x.kode === baris.dataset.kode);
      const aksi = tombol.dataset.a;

      if (aksi === 'ubah') {
        kosongkan();
        editKode = b.kode;
        for (const k of ['kode', 'nama', 'kategori', 'rak', 'min', 'stok', 'beli', 'jual']) {
          input[k].value = b[k] ?? 0;
        }
        input.kode.readOnly = true;
        input.stok.disabled = true;
        $('judulForm').textContent = 'Ubah barang';
        $('batal').hidden = false;
        form.scrollIntoView();
        return;
      }

      if (aksi === 'hapus') {
        if (!tombol.dataset.yakin) {
          tombol.dataset.yakin = '1';
          tombol.textContent = 'Yakin hapus?';
          return;
        }
        data.barang = data.barang.filter(x => x !== b);
        data.pesanan = data.pesanan.filter(p => p.kode !== b.kode);
        if (editKode === b.kode) kosongkan();
        catat(b.nama + ' dihapus');
        pesan(b.nama + ' dihapus.');
      } else {
        const jumlah = Number(baris.querySelector('input').value);
        if (!Number.isInteger(jumlah) || jumlah < 1) {
          return pesan('Jumlah harus bilangan bulat minimal 1.');
        }
        if (aksi === 'keluar' && jumlah > b.stok) {
          return pesan(`Stok ${b.nama} hanya ${b.stok}.`);
        }
        b.stok += aksi === 'masuk' ? jumlah : -jumlah;
        catat(`${b.nama} ${aksi} ${jumlah}, sisa ${b.stok}`);
        pesan(`${b.nama} ${aksi} ${jumlah}.`);
        if (aksi === 'keluar') {
          if (b.jual > 0) data.jual.push({ nama: b.nama, jumlah, beli: b.beli || 0, jual: b.jual });
          else pesan(`${b.nama} keluar ${jumlah}, tidak dihitung sebagai penjualan karena harga jual belum diisi.`);
        }
      }

      simpan();
    };

    $('restock').onclick = e => {
      const tombol = e.target.closest('button');
      if (!tombol) return;
      const baris = tombol.closest('tr');
      const b = data.barang.find(x => x.kode === baris.dataset.kode);
      if (tombol.dataset.a === 'setuju') {
        const jumlah = Number(baris.querySelector('input').value);
        if (!Number.isInteger(jumlah) || jumlah < 1) return pesan('Jumlah harus bilangan bulat minimal 1.');
        data.pesanan.push({ kode: b.kode, jumlah });
        catat(`Restock ${b.nama} ${jumlah} unit disetujui`);
        pesan(`Restock ${b.nama} disetujui.`);
      } else {
        b.tolak = b.stok;
        catat(`Restock ${b.nama} ditolak`);
        pesan(`Restock ${b.nama} ditolak.`);
      }
      simpan();
    };

    $('pesanan').onclick = e => {
      const tombol = e.target.closest('button');
      if (!tombol) return;
      const [p] = data.pesanan.splice(Number(tombol.dataset.i), 1);
      const b = data.barang.find(x => x.kode === p.kode);
      if (tombol.dataset.a === 'terima') {
        b.stok += p.jumlah;
        catat(`${b.nama} masuk ${p.jumlah}, sisa ${b.stok}`);
        pesan(`${b.nama} diterima, stok ${b.stok}.`);
      } else {
        catat(`Pesanan ${b.nama} dibatalkan`);
        pesan(`Pesanan ${b.nama} dibatalkan.`);
      }
      simpan();
    };

    let alasan = '';

    function statusAI(online, pesanGagal = '') {
      alasan = pesanGagal;
      $('statusAI').textContent = online === null ? 'AI: Mengecek...' : online ? 'AI: Online' : 'AI: Offline';
      $('statusAI').className = online ? 'utama' : '';
    }

    // Server membatasi instruksi 8.000 karakter, jadi yang dikirim ringkasan.
    function buatKonteks(tanya = '') {
      const MAKS = 7500;
      const kata = tanya.toLowerCase().split(/[^a-z0-9-]+/)
        .filter(k => k.length > 2 && !/^(stok|barang|berapa|yang|ada|apa|dan)$/.test(k));
      const terjual = {};
      for (const j of data.jual) terjual[j.nama] = (terjual[j.nama] || 0) + j.jumlah;
      const omzet = data.jual.reduce((n, j) => n + j.jumlah * j.jual, 0);
      const modal = data.jual.reduce((n, j) => n + j.jumlah * j.beli, 0);
      const biaya = data.biaya.reduce((n, x) => n + x.nilai, 0);
      const unit = data.barang.reduce((n, b) => n + b.stok, 0);
      const habis = data.barang.filter(b => b.stok === 0).length;
      const menipis = data.barang.filter(b => b.stok > 0 && b.stok <= b.min).length;

      let teks = 'Kamu asisten gudang. Jawab singkat dalam bahasa Indonesia, teks biasa, hanya berdasarkan data ini. Jika pengguna meminta data diubah, balas HANYA JSON: {"aksi":[{"op":"ubah|tambah|hapus","kode":"...","isi":{"stok":1}}]}. Kunci isi: nama, kategori, rak, stok, min, beli, jual, atau nama kolom tambahan. Perubahan menunggu persetujuan pengguna. Jika ada data yang tidak disertakan, katakan begitu, jangan anggap tidak ada.\n'
        + `Jenis barang: ${data.barang.length}, total unit: ${unit}, habis: ${habis}, menipis: ${menipis}\n`
        + `Penjualan: ${omzet}, modal terjual: ${modal}, biaya operasional: ${biaya}, laba bersih: ${omzet - modal - biaya}\n`;

      const tambah = (judul, baris, batas) => {
        teks += judul + '\n';
        let n = 0;
        while (n < baris.length && teks.length + baris[n].length < batas) teks += baris[n++] + '\n';
        if (n < baris.length) teks += `(${baris.length - n} lagi tidak disertakan)\n`;
      };

      tambah('Pesanan menunggu (kode: jumlah):', data.pesanan.map(p => `${p.kode}: ${p.jumlah}`), teks.length + 600);
      tambah('Biaya:', data.biaya.map(x => `${x.ket}: ${x.nilai}`), teks.length + 500);
      tambah('Riwayat terbaru:', data.riwayat, teks.length + 1200);

      const skor = b => kata.some(k => [b.kode, b.nama, b.kategori, b.rak].join(' ').toLowerCase().includes(k)) ? 0
        : b.stok <= b.min ? 1 : 2;
      const barang = [...data.barang]
        .sort((a, b) => skor(a) - skor(b) || (terjual[b.nama] || 0) - (terjual[a.nama] || 0))
        .map(b => [b.kode, b.nama, b.kategori || '-', b.rak || '-', b.stok, b.min, b.beli, b.jual, terjual[b.nama] || 0, ...Object.entries(b.lain || {}).map(x => x.join('='))].join('|'));
      tambah('Barang (kode|nama|kategori|rak|stok|minimum|beli|jual|terjual):', barang, MAKS);
      return teks;
    }

    async function tanyaAI(messages, system = buatKonteks(messages[0].content)) {
      const res = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages, system }),
        signal: AbortSignal.timeout(45000)
      });
      const hasil = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(`${res.status} ${hasil.error || ''}`);
      if (!hasil.text) throw new Error('jawaban kosong');
      statusAI(true);
      return hasil.text;
    }

    async function cekAI() {
      statusAI(null);
      try { await tanyaAI([{ content: 'Balas: ok' }], 'Balas singkat.'); }
      catch (e) { statusAI(false, e.message); }
    }
    $('statusAI').onclick = async () => {
      await cekAI();
      pesan(alasan ? 'AI offline: ' + alasan : 'AI tersambung.');
    };
    window.addEventListener('offline', () => statusAI(false, 'tidak ada internet'));
    window.addEventListener('online', cekAI);
    cekAI();

    const daftarNama = list => list.map(b => `${b.nama} (${b.stok}, rak ${b.rak || '-'})`).join(', ') || 'tidak ada';

    function analisisLokal() {
      const keluar = {};
      for (const r of data.riwayat.slice(0, 50)) {
        const m = r.match(/ - (.+) keluar (\d+), sisa/);
        if (m) keluar[m[1]] = (keluar[m[1]] || 0) + Number(m[2]);
      }
      const laris = Object.entries(keluar).sort((a, b) => b[1] - a[1]).slice(0, 3);
      return `Habis: ${daftarNama(data.barang.filter(b => b.stok === 0))}
Menipis: ${daftarNama(data.barang.filter(b => b.stok > 0 && b.stok <= b.min))}
Paling banyak keluar (dari 50 riwayat terakhir): ${laris.map(x => `${x[0]} ${x[1]} unit`).join(', ') || 'belum ada data'}`;
    }

    function jawabLokal(q) {
      q = q.toLowerCase();
      const cocok = data.barang.filter(b => q.includes(b.nama.toLowerCase()) || q.split(/\W+/).includes(b.kode.toLowerCase()));
      if (cocok.length) return daftarNama(cocok);
      if (/habis|menipis|restock|pesan|laris|analisis/.test(q)) return analisisLokal();
      return 'Mode sederhana hanya bisa menjawab soal barang habis, menipis, laris, atau nama/kode barang.';
    }

    const catatanGagal = e => `\n(AI tidak tersambung: ${e.message}. Ini jawaban mode sederhana.)`;

    $('analisa').onclick = async () => {
      $('analisa').disabled = true;
      $('analisis').textContent = 'Menganalisis...';
      try {
        $('analisis').textContent = await tanyaAI([{ role: 'user', content: 'Analisis stok: risiko, barang laris atau lambat, dan tindakan yang disarankan.' }]);
      } catch (e) {
        $('analisis').textContent = analisisLokal() + catatanGagal(e);
      }
      $('analisa').disabled = false;
    };

    $('tanya').onsubmit = async e => {
      e.preventDefault();
      const kolom = e.target.querySelector('input');
      const tombol = e.target.querySelector('button');
      const q = kolom.value.trim();
      if (!q || tombol.disabled) return;
      kolom.value = '';
      tombol.disabled = true;
      const tulis = teks => {
        $('chat').append('\n' + teks);
        $('chat').scrollTop = $('chat').scrollHeight;
      };
      tulis('Kamu: ' + q);
      $('konfirmasi').hidden = true;
      if (cekPerintah(q)) {
        tulis('Asisten: Cek dulu konfirmasi di bawah ini.');
        tombol.disabled = false;
        return;
      }
      try {
        const jawab = await tanyaAI([{ role: 'user', content: q }]);
        tulis('Asisten: ' + (cekUsulan(jawab) || jawab));
      } catch (err) {
        tulis('Asisten: ' + jawabLokal(q) + catatanGagal(err));
      }
      tombol.disabled = false;
    };

    let aksiTunggu = null;
    let klikPertama = 0;

    function tampilKonfirmasi(teks, aksi) {
      aksiTunggu = aksi;
      klikPertama = 0;
      $('draf').innerHTML = '';
      $('ya').textContent = 'Ya';
      $('konfirmasi').querySelector('p').textContent = teks;
      $('konfirmasi').hidden = false;
    }

    function bacaBarang(q) {
      const pola = /(?:\b(harga\s*(?:modal|beli)|harga\s*jual|modal|beli|harga|jual|stok)(?:nya)?\s*(?:[:=]|adalah\b|sebanyak\b)?\s*)?(?<![\w.,-])(?:rp\.?\s*)?(\d+(?:[.,]\d+)*)(?:\s*(rb|ribu|k)\b)?(?!\w|\s*(?:ml|gr|gram|g|kg|liter|l)\b)(?:\s*(?:pcs|buah|porsi|biji|bungkus|unit)\b)?/gi;
      const sambung = /^(?:[\s,;:.&+-]|(?:dan|lalu|terus|kemudian|serta|juga|dengan|yang|untuk|barang|produk|baru|ya|dong)\b)+|(?:[\s,;:.&+-]|\b(?:dengan|yang|dan|ya|dong))+$/gi;
      const teks = q.replace(/\n/g, ' ')
        .replace(/^.*?(?:\b(?:tambah(?:kan|in)?|menambah(?:kan)?|nambah(?:in)?|masukkan|masukin|input|daftarkan)\b|\b(?:barang|produk|menu)\s+baru\b)(?:\s+(?:barang|produk|menu))?(?:\s+baru)?/i, '');

      const hasil = [];
      let akhir = 0, barang = null;
      for (const m of teks.matchAll(pola)) {
        const nama = teks.slice(akhir, m.index).replace(sambung, '');
        akhir = m.index + m[0].length;
        if (nama) hasil.push(barang = { nama, jual: 0, beli: 0, stok: 0 });
        if (!barang) continue;
        const kunci = (m[1] || '').toLowerCase();
        const nilai = m[3] ? Number(m[2].replace(',', '.')) * 1000 : Number(m[2].replace(/[.,]/g, ''));
        barang[kunci.includes('stok') ? 'stok' : /modal|beli/.test(kunci) ? 'beli' : 'jual'] = nilai;
      }
      for (const sisa of teks.slice(akhir).split(/,|\b(?:dan|lalu|terus)\b/i)) {
        const nama = sisa.replace(sambung, '');
        if (nama) hasil.push({ nama, jual: 0, beli: 0, stok: 0 });
      }
      return hasil;
    }

    function saranKode(nama, terpakai) {
      const kata = nama.toUpperCase().split(/\s+/);
      const awalan = kata.length > 1 ? kata.map(k => k[0]).join('').slice(0, 3) : kata[0].slice(0, 3);
      let n = 1, kode;
      do kode = awalan + '-' + String(n++).padStart(3, '0');
      while (terpakai.has(kode));
      terpakai.add(kode);
      return kode;
    }

    function cekHarga(jual, beli) {
      const catatan = !jual || !beli ? ' Harga belum lengkap!' : jual < beli ? ' Awas, rugi!' : '';
      return `Konfirmasi: modal ${rp(beli)}, jual ${rp(jual)}, untung ${jual && beli ? rp(jual - beli) : '-'} per unit.${catatan}`;
    }

    $('draf').oninput = e => {
      const kotak = e.target.closest('fieldset');
      const nilai = n => Number(kotak.querySelector(`[name=${n}]`).value) || 0;
      if (e.target.name === 'kode') e.target.dataset.manual = '1';
      const kolomKode = kotak.querySelector('[name=kode]');
      if (e.target.name === 'nama') {
        const nama = e.target.value.trim();
        kotak.querySelector('legend').textContent = nama;
        if (nama && !kolomKode.dataset.manual) {
          const lain = [...$('draf').querySelectorAll('[name=kode]')].filter(x => x !== kolomKode).map(x => x.value);
          kolomKode.value = saranKode(nama, new Set([...data.barang.map(b => b.kode), ...lain].map(k => k.toUpperCase())));
        }
      }
      kotak.querySelector('.cek').textContent = cekHarga(nilai('jual'), nilai('beli'));
      klikPertama = 0;
      $('ya').textContent = 'Ya';
    };

    function cekBanyak(q) {
      if (q.includes('?')) return false;
      const adaModal = /modal|harga\s*beli/i.test(q);
      const mauTambah = /\b(tambah(kan|in)?|menambah(kan)?|nambah(in)?|masukkan|masukin|input|daftarkan)\b|\b(barang|produk|menu)\s+baru\b/i.test(q);
      if (!adaModal && !mauTambah) return false;
      if (!adaModal && data.barang.some(b => ` ${q.toLowerCase()} `.includes(` ${b.nama.toLowerCase()} `))) return false;
      const semua = bacaBarang(q);
      if (!semua.length) return false;

      const namaAda = new Set(data.barang.map(b => b.nama.toLowerCase()));
      const baru = [], lewat = [];
      for (const b of semua) {
        const n = b.nama.toLowerCase();
        if (namaAda.has(n)) lewat.push(b.nama);
        else { namaAda.add(n); baru.push(b); }
      }
      const catatan = lewat.length ? ` Dilewati karena sudah ada: ${lewat.join(', ')}.` : '';

      tampilKonfirmasi(`${baru.length} barang baru.${catatan} Periksa nama, kode, stok, dan harga (0 berarti belum diisi), lalu klik Ya dua kali.`, () => {
        const kotak = [...$('draf').children];
        const kode = kotak.map(k => k.querySelector('[name=kode]').value.trim());
        const semuaKode = [...data.barang.map(b => b.kode), ...kode].map(k => k.toLowerCase());
        const nama = kotak.map(k => k.querySelector('[name=nama]').value.trim());
        const semuaNama = [...data.barang.map(b => b.nama), ...nama].map(n => n.toLowerCase());
        if (nama.includes('') || new Set(semuaNama).size !== semuaNama.length) {
          $('konfirmasi').querySelector('p').textContent = 'Ada nama yang kosong atau sudah dipakai. Ubah dulu.';
          return false;
        }
        if (kode.includes('') || new Set(semuaKode).size !== semuaKode.length) {
          $('konfirmasi').querySelector('p').textContent = 'Ada kode yang kosong atau sudah dipakai. Ubah dulu.';
          return false;
        }
        baru.forEach((b, i) => {
          const stok = Math.max(0, Math.floor(Number(kotak[i].querySelector('[name=stok]').value) || 0));
          data.barang.push({ kode: kode[i], nama: nama[i], kategori: '', rak: '', min: 5, stok,
            beli: Number(kotak[i].querySelector('[name=beli]').value) || 0,
            jual: Number(kotak[i].querySelector('[name=jual]').value) || 0 });
          catat(`${nama[i]} ditambahkan, stok awal ${stok}`);
        });
        pesan(baru.length + ' barang disimpan.');
        simpan();
      });

      const terpakai = new Set(data.barang.map(b => b.kode.toUpperCase()));
      $('draf').innerHTML = baru.map(b => `
        <fieldset>
          <legend>${aman(b.nama)}</legend>
          <label>Harga jual <input name="jual" type="number" min="0" value="${b.jual}"></label>
          <label>Harga modal <input name="beli" type="number" min="0" value="${b.beli}"></label>
          <label>Nama barang <input name="nama" value="${aman(b.nama)}"></label>
          <label>Kode <input name="kode" value="${aman(saranKode(b.nama, terpakai))}"></label>
          <label>Stok awal <input name="stok" type="number" min="0" value="${b.stok}"></label>
          <p class="cek" style="grid-column:1/-1;margin:0">${cekHarga(b.jual, b.beli)}</p>
        </fieldset>`).join('');
      if (!baru.length) {
        $('konfirmasi').hidden = true;
        pesan('Semua barang itu sudah ada.');
      }
      return true;
    }

    function cekPerintah(q) {
      if (/\b(ubah|ganti|hapus|naikkan|turunkan|koreksi|perbarui|update)\b/i.test(q)) return false;
      if (cekBanyak(q)) return true;
      const t = q.toLowerCase();
      if (!/\b(tambah\w*|restock|restok|pesan)\b/.test(t)) return false;
      const lolos = x => x.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const ada = x => new RegExp(`(^|\\W)${lolos(x)}($|\\W)`).test(t);
      const b = [...data.barang].sort((x, y) => y.nama.length - x.nama.length)
        .find(x => ada(x.nama) || ada(x.kode));

      if (!b) {
        const m = q.match(/^\s*(?:tolong\s+)?(?:tambah(?:kan)?|restock|restok)\s+(?:barang\s+)?(?:baru\s+)?(.+)/i);
        if (!m || q.includes('?')) return false;
        tampilKonfirmasi(`"${m[1]}" belum ada di daftar (stok 0). Buka formulir tambah barang?`, () => {
          kosongkan();
          buka('barang');
          input.nama.value = m[1];
          input.kode.focus();
        });
        return true;
      }

      const restock = /\b(restock|restok|pesan)\b/.test(t);
      const sisa = t.replace(b.nama.toLowerCase(), ' ').replace(b.kode.toLowerCase(), ' ');
      const angka = sisa.match(/\b\d+\b/);
      const jumlah = angka ? Number(angka[0]) : Math.max(b.min * 2 - b.stok, 1);
      if (jumlah < 1) return false;
      const dipesan = data.pesanan.filter(x => x.kode === b.kode).reduce((n, x) => n + x.jumlah, 0);
      const tanya = restock ? `Setujui pesanan restock ${jumlah} unit?` : `Tambah stok ${jumlah} unit sekarang?`;

      tampilKonfirmasi(`${b.nama} (${b.kode}): stok ${b.stok}, minimum ${b.min}, sedang dipesan ${dipesan}. ${cekHarga(b.jual || 0, b.beli || 0)} ${tanya}`, () => {
        if (!data.barang.includes(b)) return pesan('Barang sudah dihapus.');
        if (restock) {
          data.pesanan.push({ kode: b.kode, jumlah });
          catat(`Restock ${b.nama} ${jumlah} unit disetujui`);
          pesan(`Restock ${b.nama} disetujui, cek menu Restock.`);
        } else {
          b.stok += jumlah;
          catat(`${b.nama} masuk ${jumlah}, sisa ${b.stok}`);
          pesan(`Stok ${b.nama} sekarang ${b.stok}.`);
        }
        simpan();
      });
      return true;
    }

    $('ya').onclick = () => {
      if (!klikPertama) {
        klikPertama = Date.now();
        $('ya').textContent = $('draf').children.length ? 'Harga sudah benar? Klik lagi' : 'Klik sekali lagi';
        return;
      }
      if (Date.now() - klikPertama < 600) return;
      if (aksiTunggu() === false) {
        klikPertama = 0;
        $('ya').textContent = 'Ya';
        return;
      }
      $('konfirmasi').hidden = true;
    };
    $('tidak').onclick = () => {
      $('konfirmasi').hidden = true;
      pesan('Dibatalkan.');
    };

    $('formBiaya').onsubmit = e => {
      e.preventDefault();
      const f = e.target.elements;
      data.biaya.push({ ket: f.ket.value.trim(), nilai: Number(f.nilai.value) });
      e.target.reset();
      simpan();
    };
    $('biaya').onclick = e => {
      if (!e.target.dataset.i) return;
      data.biaya.splice(Number(e.target.dataset.i), 1);
      simpan();
    };

    function waktuDari(r) {
      const [h, b, t, j = 0, m = 0, d = 0] = r.split(' - ')[0].match(/\d+/g).map(Number);
      return new Date(t, b - 1, h, j, m, d);
    }

    $('riwayat').onclick = e => {
      const tombol = e.target.closest('button');
      if (!tombol) return;
      const i = Number(tombol.dataset.i);
      const li = tombol.closest('li');
      const r = data.riwayat[i];

      if (tombol.dataset.a === 'batal') return tampil();
      if (tombol.dataset.a === 'simpan') {
        const nilai = li.querySelector('input').value;
        if (!nilai) return pesan('Isi tanggal dan jam dulu.');
        data.riwayat[i] = new Date(nilai).toLocaleString('id-ID') + r.slice(r.indexOf(' - '));
        data.riwayat.sort((a, b) => waktuDari(b) - waktuDari(a));
        pesan('Waktu riwayat diubah.');
        return simpan();
      }

      const w = waktuDari(r);
      const lokal = new Date(w - w.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
      li.innerHTML = `${aman(r.slice(r.indexOf(' - ') + 3))}<br>
        <input type="datetime-local" value="${lokal}" aria-label="Tanggal dan jam">
        <button type="button" class="utama" data-i="${i}" data-a="simpan">Simpan</button>
        <button type="button" data-i="${i}" data-a="batal">Batal</button>`;
    };

    const nav = document.querySelector('nav');
    function buka(menu) {
      for (const s of document.querySelectorAll('main section')) s.hidden = s.id !== 'm-' + menu;
      for (const t of nav.children) t.toggleAttribute('aria-current', t.dataset.m === menu);
      pesan('');
    }
    nav.onclick = e => e.target.dataset.m && buka(e.target.dataset.m);
    buka('dashboard');

    $('batal').onclick = kosongkan;
    $('cari').oninput = tampil;
    $('tblRiwayat').onclick = () => { semuaRiwayat = !semuaRiwayat; tampil(); };
    tampil();
