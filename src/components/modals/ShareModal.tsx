import React, { useState } from 'react';
import {
  Share2,
  Laptop,
  HardDrive,
  X,
  FileText,
  Users,
  FileDown,
  WifiOff,
  CheckCircle2
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { downloadFullAppBundleHtml } from '../../utils/htmlExportHelper';

interface ShareModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ShareModal: React.FC<ShareModalProps> = ({ isOpen, onClose }) => {
  const { db, showSaveNotification } = useApp();
  const [activeTab, setActiveTab] = useState<'link' | 'laptop_lain' | 'publikasi_hasil'>('link');
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadDone, setDownloadDone] = useState(false);

  if (!isOpen) return null;

  const handleDownloadOfflineHtml = async () => {
    try {
      setIsDownloading(true);
      await downloadFullAppBundleHtml(db);
      setDownloadDone(true);
      showSaveNotification('File Aplikasi Offline (.html) siap disalin ke Flashdisk!');
      setTimeout(() => setDownloadDone(false), 4000);
    } catch {
      showSaveNotification('Gagal menyiapkan file offline (.html).');
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4 overflow-y-auto animate-fadeIn">
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full overflow-hidden border border-slate-200 my-8">
        {/* Header */}
        <div className="bg-gradient-to-r from-teal-700 via-emerald-800 to-slate-900 p-6 text-white relative">
          <button
            onClick={onClose}
            aria-label="Tutup jendela"
            className="absolute top-4 right-4 text-white/80 hover:text-white bg-black/20 hover:bg-black/40 rounded-full p-2 transition-colors cursor-pointer"
          >
            <X size={20} />
          </button>

          <div className="flex items-start gap-4">
            <div className="p-3.5 bg-gradient-to-br from-teal-400 to-emerald-600 rounded-2xl shadow-lg border border-white/20 shrink-0">
              <Share2 size={32} className="text-white" />
            </div>
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-white/20 text-teal-100 border border-white/20 mb-1.5">
                <WifiOff size={13} /> Berbagi Aplikasi Offline (Flashdisk &amp; Lokal)
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-white">
                Bagikan Aplikasi Offline ke Laptop Guru
              </h2>
              <p className="text-xs sm:text-sm text-teal-100 mt-1">
                Salin ke flashdisk agar guru lain di sekolah pedalaman Papua dapat membuka dan mencetak rapor tanpa sambungan internet.
              </p>
            </div>
          </div>
        </div>

        {/* Tab Navigasi */}
        <div className="flex border-b border-slate-200 text-xs font-semibold bg-slate-50">
          <button
            onClick={() => setActiveTab('link')}
            className={`flex-1 py-3 px-4 border-b-2 text-center transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
              activeTab === 'link'
                ? 'border-emerald-600 text-emerald-800 bg-white font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <HardDrive size={15} />
            <span>1. File Flashdisk Offline (.HTML)</span>
          </button>
          <button
            onClick={() => setActiveTab('laptop_lain')}
            className={`flex-1 py-3 px-4 border-b-2 text-center transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
              activeTab === 'laptop_lain'
                ? 'border-emerald-600 text-emerald-800 bg-white font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Laptop size={15} />
            <span>2. Pasang di Laptop Lain</span>
          </button>
          <button
            onClick={() => setActiveTab('publikasi_hasil')}
            className={`flex-1 py-3 px-4 border-b-2 text-center transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
              activeTab === 'publikasi_hasil'
                ? 'border-emerald-600 text-emerald-800 bg-white font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <FileText size={15} />
            <span>3. Cetak &amp; Bagikan Rapor</span>
          </button>
        </div>

        {/* Body Content */}
        <div className="p-6 space-y-5 text-sm text-slate-700">
          {/* TAB 1: FILE FLASHDISK OFFLINE */}
          {activeTab === 'link' && (
            <div className="space-y-4">
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 text-xs text-emerald-950 space-y-2">
                <div className="flex items-center gap-2 font-bold text-emerald-900 text-sm">
                  <WifiOff size={16} className="text-emerald-700" />
                  <span>Berbagi 100% Offline Tanpa Internet via Flashdisk:</span>
                </div>
                <p className="leading-relaxed">
                  Unduh 1 file <strong>Aplikasi Rapor Offline (.html)</strong> yang sudah berisi aplikasi lengkap beserta data sekolah. Salin file tersebut ke Flashdisk lalu buka di laptop guru mana saja tanpa internet.
                </p>
              </div>

              <button
                type="button"
                onClick={handleDownloadOfflineHtml}
                disabled={isDownloading}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-emerald-700 hover:bg-emerald-600 text-white font-bold text-xs rounded-xl shadow-md transition-all cursor-pointer disabled:opacity-60"
              >
                {downloadDone ? <CheckCircle2 size={16} /> : <FileDown size={16} />}
                <span>
                  {isDownloading
                    ? 'Menyiapkan File Offline (.html)...'
                    : downloadDone
                    ? 'File Offline (.html) Berhasil Diunduh!'
                    : 'Unduh File Aplikasi Offline (.html) untuk Flashdisk'}
                </span>
              </button>

              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-600 space-y-1">
                <p className="font-bold text-slate-800">Cara Membagikan ke Rekan Guru:</p>
                <ol className="list-decimal list-inside space-y-1">
                  <li>Klik tombol unduh di atas untuk menyimpan file <code>.html</code> ke komputer.</li>
                  <li>Salin file tersebut ke Flashdisk / USB atau kirim lewat Bluetooth/kabel data.</li>
                  <li>Di laptop rekan guru, cukup klik ganda file <code>.html</code> — langsung jalan tanpa sinyal internet.</li>
                </ol>
              </div>
            </div>
          )}

          {/* TAB 2: PASANG DI LAPTOP LAIN */}
          {activeTab === 'laptop_lain' && (
            <div className="space-y-4">
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 text-xs text-blue-950 space-y-1.5">
                <div className="flex items-center gap-2 font-bold text-blue-900 text-sm">
                  <Laptop size={17} className="text-blue-700" />
                  <span>Bisa Dipasang di Berapa Banyak Laptop?</span>
                </div>
                <p className="leading-relaxed">
                  <strong>BISA DI SEMUA LAPTOP</strong> (tidak ada batasan jumlah laptop). Anda bisa memasang software ini di 1, 5, 10, atau seluruh laptop guru kelas dan ruang guru SD Negeri Balil.
                </p>
              </div>

              <div className="space-y-3">
                <h4 className="font-bold text-xs text-slate-800 uppercase tracking-wider">
                  Cara Memasang di Laptop Guru Lain (Langkah Demi Langkah):
                </h4>

                <div className="grid grid-cols-1 gap-2.5 text-xs">
                  <div className="p-3 bg-white rounded-xl border border-slate-200 shadow-2xs flex items-start gap-3">
                    <span className="w-6 h-6 rounded-full bg-blue-600 text-white font-black inline-flex items-center justify-center text-xs shrink-0 mt-0.5">1</span>
                    <div>
                      <p className="font-bold text-slate-800">Kirimkan Tautan Web ke Laptop Rekan</p>
                      <p className="text-slate-600 mt-0.5">
                        Kirimkan link aplikasi lewat WhatsApp Web atau ketik alamat link di browser laptop rekan guru (Google Chrome atau Microsoft Edge).
                      </p>
                    </div>
                  </div>

                  <div className="p-3 bg-white rounded-xl border border-slate-200 shadow-2xs flex items-start gap-3">
                    <span className="w-6 h-6 rounded-full bg-blue-600 text-white font-black inline-flex items-center justify-center text-xs shrink-0 mt-0.5">2</span>
                    <div>
                      <p className="font-bold text-slate-800">Buka Link dan Klik &quot;INSTAL DI LAPTOP (OFFLINE)&quot;</p>
                      <p className="text-slate-600 mt-0.5">
                        Di sudut kanan atas layar laptop rekan guru, klik tombol <strong>INSTAL DI LAPTOP (OFFLINE)</strong> lalu klik <strong>PASANG SEKARANG</strong>.
                      </p>
                    </div>
                  </div>

                  <div className="p-3 bg-white rounded-xl border border-slate-200 shadow-2xs flex items-start gap-3">
                    <span className="w-6 h-6 rounded-full bg-emerald-600 text-white font-black inline-flex items-center justify-center text-xs shrink-0 mt-0.5">3</span>
                    <div>
                      <p className="font-bold text-slate-800">Selesai! Aplikasi Siap Digunakan Tanpa Internet</p>
                      <p className="text-slate-600 mt-0.5">
                        Ikon aplikasi akan tampil di Desktop laptop rekan guru. Mulai saat itu, rekan guru bisa mematikan koneksi internet dan tetap dapat mengisi nilai serta mencetak rapor kapan saja.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Sinkronisasi Data dengan Flashdisk */}
              <div className="p-4 bg-slate-900 text-white rounded-xl space-y-2 text-xs">
                <div className="flex items-center gap-2 font-bold text-amber-300">
                  <HardDrive size={16} />
                  <span>Cara Memindahkan Nilai / Data Siswa Antar Laptop (Via Flashdisk):</span>
                </div>
                <p className="text-slate-300 leading-relaxed">
                  Jika guru kelas A mengisi nilai di laptopnya dan ingin memindahkannya ke laptop Kepala Sekolah:
                </p>
                <ol className="list-decimal list-inside space-y-1 text-slate-200 font-medium pl-1">
                  <li>Di laptop guru: Buka menu <strong>Backup & Restore DB</strong> ➔ klik <strong>Simpan Cadangan (.json)</strong> ke flashdisk.</li>
                  <li>Colok flashdisk ke laptop kedua / kepala sekolah.</li>
                  <li>Di laptop kedua: Buka menu <strong>Backup & Restore DB</strong> ➔ klik <strong>Pulihkan dari File (.json)</strong>.</li>
                  <li>Semua nilai dan rapor langsung pindah lengkap tanpa perlu internet!</li>
                </ol>
              </div>
            </div>
          )}

          {/* TAB 3: PUBLIKASIKAN HASIL RAPOR */}
          {activeTab === 'publikasi_hasil' && (
            <div className="space-y-4">
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-xs text-amber-950 space-y-1.5">
                <div className="flex items-center gap-2 font-bold text-amber-900 text-sm">
                  <Users size={17} className="text-amber-700" />
                  <span>Bagaimana Cara Mempublikasikan agar Dilihat Orang Lain?</span>
                </div>
                <p className="leading-relaxed">
                  Agar hasil capaian belajar, nilai rapor, dan piagam dapat dilihat dan diperiksa oleh orang tua siswa, Kepala Sekolah, atau Pengawas Dinas, Anda memiliki 3 pilihan cara:
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                {/* Opsi 1 */}
                <div className="p-3.5 bg-white rounded-xl border border-slate-200 shadow-2xs space-y-2 flex flex-col justify-between">
                  <div>
                    <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 font-bold text-[10px]">Opsi 1</span>
                    <h4 className="font-bold text-slate-800 mt-1">Kirim File PDF</h4>
                    <p className="text-slate-600 text-[11px] mt-1 leading-relaxed">
                      Buka menu <strong>Cetak Rapor</strong> ➔ pilih siswa ➔ klik <strong>Cetak Lembar Ini</strong> ➔ pada tujuan printer pilih <strong>&quot;Simpan sebagai PDF&quot;</strong>. Kirimkan file PDF ke WhatsApp orang tua siswa.
                    </p>
                  </div>
                  <div className="pt-2">
                    <span className="text-[10px] text-emerald-700 font-bold">✓ Paling Praktis untuk Orang Tua</span>
                  </div>
                </div>

                {/* Opsi 2 */}
                <div className="p-3.5 bg-white rounded-xl border border-slate-200 shadow-2xs space-y-2 flex flex-col justify-between">
                  <div>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px]">Opsi 2</span>
                    <h4 className="font-bold text-slate-800 mt-1">Cetak Lembar Fisik</h4>
                    <p className="text-slate-600 text-[11px] mt-1 leading-relaxed">
                      Sambungkan laptop ke printer kabel/WiFi ➔ klik <strong>Cetak Rapor</strong> pada kertas A4 standar Kurikulum Merdeka untuk pembagian rapor resmi kenaikan kelas di sekolah.
                    </p>
                  </div>
                  <div className="pt-2">
                    <span className="text-[10px] text-emerald-700 font-bold">✓ Wajib untuk Arsip Sekolah</span>
                  </div>
                </div>

                {/* Opsi 3 */}
                <div className="p-3.5 bg-white rounded-xl border border-slate-200 shadow-2xs space-y-2 flex flex-col justify-between">
                  <div>
                    <span className="px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 font-bold text-[10px]">Opsi 3</span>
                    <h4 className="font-bold text-slate-800 mt-1">Expor Spreadsheet Excel</h4>
                    <p className="text-slate-600 text-[11px] mt-1 leading-relaxed">
                      Klik tombol <strong>Expor (.xlsx)</strong> pada menu Rekap Nilai atau Data Siswa untuk menyerahkan laporan hasil belajar ke Dinas Pendidikan atau Pengawas Sekolah.
                    </p>
                  </div>
                  <div className="pt-2">
                    <span className="text-[10px] text-purple-700 font-bold">✓ Standar Laporan Dinas</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
          <div className="text-[11px] text-slate-500">
            Aplikasi Rapor SD Negeri Balil • Bebas Dibagikan ke Seluruh Rekan Guru
          </div>
          <button
            onClick={onClose}
            className="px-5 py-2 bg-slate-800 hover:bg-slate-700 text-white font-semibold rounded-xl text-xs transition-colors cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};
