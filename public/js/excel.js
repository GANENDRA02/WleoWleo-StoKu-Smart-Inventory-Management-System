// Impor, ubah, dan unduh Excel. Dimuat setelah app.js.
const KUNCI_XL = 'stokExcel';
const KOLOM = {
  kode: ['kode', 'kode barang', 'sku'], nama: ['nama', 'nama barang', 'barang', 'produk', 'nama produk'],
  kategori: ['kategori'], rak: ['rak', 'lokasi', 'lokasi rak'], stok: ['stok', 'stock', 'qty', 'jumlah', 'stok awal'],
  min: ['min', 'minimum', 'stok minimum'], beli: ['beli', 'harga beli', 'modal'], jual: ['jual', 'harga jual']
};
const ANGKA = ['stok', 'min', 'beli', 'jual'];
let excel = null; // { wb, sheet, head, map, header, rows }

function angka(v) {
  if (typeof v === 'number') return v;
  const s = String(v ?? '').trim();
  if (/^-?\d+(\.\d{1,2})?$/.test(s)) return Number(s);
  return Number(s.replace(/[^\d,-]/g, '').replace(',', '.')) || 0;
}

function bacaExcel(wb) {
  for (const sheet of wb.SheetNames) {
    const ws = wb.Sheets[sheet];
    if (!ws['!ref']) continue;
    const awal = XLSX.utils.decode_range(ws['!ref']);
    const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', range: { s: { r: 0, c: 0 }, e: awal.e } });
    for (let head = 0; head < Math.min(10, aoa.length); head++) {
      const header = aoa[head].map(h => String(h).trim());
      const map = {};
      for (const [f, alias] of Object.entries(KOLOM)) {
        const c = header.findIndex(h => alias.includes(h.toLowerCase()));
        if (c >= 0) map[f] = c;
      }
      if (map.nama === undefined) continue;
      const barang = [], rows = [], pakai = new Set();
      for (let r = head + 1; r < aoa.length; r++) {
        const ambil = f => map[f] === undefined ? '' : aoa[r][map[f]];
        const nama = String(ambil('nama')).trim();
        if (!nama || /^total\b/i.test(nama)) continue;
        let kode = String(ambil('kode')).trim();
        if (!kode || pakai.has(kode.toUpperCase())) kode = saranKode(nama, pakai);
        pakai.add(kode.toUpperCase());
        const lain = {};
        header.forEach((h, c) => { if (h && !Object.values(map).includes(c)) lain[h] = aoa[r][c]; });
        barang.push({ kode, nama, kategori: String(ambil('kategori')), rak: String(ambil('rak')),
          stok: angka(ambil('stok')), min: map.min === undefined ? 5 : angka(ambil('min')),
          beli: angka(ambil('beli')), jual: angka(ambil('jual')), baris: r, lain });
        rows.push(r);
      }
      return { info: { wb, sheet, head, map, header, rows }, barang };
    }
  }
  return null;
}

function simpanExcel() {
  try {
    const { wb, ...info } = excel;
    localStorage.setItem(KUNCI_XL, JSON.stringify({ ...info, file: XLSX.write(wb, { type: 'base64', bookType: 'xlsx' }) }));
  } catch (e) {
    localStorage.removeItem(KUNCI_XL);
    pesan('File terlalu besar untuk disimpan. Unduh sebelum menutup halaman.');
  }
}

try {
  const s = JSON.parse(localStorage.getItem(KUNCI_XL));
  if (s) excel = { ...s, wb: XLSX.read(s.file, { type: 'base64' }) };
} catch (e) {}

// File dengan nama lain berarti pembukuan baru: kosongkan penjualan dan biaya.
function resetKeuangan(nama) {
  if (data.namaFile !== nama) Object.assign(data, { jual: [], biaya: [], namaFile: nama });
}

$('fileExcel').onchange = async e => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const hasil = bacaExcel(XLSX.read(await file.arrayBuffer(), { raw: true }));
    if (!hasil || !hasil.barang.length) return pesan('Tidak ditemukan kolom "Nama Barang" beserta isinya.');
    $('infoExcel').textContent = `${hasil.barang.length} barang terbaca dari sheet "${hasil.info.sheet}". Daftar barang dan pesanan di web akan diganti.${data.namaFile !== file.name ? ' Riwayat keuangan akan direset.' : ''}`;
    $('pakaiExcel').hidden = false;
    $('pakaiExcel').onclick = () => {
      excel = hasil.info;
      data.barang = hasil.barang;
      data.pesanan = [];
      resetKeuangan(file.name);
      kosongkan();
      catat('Impor ' + file.name);
      simpan();
      simpanExcel();
      $('pakaiExcel').hidden = true;
      pesan('Data Excel dipakai.');
    };
  } catch (err) {
    pesan('File tidak bisa dibaca.');
  }
  e.target.value = '';
};

$('unduhExcel').onclick = () => {
  let x = excel, barang = data.barang;
  if (!x) {
    const header = ['Kode', 'Nama Barang', 'Kategori', 'Rak', 'Stok', 'Stok Minimum', 'Harga Beli', 'Harga Jual'];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([header]), 'Barang');
    x = { wb, sheet: 'Barang', head: 0, header, rows: [], map: Object.fromEntries(Object.keys(KOLOM).map((f, i) => [f, i])) };
    barang = barang.map(({ baris, lain, ...b }) => b);
  }
  const ws = x.wb.Sheets[x.sheet];
  const range = XLSX.utils.decode_range(ws['!ref']);
  const tulis = (r, c, v, num) => {
    const a = XLSX.utils.encode_cell({ r, c });
    const lama = ws[a];
    if (num ? lama && angka(lama.v) === v : String(lama?.v ?? '') === String(v)) return;
    ws[a] = { t: typeof v === 'number' ? 'n' : 's', v, ...(lama?.z && { z: lama.z }) };
    range.e.r = Math.max(range.e.r, r);
    range.e.c = Math.max(range.e.c, c);
  };
  for (const f of Object.keys(KOLOM)) {
    if (x.map[f] === undefined && barang.some(b => b[f])) {
      x.map[f] = x.header.length;
      x.header.push(f);
      tulis(x.head, x.map[f], f);
    }
  }
  const dipakai = new Set(barang.map(b => b.baris));
  for (const r of x.rows) {
    if (!dipakai.has(r)) for (let c = 0; c <= range.e.c; c++) delete ws[XLSX.utils.encode_cell({ r, c })];
  }
  for (const b of barang) {
    if (b.baris === undefined) b.baris = range.e.r + 1;
    for (const [f, c] of Object.entries(x.map)) tulis(b.baris, c, b[f] ?? '', ANGKA.includes(f));
    for (const [h, v] of Object.entries(b.lain || {})) tulis(b.baris, x.header.indexOf(h), v);
  }
  x.rows = barang.map(b => b.baris);
  ws['!ref'] = XLSX.utils.encode_range(range);
  const log = XLSX.utils.aoa_to_sheet([['Riwayat'], ...data.riwayat.map(r => [r])]);
  if (!x.wb.Sheets['Riwayat StoKu']) XLSX.utils.book_append_sheet(x.wb, log, 'Riwayat StoKu');
  else x.wb.Sheets['Riwayat StoKu'] = log;
  unduhRapi(x.wb, x.sheet, x.head).catch(() => pesan('Gagal membuat file Excel.'));
  if (excel) { simpan(); simpanExcel(); }
};

// Tampilan tabel pada file unduhan.
const isiWarna = argb => ({ type: 'pattern', pattern: 'solid', fgColor: { argb } });

function rapikan(ws, h) {
  let akhir = h;
  ws.eachRow((row, n) => { akhir = Math.max(akhir, n); });
  const kolom = ws.getRow(h).cellCount;
  const garis = { style: 'thin', color: { argb: 'FFBFC5CE' } };
  for (let c = 1; c <= kolom; c++) {
    const judul = String(ws.getCell(h, c).value ?? '');
    const uang = /beli|jual|harga|modal/i.test(judul);
    let lebar = judul.length;
    for (let r = h; r <= akhir; r++) {
      const sel = ws.getCell(r, c);
      // style diganti utuh supaya tidak menular ke sel lain
      sel.style = {
        numFmt: r > h && uang ? '"Rp"#,##0' : sel.numFmt,
        font: { name: 'Arial', size: 10, bold: r === h, color: { argb: r === h ? 'FFFFFFFF' : 'FF1F2937' } },
        border: { top: garis, left: garis, bottom: garis, right: garis },
        alignment: { vertical: 'middle', horizontal: r === h ? 'center' : undefined },
        fill: r === h ? isiWarna('FF1F4E78') : (r - h) % 2 === 0 ? isiWarna('FFEAF1F8') : { type: 'pattern', pattern: 'none' }
      };
      lebar = Math.max(lebar, String(sel.value ?? '').length + (uang ? 4 : 0));
    }
    ws.getColumn(c).width = Math.min(Math.max(lebar + 3, 10), 70);
  }
  ws.views = [{ state: 'frozen', ySplit: h }];
  ws.autoFilter = { from: { row: h, column: 1 }, to: { row: akhir, column: kolom } };
  ws.pageSetup = { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 };
}

async function unduhRapi(wb, sheet, head) {
  const buku = new ExcelJS.Workbook();
  await buku.xlsx.load(XLSX.write(wb, { type: 'array', bookType: 'xlsx' }));
  rapikan(buku.getWorksheet(sheet), head + 1);
  rapikan(buku.getWorksheet('Riwayat StoKu'), 1);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([await buku.xlsx.writeBuffer()]));
  a.download = 'StoKu-baru.xlsx';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// Usulan AI: ditampilkan dulu, diterapkan hanya setelah disetujui.
function cekUsulan(teks) {
  let u;
  try { u = JSON.parse(teks.slice(teks.indexOf('{'), teks.lastIndexOf('}') + 1)); } catch (e) { return ''; }
  if (!Array.isArray(u.aksi)) return '';
  const jalan = [], baris = [];
  const kodeAda = new Set(data.barang.map(b => b.kode.toUpperCase()));
  for (const a of u.aksi) {
    const b = data.barang.find(x => x.kode === a?.kode);
    const isi = {}, lain = {};
    for (const [k, v] of Object.entries(a?.isi || {})) {
      if (ANGKA.includes(k)) { if (Number.isFinite(Number(v)) && Number(v) >= 0) isi[k] = Number(v); }
      else if (k in KOLOM && k !== 'kode') isi[k] = String(v).trim();
      else if (excel?.header.includes(k) && !(k in KOLOM)) lain[k] = v;
    }
    if (isi.nama === '') delete isi.nama;
    const semua = Object.entries({ ...isi, ...lain });
    if (a?.op === 'hapus' && b) {
      baris.push(`Hapus ${b.nama} (${b.kode})`);
      jalan.push(() => {
        data.barang = data.barang.filter(x => x !== b);
        data.pesanan = data.pesanan.filter(p => p.kode !== b.kode);
      });
    } else if (a?.op === 'ubah' && b && semua.length) {
      baris.push(`${b.nama}: ` + semua.map(([k, v]) => `${k} ${(k in isi ? b[k] : b.lain?.[k]) ?? '-'} → ${v}`).join(', '));
      jalan.push(() => { Object.assign(b, isi); b.lain = { ...b.lain, ...lain }; });
    } else if (a?.op === 'tambah' && isi.nama) {
      const kode = saranKode(isi.nama, kodeAda);
      baris.push(`Tambah ${kode}: ` + semua.map(([k, v]) => `${k} ${v}`).join(', '));
      jalan.push(() => data.barang.push({ kode, kategori: '', rak: '', stok: 0, min: 5, beli: 0, jual: 0, ...isi, lain }));
    }
  }
  if (!jalan.length) return 'Usulan perubahan tidak valid. Coba tulis lebih jelas, sebutkan kode barang.';
  tampilKonfirmasi(`Usulan AI (${jalan.length} perubahan):\n${baris.join('\n')}${sambungan ? '\nFile Excel asli ikut diubah.' : ''}`, () => {
    jalan.forEach(f => f());
    catat(`Perubahan AI disetujui: ${baris.join('; ')}`);
    pesan('Perubahan diterapkan.');
    simpan();
    tulisAsli();
  });
  return 'Cek usulan perubahan di bawah, lalu setujui atau tolak.';
}

tampil();
