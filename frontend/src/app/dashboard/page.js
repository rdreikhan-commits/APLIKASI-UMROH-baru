'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Navbar from '@/components/Navbar';
import Sidebar from '@/components/Sidebar';
import Toast from '@/components/Toast';
import OverviewPanel from '@/components/panels/OverviewPanel';
import { MaskapaiPanel, HotelPanel, AgentPanel, KaryawanPanel, MitraPanel, LayananPanel } from '@/components/panels/MasterDataPanels';
import { PengeluaranPanel, PemasukanPanel, BonusAgentPanel, LaporanKeuanganPanel } from '@/components/panels/KeuanganPanels';
import DokumenSuratPanel from '@/components/panels/DokumenSuratPanel';
import ManasikAdminPanel from '@/components/panels/ManasikAdminPanel';
import { InventoryPanel, DistribusiPanel, PengajuanPanel } from '@/components/panels/AdminPerlengkapanPanels';
import { DataDiriPanel, TagihanPanel, ManasikJamaahPanel } from '@/components/panels/JamaahPanels';
import { KompasKiblatPanel } from '@/components/panels/KompasKiblatPanel';
import { AkunPanel, RegisterJamaahPanel, ManifestPanel } from '@/components/panels/AkunJamaahPanels';
import { PromoBannerPanel, ArticlePanel } from '@/components/panels/PromoBlogPanels';
import api from '@/lib/api';

const formatRp = (n) => 'Rp ' + Number(n).toLocaleString('id-ID');
const formatDate = (d) => d ? new Date(d).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '-';
const badgeClass = (s) => `badge badge-${s?.replace('waiting_payment', 'waiting')}`;

// ══════════════════════════════════════
// JADWAL SHOLAT REALTIME
// ══════════════════════════════════════
function JadwalSholat() {
  const [times, setTimes] = useState(null);
  const [city, setCity] = useState('');
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const tick = setInterval(() => setNow(new Date()), 1000);
    const fallback = (lat = -6.2, lng = 106.8, c = 'Jakarta') => {
      setCity(c);
      fetch(`https://api.aladhan.com/v1/timings/${Math.floor(Date.now() / 1000)}?latitude=${lat}&longitude=${lng}&method=20`)
        .then(r => r.json()).then(d => setTimes(d.data?.timings)).catch(() => {});
    };
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        pos => fallback(pos.coords.latitude, pos.coords.longitude, 'Lokasi Anda'),
        () => fallback()
      );
    } else fallback();
    return () => clearInterval(tick);
  }, []);

  if (!times) return null;

  const prayers = [
    { name: 'Subuh', key: 'SUBUH', time: times.Fajr },
    { name: 'Dzuhur', key: 'DZUHUR', time: times.Dhuhr },
    { name: 'Ashar', key: 'ASHAR', time: times.Asr },
    { name: 'Maghrib', key: 'MAGHRIB', time: times.Maghrib },
    { name: 'Isya', key: 'ISYA', time: times.Isha },
  ];

  const nowMins = now.getHours() * 60 + now.getMinutes();
  let nextIdx = prayers.findIndex(p => {
    const [h, m] = p.time.split(':').map(Number);
    return h * 60 + m > nowMins;
  });
  if (nextIdx === -1) nextIdx = 0;

  const [nh, nm] = prayers[nextIdx].time.split(':').map(Number);
  let diffSecs = ((nh * 60 + nm) - nowMins) * 60 - now.getSeconds();
  if (diffSecs < 0) diffSecs += 86400;
  const cH = Math.floor(diffSecs / 3600);
  const cM = Math.floor((diffSecs % 3600) / 60);
  const cS = diffSecs % 60;
  const countdown = `-${cH > 0 ? cH + ':' : ''}${String(cM).padStart(2,'0')}:${String(cS).padStart(2,'0')}`;

  return (
    <div className="jm-prayer-section">
      <div className="jm-section-header">
        <span className="jm-section-title">🕌 Jadwal Sholat</span>
        <span className="jm-section-sub">{city}, ID</span>
      </div>
      <div className="jm-prayer-scroll">
        {prayers.map((p, i) => (
          <div key={i} className={`jm-prayer-card${i === nextIdx ? ' active' : ''}`}>
            <div className="jm-prayer-key">{p.key}</div>
            <div className="jm-prayer-time">{p.time}</div>
            {i === nextIdx && <div className="jm-prayer-countdown">{countdown}</div>}
          </div>
        ))}
      </div>
    </div>
  );
}

// ══════════════════════════════════════
// JAMAAH DASHBOARD — with tabs
// ══════════════════════════════════════
function JamaahDashboard({ user, showToast }) {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('beranda');

  const load = () => {
    api.getMyBookings()
      .then(r => { setBookings(r.data || []); setLoading(false); })
      .catch(() => setLoading(false));
  };
  useEffect(load, []);

  if (loading) return <div className="loading-page"><div className="spinner" /><span>Memuat...</span></div>;

  const mainBooking = bookings[0] || null;
  const totalDibayar = bookings.reduce((s, b) => s + Number(b.total_dibayar || 0), 0);
  const totalHarga   = bookings.reduce((s, b) => s + Number(b.total_harga   || 0), 0);
  const totalTagihan = Math.max(0, totalHarga - totalDibayar);
  const payPct = totalHarga > 0 ? Math.round((totalDibayar / totalHarga) * 100) : 0;

  const cardTotalHarga = mainBooking ? Number(mainBooking.total_harga || 0) : 0;
  const cardTotalDibayar = mainBooking ? Number(mainBooking.total_dibayar || 0) : 0;
  const cardPayPct = cardTotalHarga > 0 ? Math.round((cardTotalDibayar / cardTotalHarga) * 100) : 0;

  const docPct = mainBooking
    ? (mainBooking.status_dokumen === 'valid' ? 100
      : mainBooking.status_dokumen === 'review' ? 70
      : mainBooking.status_dokumen === 'incomplete' ? 15 : 0)
    : 0;

  const iconTabs = [
    { id: 'beranda',  icon: '🏠', label: 'Beranda'   },
    { id: 'tagihan',  icon: '💳', label: 'Tagihan'   },
    { id: 'datadiri', icon: '📝', label: 'Data Diri' },
    { id: 'manasik',  icon: '📖', label: 'Manasik'   },
    { id: 'kiblat',   icon: '🕋', label: 'Kiblat'    },
  ];

  const bottomNav = [
    { id: 'beranda',  icon: '⊞', label: 'Dashboard' },
    { id: 'tagihan',  icon: '💳', label: 'Tagihan'   },
    { id: 'manasik',  icon: '📅', label: 'Jadwal'    },
    { id: 'datadiri', icon: '📝', label: 'Data Diri' },
    { id: 'kiblat',   icon: '⚙️', label: 'Kiblat'    },
  ];

  /* ─ status badge label ─ */
  const statusLabel = (s) => {
    if (s === 'confirmed') return '✅ CONFIRMED';
    if (s === 'pending')   return 'PENDING CONFIRMATION';
    return (s || '').toUpperCase();
  };

  return (
    <div className="jm-wrapper">

      {/* ── MOBILE HEADER ── */}
      <div className="jm-mobile-header">
        <div className="jm-profile-row">
          <div className="jm-avatar-lg">{user.nama?.charAt(0)?.toUpperCase()}</div>
          <div className="jm-profile-info">
            <div className="jm-user-name">{user.nama}</div>
            <div className="jm-user-badge">✨ Jamaah Premium</div>
          </div>
          <div className="jm-header-actions">
            <button className="jm-icon-btn" title="Notifikasi">🔔</button>
            <button className="jm-icon-btn" title="Profil">👤</button>
          </div>
        </div>

        {/* Saldo & Tagihan */}
        <div className="jm-saldo-row">
          <div className="jm-saldo-card">
            <div className="jm-saldo-bar" style={{ background: 'var(--blue-400)' }} />
            <div className="jm-saldo-label">TOTAL SALDO</div>
            <div className="jm-saldo-value">{formatRp(totalDibayar)}</div>
          </div>
          <div className="jm-saldo-card">
            <div className="jm-saldo-bar" style={{ background: 'var(--red-400)' }} />
            <div className="jm-saldo-label">TOTAL TAGIHAN</div>
            <div className="jm-saldo-value">{formatRp(totalTagihan)}</div>
          </div>
        </div>
      </div>

      {/* ── ICON NAVIGATION ── */}
      <div className="jm-icon-nav">
        {iconTabs.map(t => (
          <button
            key={t.id}
            className={`jm-nav-item${tab === t.id ? ' active' : ''}`}
            onClick={() => setTab(t.id)}
          >
            <div className="jm-nav-icon">{t.icon}</div>
            <div className="jm-nav-label">{t.label}</div>
          </button>
        ))}
      </div>

      {/* ── BERANDA CONTENT ── */}
      {tab === 'beranda' && (
        <div className="jm-content">

          {/* Package Hero Card */}
          {mainBooking ? (
            <div className="jm-package-card">
              <div className="jm-package-img-wrap">
                <img src="/makkah-hero.png" alt="Makkah" className="jm-package-img" />
                <div className="jm-package-img-overlay">
                  <span className={`jm-status-pill ${mainBooking.status}`}>
                    {statusLabel(mainBooking.status)}
                  </span>
                  <div className="jm-package-name">
                    {mainBooking.jadwal?.paket?.nama_paket || 'Paket Umroh'}
                  </div>
                </div>
              </div>
              <div className="jm-package-body">
                <div className="jm-pkg-row">
                  <span className="jm-pkg-icon">📅</span>
                  <span className="jm-pkg-key">Keberangkatan</span>
                  <span className="jm-pkg-val">{formatDate(mainBooking.jadwal?.tanggal_berangkat)}</span>
                </div>
                <div className="jm-progress-block">
                  <div className="jm-prog-header">
                    <span>Dokumen Jamaah</span>
                    <span className={`jm-doc-badge ${mainBooking.status_dokumen}`}>
                      {mainBooking.status_dokumen === 'valid'
                        ? 'Lengkap'
                        : mainBooking.status_dokumen === 'incomplete'
                        ? 'Incomplete'
                        : mainBooking.status_dokumen || '-'}
                    </span>
                  </div>
                  <div className="jm-prog-track">
                    <div
                      className="jm-prog-fill"
                      style={{
                        width: `${docPct}%`,
                        background: docPct === 100
                          ? 'var(--emerald-500)'
                          : docPct > 50
                          ? 'var(--gold-400)'
                          : 'var(--red-400)',
                      }}
                    />
                  </div>
                </div>
                <div className="jm-progress-block">
                  <div className="jm-prog-header">
                    <span>Total Pembayaran (Semua Booking)</span>
                    <span>{payPct}%</span>
                  </div>
                  <div className="jm-prog-track">
                    <div
                      className="jm-prog-fill"
                      style={{
                        width: `${payPct}%`,
                        background: payPct === 100
                          ? 'var(--emerald-500)'
                          : 'var(--gold-400)',
                      }}
                    />
                  </div>
                </div>
                {['pending', 'waiting_payment'].includes(mainBooking.status) && (
                  <div style={{ marginTop: 16, padding: 10, background: 'rgba(239, 68, 68, 0.1)', border: '1px solid var(--red-400)', borderRadius: 8, fontSize: 12, color: 'var(--red-400)' }}>
                    <strong>⚠️ Perhatian:</strong> Kursi Anda belum diamankan (di-keep). Segera lakukan pembayaran DP minimum agar tidak kehabisan kuota jadwal.
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="jm-empty-pkg">
              <div style={{ fontSize: 52, marginBottom: 12 }}>🕋</div>
              <h3>Belum ada booking</h3>
              <p>Mulai perjalanan ibadah Anda</p>
              <a href="/katalog" className="btn btn-gold" style={{ marginTop: 16 }}>Lihat Katalog →</a>
            </div>
          )}

          {/* Stats Row */}
          <div className="jm-stats-row">
            <div className="jm-stat-item">
              <div className="jm-stat-val">{bookings.length}</div>
              <div className="jm-stat-lbl">TOTAL</div>
            </div>
            <div className="jm-stat-divider" />
            <div className="jm-stat-item">
              <div className="jm-stat-val" style={{ color: 'var(--emerald-400)' }}>
                {bookings.filter(b => b.status === 'confirmed').length}
              </div>
              <div className="jm-stat-lbl">CONFIRMED</div>
            </div>
            <div className="jm-stat-divider" />
            <div className="jm-stat-item">
              <div className="jm-stat-val" style={{ color: 'var(--gold-300)' }}>
                {bookings.filter(b => ['pending','waiting_payment'].includes(b.status)).length}
              </div>
              <div className="jm-stat-lbl">MENUNGGU</div>
            </div>
          </div>

          {/* Prayer Schedule */}
          <JadwalSholat />

          {/* Desktop: booking table (hidden on mobile via CSS) */}
          {bookings.length > 0 && (
            <div className="jm-desktop-table">
              <div className="table-container card" style={{ padding: 0 }}>
                <table>
                  <thead>
                    <tr>
                      <th>Kode</th><th>Paket</th><th>Berangkat</th>
                      <th>Status</th><th>Dokumen</th><th>Pembayaran</th><th>Perlengkapan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bookings.map(b => (
                      <tr key={b.id}>
                        <td><strong style={{ color: 'var(--gold-400)' }}>{b.kode_booking}</strong></td>
                        <td>{b.jadwal?.paket?.nama_paket || '-'}</td>
                        <td>{formatDate(b.jadwal?.tanggal_berangkat)}</td>
                        <td><span className={badgeClass(b.status)}>{b.status}</span></td>
                        <td><span className={badgeClass(b.status_dokumen)}>{b.status_dokumen}</span></td>
                        <td>{formatRp(b.total_dibayar)} / {formatRp(b.total_harga)}</td>
                        <td>{b.distribusi_perlengkapan?.filter(d => d.status_penyerahan === 'diserahkan').length || 0}/{b.distribusi_perlengkapan?.length || 0}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'tagihan'  && <div className="jm-content"><TagihanPanel bookings={bookings} showToast={showToast} onReload={load} /></div>}
      {tab === 'datadiri' && <div className="jm-content"><DataDiriPanel user={user} showToast={showToast} onUpdate={load} /></div>}
      {tab === 'manasik'  && <div className="jm-content"><ManasikJamaahPanel bookings={bookings} /></div>}
      {tab === 'kiblat'   && <div className="jm-content"><KompasKiblatPanel /></div>}

      {/* ── MOBILE BOTTOM NAV ── */}
      <div className="jm-bottom-nav">
        {bottomNav.map(t => (
          <button
            key={t.id}
            className={`jm-bottom-btn${tab === t.id ? ' active' : ''}`}
            onClick={() => setTab(t.id)}
          >
            <span className="jm-bottom-icon">{t.icon}</span>
            <span className="jm-bottom-label">{t.label}</span>
          </button>
        ))}
      </div>


    </div>
  );
}

// ══════════════════════════════════════
// ADMIN TRAVEL — Paket/Jadwal/Dokumen
// ══════════════════════════════════════
function PaketPanel({ showToast }) {
  const [paket, setPaket] = useState([]); const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false); const [editId, setEditId] = useState(null);
  const [form, setForm] = useState({});
  const emptyForm = { nama_paket: '', kode_paket: '', tipe: 'reguler', harga: '', dp_minimum: '', durasi_hari: 9, maskapai: '', hotel_makkah: '', hotel_madinah: '', fasilitas: '' };

  const load = async () => { setLoading(true); try { const p = await api.getAdminPaket(); setPaket(p.data || []); } catch (e) { showToast('Gagal memuat paket', 'error'); } setLoading(false); };
  useEffect(() => { load(); }, []);

  const openAdd = () => { setEditId(null); setForm({ ...emptyForm }); setShowForm(true); };
  const openEdit = (p) => {
    setEditId(p.id);
    setForm({
      kode_paket: p.kode_paket || '', nama_paket: p.nama_paket || '', tipe: p.tipe || 'reguler',
      harga: p.harga || '', dp_minimum: p.dp_minimum || '', durasi_hari: p.durasi_hari || 9,
      maskapai: p.maskapai || '', hotel_makkah: p.hotel_makkah || '', hotel_madinah: p.hotel_madinah || '',
      fasilitas: Array.isArray(p.fasilitas) ? p.fasilitas.join(', ') : (p.fasilitas || ''),
    });
    setShowForm(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const formData = new FormData();
    Object.keys(form).forEach(k => {
      if (k === 'gambar_paket') {
        if (form[k]) formData.append('gambar_paket', form[k]);
      } else if (k === 'fasilitas') {
        const fasArr = form.fasilitas?.split(',').map(f => f.trim()).filter(Boolean) || [];
        fasArr.forEach((f, i) => formData.append(`fasilitas[${i}]`, f));
      } else {
        if (form[k] !== null && form[k] !== undefined) formData.append(k, form[k]);
      }
    });

    try {
      if (editId) {
        await api.updatePaket(editId, formData);
        showToast('Paket berhasil diupdate!');
      } else {
        await api.createPaket(formData);
        showToast('Paket berhasil ditambahkan!');
      }
      setShowForm(false); load();
    } catch (err) {
      const msg = err.errors ? Object.values(err.errors).flat().join(', ') : (err.message || 'Gagal menyimpan');
      showToast(msg, 'error');
    }
  };

  const handleDelete = async (id, nama) => {
    if (!confirm(`Hapus paket "${nama}"? Data ini tidak bisa dikembalikan.`)) return;
    try { await api.deletePaket(id); showToast('Paket dihapus!'); load(); }
    catch (err) { showToast(err.message || 'Gagal menghapus', 'error'); }
  };

  if (loading) return <div className="loading-page"><div className="spinner" /></div>;

  return (<div>
    <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
      <div><h1>📦 Paket Umroh</h1><p>Kelola paket umroh</p></div>
      <button className="btn btn-gold" onClick={openAdd}>+ Tambah Paket</button>
    </div>

    <div className="table-container card" style={{ padding: 0 }}>
      <table><thead><tr><th>Kode</th><th>Nama</th><th>Tipe</th><th>Harga</th><th>DP Min</th><th>Durasi</th><th>Jadwal</th><th>Aksi</th></tr></thead>
        <tbody>{paket.map(p => (
          <tr key={p.id}>
            <td style={{ color: 'var(--gold-400)', fontWeight: 600 }}>{p.kode_paket}</td>
            <td>{p.nama_paket}</td>
            <td><span className="badge badge-pending">{p.tipe?.toUpperCase()}</span></td>
            <td>{formatRp(p.harga)}</td><td>{formatRp(p.dp_minimum)}</td>
            <td>{p.durasi_hari} hari</td><td>{p.jadwal_count || 0}</td>
            <td style={{ display: 'flex', gap: 6 }}>
              <button className="btn btn-sm btn-outline" onClick={() => openEdit(p)} title="Edit">✏️</button>
              <button className="btn btn-sm btn-danger" onClick={() => handleDelete(p.id, p.nama_paket)} title="Hapus">🗑️</button>
            </td>
          </tr>
        ))}</tbody></table>
    </div>

    {showForm && (<div className="modal-overlay" onClick={() => setShowForm(false)}><div className="modal-content" onClick={e => e.stopPropagation()}>
      <h2 className="modal-title">{editId ? '✏️ Edit Paket Umroh' : '+ Tambah Paket Umroh'}</h2>
      <form onSubmit={handleSubmit}>
        {[{ n: 'kode_paket', l: 'Kode Paket', p: 'PKT-GOLD-2026' }, { n: 'nama_paket', l: 'Nama Paket', p: 'Paket Gold 2026' }, { n: 'harga', l: 'Harga (Rp)', p: '35000000', t: 'number' }, { n: 'dp_minimum', l: 'DP Minimum', p: '10000000', t: 'number' }, { n: 'durasi_hari', l: 'Durasi (Hari)', p: '9', t: 'number' }, { n: 'maskapai', l: 'Maskapai', p: 'Garuda Indonesia' }, { n: 'hotel_makkah', l: 'Hotel Makkah' }, { n: 'hotel_madinah', l: 'Hotel Madinah' }, { n: 'fasilitas', l: 'Fasilitas (koma)', p: 'Tiket PP, Hotel, Makan 3x' }].map(f => (
          <div className="input-group" key={f.n}><label>{f.l}</label><input className="input-field" type={f.t || 'text'} placeholder={f.p || ''} value={form[f.n] || ''} onChange={e => setForm({ ...form, [f.n]: e.target.value })} required={!['fasilitas', 'maskapai', 'hotel_makkah', 'hotel_madinah'].includes(f.n)} /></div>))}
        <div className="input-group"><label>Tipe</label><select className="input-field" value={form.tipe} onChange={e => setForm({ ...form, tipe: e.target.value })}><option value="reguler">Reguler</option><option value="vip">VIP</option><option value="vvip">VVIP</option></select></div>
        <div className="input-group">
          <label>Gambar Paket</label>
          <input type="file" className="input-field" accept="image/*" onChange={e => setForm({ ...form, gambar_paket: e.target.files[0] })} />
        </div>
        <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
          <button type="submit" className="btn btn-gold">{editId ? 'Update' : 'Simpan'}</button>
          <button type="button" className="btn btn-outline" onClick={() => setShowForm(false)}>Batal</button>
        </div>
      </form>
    </div></div>)}
  </div>);
}

function JadwalPanel({ showToast }) {
  const [jadwal, setJadwal] = useState([]); const [paket, setPaket] = useState([]);
  const [loading, setLoading] = useState(true); const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState(null); const [form, setForm] = useState({});
  const emptyForm = { paket_id: '', kode_jadwal: '', tanggal_berangkat: '', tanggal_pulang: '', kota_keberangkatan: 'Jakarta', kuota_total: '', status: 'open' };

  const load = async () => { setLoading(true); try { const [j, p] = await Promise.all([api.getAdminJadwal(), api.getAdminPaket()]); setJadwal(j.data || []); setPaket(p.data || []); } catch (e) { showToast('Gagal', 'error'); } setLoading(false); };
  useEffect(() => { load(); }, []);

  const openAdd = () => { setEditId(null); setForm({ ...emptyForm }); setShowForm(true); };
  const openEdit = (j) => {
    setEditId(j.id);
    setForm({
      paket_id: j.paket_id || '', kode_jadwal: j.kode_jadwal || '',
      tanggal_berangkat: j.tanggal_berangkat?.slice(0, 10) || '',
      tanggal_pulang: j.tanggal_pulang?.slice(0, 10) || '',
      kota_keberangkatan: j.kota_keberangkatan || 'Jakarta',
      kuota_total: j.kuota_total || '', status: j.status || 'open',
    });
    setShowForm(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editId) {
        await api.updateJadwal(editId, form);
        showToast('Jadwal berhasil diupdate!');
      } else {
        await api.createJadwal(form);
        showToast('Jadwal berhasil ditambahkan!');
      }
      setShowForm(false); load();
    } catch (err) {
      const msg = err.errors ? Object.values(err.errors).flat().join(', ') : (err.message || 'Gagal menyimpan');
      showToast(msg, 'error');
    }
  };

  const handleDelete = async (id, kode) => {
    if (!confirm(`Hapus jadwal "${kode}"? Data ini tidak bisa dikembalikan.`)) return;
    try { await api.deleteJadwal(id); showToast('Jadwal dihapus!'); load(); }
    catch (err) { showToast(err.message || 'Gagal menghapus', 'error'); }
  };

  if (loading) return <div className="loading-page"><div className="spinner" /></div>;

  return (<div>
    <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
      <div><h1>📅 Jadwal</h1><p>Kelola jadwal keberangkatan</p></div>
      <button className="btn btn-gold" onClick={openAdd}>+ Tambah Jadwal</button>
    </div>

    <div className="table-container card" style={{ padding: 0 }}>
      <table><thead><tr><th>Kode</th><th>Paket</th><th>Berangkat</th><th>Pulang</th><th>Kuota</th><th>Status</th><th>Aksi</th></tr></thead>
        <tbody>{jadwal.map(j => (
          <tr key={j.id}>
            <td style={{ color: 'var(--gold-400)', fontWeight: 600 }}>{j.kode_jadwal}</td>
            <td>{j.paket?.nama_paket}</td>
            <td>{formatDate(j.tanggal_berangkat)}</td>
            <td>{formatDate(j.tanggal_pulang)}</td>
            <td><strong>{j.sisa_kuota}</strong>/{j.kuota_total}</td>
            <td><span className={`badge badge-${j.status === 'open' ? 'confirmed' : 'pending'}`}>{j.status}</span></td>
            <td style={{ display: 'flex', gap: 6 }}>
              <button className="btn btn-sm btn-outline" onClick={() => openEdit(j)} title="Edit">✏️</button>
              <button className="btn btn-sm btn-danger" onClick={() => handleDelete(j.id, j.kode_jadwal)} title="Hapus">🗑️</button>
            </td>
          </tr>
        ))}</tbody></table>
    </div>

    {showForm && (<div className="modal-overlay" onClick={() => setShowForm(false)}><div className="modal-content" onClick={e => e.stopPropagation()}>
      <h2 className="modal-title">{editId ? '✏️ Edit Jadwal' : '+ Tambah Jadwal'}</h2>
      <form onSubmit={handleSubmit}>
        <div className="input-group"><label>Paket</label><select className="input-field" value={form.paket_id} onChange={e => setForm({ ...form, paket_id: e.target.value })} required><option value="">-- Pilih Paket --</option>{paket.map(p => <option key={p.id} value={p.id}>{p.nama_paket}</option>)}</select></div>
        {[{ n: 'kode_jadwal', l: 'Kode Jadwal', p: 'JDW-2026-07-A' }, { n: 'tanggal_berangkat', l: 'Tgl Berangkat', t: 'date' }, { n: 'tanggal_pulang', l: 'Tgl Pulang', t: 'date' }, { n: 'kota_keberangkatan', l: 'Kota Berangkat', p: 'Jakarta' }, { n: 'kuota_total', l: 'Kuota Total', p: '45', t: 'number' }].map(f => (
          <div className="input-group" key={f.n}><label>{f.l}</label><input className="input-field" type={f.t || 'text'} placeholder={f.p || ''} value={form[f.n] || ''} onChange={e => setForm({ ...form, [f.n]: e.target.value })} required /></div>))}
        {editId && (
          <div className="input-group"><label>Status</label><select className="input-field" value={form.status} onChange={e => setForm({ ...form, status: e.target.value })}>
            <option value="open">Open</option><option value="closed">Closed</option><option value="departed">Departed</option>
          </select></div>
        )}
        <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
          <button type="submit" className="btn btn-gold">{editId ? 'Update' : 'Simpan'}</button>
          <button type="button" className="btn btn-outline" onClick={() => setShowForm(false)}>Batal</button>
        </div>
      </form>
    </div></div>)}
  </div>);
}

function DokumenPanel({ showToast }) {
  const [dokumen, setDokumen] = useState([]); const [loading, setLoading] = useState(true);
  const load = async () => { setLoading(true); try { const d = await api.getDokumenList(); setDokumen(d.data?.data || d.data || []); } catch (e) { showToast('Gagal', 'error'); } setLoading(false); };
  useEffect(() => { load(); }, []);
  const handleVerify = async (bookingId, status) => { try { await api.verifyDokumen(bookingId, { status_dokumen: status }); showToast(status === 'valid' ? 'Dokumen disetujui!' : 'Dokumen ditolak.'); load(); } catch (err) { showToast(err.message || 'Gagal', 'error'); } };
  if (loading) return <div className="loading-page"><div className="spinner" /></div>;
  
  const renderDocLink = (path, label) => {
    if (!path) return <span style={{ color: 'var(--red-400)' }}>❌</span>;
    return (
      <a href={`http://localhost:8080/storage/${path}`} target="_blank" rel="noopener noreferrer" 
         className="btn btn-sm btn-outline" style={{ fontSize: '11px', padding: '4px 8px' }}>
        👁️ {label}
      </a>
    );
  };

  return (<div>
    <div className="page-header"><h1>📄 Verifikasi Dokumen</h1><p>Verifikasi dokumen jamaah</p></div>
    <div className="table-container card" style={{ padding: 0 }}>
      <table><thead><tr><th>Jamaah</th><th>Status</th><th>KTP</th><th>Paspor</th><th>Buku Nikah</th><th>Aksi</th></tr></thead>
        <tbody>{dokumen.map(d => (<tr key={d.id}><td>{d.user?.nama}</td>
          <td><span className={badgeClass(d.status_dokumen)}>{d.status_dokumen}</span></td>
          <td>{renderDocLink(d.user?.foto_ktp_path, 'KTP')}</td>
          <td>{renderDocLink(d.user?.foto_paspor_path, 'Paspor')}</td>
          <td>{renderDocLink(d.user?.foto_buku_nikah_path, 'Nikah')}</td>
          <td style={{ display: 'flex', gap: 8 }}>{d.status_dokumen === 'review' && <>
            <button className="btn btn-sm btn-success" onClick={() => handleVerify(d.id, 'valid')}>✓ Approve</button>
            <button className="btn btn-sm btn-danger" onClick={() => handleVerify(d.id, 'rejected')}>✗ Reject</button></>}
          </td></tr>))}</tbody></table>
    </div>
  </div>);
}

// ══════════════════════════════════════
// ADMIN KEUANGAN — Pembayaran + WA Tagihan + Invoice
// ══════════════════════════════════════
function PembayaranPanel({ showToast }) {
  const [pembayaran, setPembayaran] = useState([]); const [loading, setLoading] = useState(true); const [filter, setFilter] = useState('');
  const [invoiceData, setInvoiceData] = useState(null);
  const load = () => { api.getPembayaranList(filter).then(r => { setPembayaran(r.data?.data || r.data || []); setLoading(false); }).catch(() => setLoading(false)); };
  useEffect(load, [filter]);
  const handleVerify = async (id) => { if (!confirm('Verifikasi pembayaran ini?')) return; try { const res = await api.verifyPayment(id); showToast(res.message || 'Diverifikasi!'); load(); } catch (err) { showToast(err.message || 'Gagal', 'error'); } };
  const handleReject = async (id) => { const alasan = prompt('Alasan penolakan:'); if (!alasan) return; try { await api.rejectPayment(id, alasan); showToast('Ditolak.'); load(); } catch (err) { showToast(err.message || 'Gagal', 'error'); } };

  // WhatsApp tagihan
  const sendWA = (p) => {
    const nama = p.booking?.user?.nama || '-';
    const hp = (p.booking?.user?.no_hp || '').replace(/^0/, '62');
    const kode = p.booking?.kode_booking || '-';
    const totalHarga = Number(p.booking?.total_harga || 0);
    const dibayar = Number(p.booking?.total_dibayar || 0);
    const sisa = totalHarga - dibayar;
    const msg = `Assalamu'alaikum Wr. Wb.\n\nKepada Yth. *${nama}*\n\n📋 *TAGIHAN PEMBAYARAN — MANDALA 525*\n\nKode Booking: *${kode}*\nPaket: ${p.booking?.jadwal?.paket?.nama_paket || '-'}\n\n💰 Total Biaya: ${formatRp(totalHarga)}\n✅ Sudah Dibayar: ${formatRp(dibayar)}\n⚠️ *Sisa Tagihan: ${formatRp(sisa)}*\n\nMohon segera melakukan pelunasan ke:\n🏦 Bank BCA\n📝 No. Rek: 1234567890\n👤 a.n. Mandala 525 Tour & Travel\n\nKonfirmasi pembayaran via WhatsApp ini.\n\nJazakallahu khairan,\nMandala 525 Tour & Travel`;
    window.open(`https://wa.me/${hp}?text=${encodeURIComponent(msg)}`, '_blank');
  };

  // Invoice print
  const printInvoice = (p) => {
    const nama = p.booking?.user?.nama || '-';
    const kode = p.booking?.kode_booking || '-';
    const nik = p.booking?.user?.nik || '-';
    const email = p.booking?.user?.email || '-';
    const paket = p.booking?.jadwal?.paket?.nama_paket || '-';
    const totalHarga = Number(p.booking?.total_harga || 0);
    const dibayar = Number(p.booking?.total_dibayar || 0);
    const sisa = totalHarga - dibayar;
    const w = window.open('', '_blank', 'width=800,height=1100');
    w.document.write(`<!DOCTYPE html><html><head><title>Invoice ${kode}</title>
      <style>@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&display=swap');*{margin:0;padding:0;box-sizing:border-box}body{font-family:Inter,sans-serif;color:#1a1a1a;padding:40px;font-size:13px}
      .hdr{display:flex;align-items:center;gap:20px;border-bottom:3px solid #d4af37;padding-bottom:16px;margin-bottom:24px}
      .hdr h1{font-size:20px;letter-spacing:2px}.hdr p{font-size:11px;color:#666}
      .title{text-align:center;margin:28px 0 24px}.title h2{font-size:18px;text-transform:uppercase;letter-spacing:3px;border-bottom:2px solid #d4af37;display:inline-block;padding-bottom:6px}
      table{width:100%;border-collapse:collapse;margin:12px 0}th,td{padding:8px 12px;border:1px solid #ddd;font-size:12px}th{background:#f5f0e1;font-weight:700}
      .total{background:#fdf8e8;font-weight:700}.r{text-align:right}.info{display:grid;grid-template-columns:1fr 1fr;gap:6px 24px;margin:10px 0}
      .info div{display:flex;gap:8px;font-size:12px}.info .l{color:#666;min-width:140px}.info .v{font-weight:600}
      .sig{display:flex;justify-content:space-between;margin-top:60px}.sig div{text-align:center;width:200px}.sig .line{border-bottom:1px solid #333;margin:60px 0 8px}
      .stamp{font-size:10px;color:#999;text-align:center;margin-top:30px;padding-top:10px;border-top:1px dashed #ccc}
      </style></head><body>
      <div class="hdr"><img src="/logo-mandala.png" width="64" height="64" style="border-radius:50%;border:2px solid #d4af37"><div><h1>MANDALA 525</h1><p>LIMA DUA LIMA | TOUR & TRAVEL</p></div></div>
      <div class="title"><h2>INVOICE PEMBAYARAN</h2></div>
      <div style="display:flex;justify-content:space-between;font-size:12px;color:#555;margin-bottom:20px"><span>No: INV-${kode}</span><span>Tanggal: ${new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}</span></div>
      <div class="info"><div><span class="l">Nama</span><span class="v">: ${nama}</span></div><div><span class="l">NIK</span><span class="v">: ${nik}</span></div><div><span class="l">Email</span><span class="v">: ${email}</span></div><div><span class="l">No. Booking</span><span class="v">: ${kode}</span></div></div>
      <table><thead><tr><th>No</th><th>Deskripsi</th><th class="r">Jumlah</th></tr></thead><tbody>
      <tr><td>1</td><td>Paket ${paket}</td><td class="r">${formatRp(totalHarga)}</td></tr>
      <tr class="total"><td colspan="2" class="r">TOTAL</td><td class="r">${formatRp(totalHarga)}</td></tr></tbody></table>
      <div class="info"><div><span class="l">Sudah Dibayar</span><span class="v" style="color:green">: ${formatRp(dibayar)}</span></div><div><span class="l">Sisa</span><span class="v" style="color:${sisa > 0 ? 'red' : 'green'}">: ${formatRp(sisa)}</span></div><div><span class="l">Status</span><span class="v">: ${sisa <= 0 ? 'LUNAS ✅' : 'BELUM LUNAS'}</span></div></div>
      <div class="sig"><div><p style="font-size:12px;color:#666">Disetujui,</p><div class="line"></div><p style="font-weight:700;font-size:12px">Direktur</p></div><div><p style="font-size:12px;color:#666">Penerima,</p><div class="line"></div><p style="font-weight:700;font-size:12px">${nama}</p></div></div>
      <p class="stamp">Dicetak ${new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })} — Dokumen sah tanpa tanda tangan basah</p>
      </body></html>`);
    w.document.close();
    setTimeout(() => w.print(), 500);
  };

  if (loading) return <div className="loading-page"><div className="spinner" /></div>;
  return (<div>
    <div className="page-header"><h1>💳 Pembayaran</h1><p>Verifikasi pembayaran jamaah — dengan tagihan WA & invoice</p></div>
    <div style={{ display: 'flex', gap: 8, marginBottom: 24 }}>
      {['', 'pending', 'verified', 'rejected'].map(f => (<button key={f} className={`btn btn-sm ${filter === f ? 'btn-gold' : 'btn-outline'}`} onClick={() => { setFilter(f); setLoading(true) }}>{f || 'Semua'}</button>))}
    </div>
    {pembayaran.length === 0 ? (<div className="empty-state"><div className="icon">💰</div><h3>Tidak ada pembayaran</h3></div>) : (
      <div className="table-container card" style={{ padding: 0 }}>
        <table><thead><tr><th>Booking</th><th>Jamaah</th><th>Jenis</th><th>Nominal</th><th>Status</th><th>Aksi</th></tr></thead>
          <tbody>{pembayaran.map(p => (<tr key={p.id}>
            <td style={{ color: 'var(--gold-400)', fontWeight: 600 }}>{p.booking?.kode_booking || '-'}</td><td>{p.booking?.user?.nama || '-'}</td>
            <td><span className="badge badge-waiting">{p.jenis_pembayaran?.toUpperCase()}</span></td>
            <td style={{ fontWeight: 700 }}>{formatRp(p.nominal)}</td>
            <td><span className={badgeClass(p.status_pembayaran)}>{p.status_pembayaran}</span></td>
            <td style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {p.status_pembayaran === 'pending' && <>
                <button className="btn btn-sm btn-success" onClick={() => handleVerify(p.id)}>✓ Verify</button>
                <button className="btn btn-sm btn-danger" onClick={() => handleReject(p.id)}>✗ Reject</button>
              </>}
              <button className="btn btn-sm btn-outline" onClick={() => printInvoice(p)} title="Download Invoice">🧾</button>
              <button className="btn btn-sm" style={{ background: '#25D366', color: '#fff', border: 'none' }} onClick={() => sendWA(p)} title="Kirim Tagihan WA">💬 WA</button>
            </td>
          </tr>))}</tbody></table>
      </div>
    )}
  </div>);
}

// Inline panels removed. Imported from AdminPerlengkapanPanels

// ══════════════════════════════════════
// MAIN DASHBOARD PAGE
// ══════════════════════════════════════
export default function DashboardPage() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);
  const [activeMenu, setActiveMenu] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const u = api.getUser();
    if (!u) { router.push('/login'); return; }
    setUser(u);
    // Set default menu
    const defaults = { admin_travel: 'overview', admin_keuangan: 'laporan', admin_perlengkapan: 'inventory', manager: 'overview' };
    setActiveMenu(defaults[u.role] || '');
    setLoading(false);
  }, []);

  const showToast = (message, type = 'success') => setToast({ message, type, key: Date.now() });

  if (loading) return <><Navbar /><div className="loading-page"><div className="spinner" /><span>Memuat dashboard...</span></div></>;

  // Jamaah: no sidebar
  if (user?.role === 'jamaah') {
    return (<>
      <Navbar />
      {toast && <Toast {...toast} onClose={() => setToast(null)} />}
      <div className="page-container"><JamaahDashboard user={user} showToast={showToast} /></div>
    </>);
  }

  // Admin panel routing
  const adminPanels = {
    // Dashboard Overview
    overview: <OverviewPanel showToast={showToast} />,
    promo_banners: <PromoBannerPanel showToast={showToast} />,
    articles: <ArticlePanel showToast={showToast} />,
    // Admin Travel
    paket: <PaketPanel showToast={showToast} />,
    jadwal: <JadwalPanel showToast={showToast} />,
    dokumen: <DokumenPanel showToast={showToast} />,
    manasik: <ManasikAdminPanel showToast={showToast} />,
    maskapai: <MaskapaiPanel showToast={showToast} />,
    hotel: <HotelPanel showToast={showToast} />,
    agent: <AgentPanel showToast={showToast} />,
    karyawan: <KaryawanPanel showToast={showToast} />,
    mitra: <MitraPanel showToast={showToast} />,
    layanan: <LayananPanel showToast={showToast} />,
    akun: <AkunPanel showToast={showToast} />,
    register: <RegisterJamaahPanel showToast={showToast} />,
    manifest: <ManifestPanel showToast={showToast} />,
    // Admin Keuangan
    pembayaran: <PembayaranPanel showToast={showToast} />,
    pemasukan: <PemasukanPanel showToast={showToast} />,
    pengeluaran: <PengeluaranPanel showToast={showToast} />,
    bonus: <BonusAgentPanel showToast={showToast} />,
    laporan: <LaporanKeuanganPanel showToast={showToast} />,
    // Admin Perlengkapan
    inventory: <InventoryPanel showToast={showToast} role={user?.role} />,
    distribusi: <DistribusiPanel showToast={showToast} />,
    pengajuan: <PengajuanPanel showToast={showToast} role={user?.role} />,
    // Dokumen & Surat
    surat: <DokumenSuratPanel showToast={showToast} />,
  };

  const menuLabels = {
    overview:'Dashboard', paket:'Paket Umroh', jadwal:'Jadwal', dokumen:'Dokumen',
    manasik:'Manasik', maskapai:'Maskapai', hotel:'Hotel', agent:'Agent', karyawan:'Karyawan',
    mitra:'Mitra', layanan:'Layanan', akun:'Akun', register:'Daftar Jamaah', manifest:'Manifest',
    surat:'Cetak Surat', pembayaran:'Pembayaran', pemasukan:'Pemasukan', pengeluaran:'Pengeluaran',
    bonus:'Bonus Agent', laporan:'Laporan', inventory:'Inventory', distribusi:'Distribusi',
    pengajuan:'Pengajuan', promo_banners:'Promo Banner', articles:'Blog/Artikel',
  };

  return (
    <>
      <Navbar />
      {toast && <Toast key={toast.key} message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
      <div className="dashboard-layout">
        <Sidebar
          role={user?.role}
          activeMenu={activeMenu}
          onMenuChange={(id) => { setActiveMenu(id); setSidebarOpen(false); }}
          mobileOpen={sidebarOpen}
          onMobileClose={() => setSidebarOpen(false)}
        />
        <div className="main-content">
          {/* Mobile admin top bar */}
          <div className="admin-mob-bar">
            <button className="admin-mob-ham" onClick={() => setSidebarOpen(true)}>
              ☰ <span>{menuLabels[activeMenu] || 'Menu'}</span>
            </button>
          </div>
          {adminPanels[activeMenu] || <div className="empty-state"><h3>Pilih menu di sidebar</h3></div>}
        </div>
      </div>
    </>
  );
}
