// Menulis langsung ke file .xlsx asli (File System Access API). Dimuat setelah excel.js.
var sambungan = null; // { handle, tanda: waktu ubah terakhir yang diketahui StoKu }

function gudang(mode, aksi) {
  return new Promise((ok, gagal) => {
    const db = indexedDB.open('stoku', 1);
    db.onupgradeneeded = () => db.result.createObjectStore('b');
    db.onerror = () => gagal(db.error);
    db.onsuccess = () => {
      const r = aksi(db.result.transaction('b', mode).objectStore('b'));
      r.onsuccess = () => ok(r.result);
      r.onerror = () => gagal(r.error);
    };
  });
}

function statusAsli() {
  $('simpanAsli').hidden = !sambungan;
  $('statusAsli').textContent = !window.showOpenFilePicker
    ? 'Browser ini belum bisa menulis ke file asli. Pakai Unduh Excel baru.'
    : sambungan ? `Terhubung ke ${sambungan.handle.name}. Perubahan AI yang disetujui langsung disimpan ke file ini.` : '';
}

async function tulisAsli() {
  if (!sambungan) return;
  const { handle, tanda } = sambungan;
  try {
    // harus dipanggil pertama, selagi klik pengguna masih berlaku
    if (await handle.requestPermission({ mode: 'readwrite' }) !== 'granted') return pesan('Izin menulis ditolak. File asli belum berubah.');
    const file = await handle.getFile();
    if (file.lastModified !== tanda) return pesan('File diubah di luar StoKu, jadi tidak ditimpa. Hubungkan ulang filenya.');
    const isiFile = await file.arrayBuffer();
    const lama = bacaExcel(XLSX.read(isiFile, { raw: true }));
    const { sheet, header, map } = lama.info;
    const buku = new ExcelJS.Workbook();
    await buku.xlsx.load(isiFile);
    const ws = buku.getWorksheet(sheet);
    const per = new Map(lama.barang.map(b => [b.baris, b]));

    for (const b of data.barang) {
      const a = per.get(b.baris);
      if (b.baris === undefined) b.baris = ws.rowCount;
      const tulis = (c, v) => {
        const sel = ws.getCell(b.baris + 1, c + 1);
        if (!a) sel.style = { ...ws.getCell(b.baris, c + 1).style };
        sel.value = v;
      };
      for (const [f, c] of Object.entries(map)) if (!a || a[f] !== b[f]) tulis(c, b[f] ?? '');
      for (const [h, v] of Object.entries(b.lain || {})) {
        const c = header.indexOf(h);
        if (c >= 0 && (!a || String(a.lain[h] ?? '') !== String(v ?? ''))) tulis(c, v);
      }
    }
    const masihAda = new Set(data.barang.map(b => b.baris));
    for (const a of lama.barang) {
      if (!masihAda.has(a.baris)) ws.getRow(a.baris + 1).eachCell(sel => { sel.value = null; });
    }

    const hasil = await buku.xlsx.writeBuffer();
    const aliran = await handle.createWritable();
    await aliran.write(hasil);
    await aliran.close();
    sambungan.tanda = (await handle.getFile()).lastModified;
    await gudang('readwrite', s => s.put(sambungan, 'asli'));
    simpan();
    pesan('Tersimpan ke file asli: ' + handle.name);
  } catch (e) {
    pesan('Gagal menulis ke file. Tutup file itu di Excel, lalu klik Simpan ke file asli.');
  }
}

$('hubungExcel').hidden = !window.showOpenFilePicker;
$('hubungExcel').onclick = async () => {
  try {
    const [handle] = await showOpenFilePicker({ types: [{ description: 'Excel (.xlsx)',
      accept: { 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'] } }] });
    const file = await handle.getFile();
    const hasil = bacaExcel(XLSX.read(await file.arrayBuffer(), { raw: true }));
    if (!hasil || !hasil.barang.length) return pesan('Tidak ditemukan kolom "Nama Barang" beserta isinya.');
    $('infoExcel').textContent = `${hasil.barang.length} barang terbaca dari ${file.name}. Data di web akan diganti, dan salinan cadangan diunduh.${data.namaFile !== file.name ? ' Riwayat keuangan akan direset.' : ''}`;
    $('pakaiExcel').hidden = true;
    $('pakaiAsli').hidden = false;
    $('pakaiAsli').onclick = async () => {
      if (await handle.requestPermission({ mode: 'readwrite' }) !== 'granted') return pesan('Izin menulis ditolak.');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(file);
      a.download = 'cadangan-' + file.name;
      a.click();
      excel = hasil.info;
      data.barang = hasil.barang;
      data.pesanan = [];
      resetKeuangan(file.name);
      sambungan = { handle, tanda: file.lastModified };
      kosongkan();
      catat('Hubungkan ' + file.name);
      simpan();
      simpanExcel();
      await gudang('readwrite', s => s.put(sambungan, 'asli'));
      $('pakaiAsli').hidden = true;
      statusAsli();
      pesan('File terhubung.');
    };
  } catch (e) {
    if (e.name !== 'AbortError') pesan('File tidak bisa dibuka.');
  }
};
$('simpanAsli').onclick = tulisAsli;

// Unggah biasa mengganti data, jadi sambungan ke file asli diputus.
$('pakaiExcel').addEventListener('click', () => {
  sambungan = null;
  gudang('readwrite', s => s.delete('asli'));
  statusAsli();
});

gudang('readonly', s => s.get('asli')).then(s => { sambungan = s || null; statusAsli(); }).catch(statusAsli);
