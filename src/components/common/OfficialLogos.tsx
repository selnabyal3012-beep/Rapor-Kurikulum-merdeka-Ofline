import React from 'react';
import { useApp } from '../../context/AppContext';

interface LogoProps {
  url?: string;
  className?: string;
  size?: number;
  widthPx?: number;
  heightPx?: number;
  maxScale?: number;
  ignoreGlobalScale?: boolean;
  label?: string;
}

/**
 * Helper kompresi logo gambar di browser agar ukuran selalu ringan (< 50 KB)
 * sehingga tidak membebani penyimpanan offline / localStorage aplikasi.
 */
export async function compressLogoImageFile(
  file: File,
  maxBytes = 48 * 1024
): Promise<{ dataUrl: string; sizeKb: number }> {
  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Gagal membaca berkas gambar'));
    };
    reader.onerror = () => reject(new Error('Gagal membaca berkas gambar'));
    reader.readAsDataURL(file);
  });

  // Jika SVG atau sudah di bawah batas ukuran, kembalikan langsung
  const estimateBytes = (dataUrl: string) => {
    const base64 = dataUrl.split(',')[1] || '';
    return Math.ceil((base64.length * 3) / 4);
  };

  if (file.type === 'image/svg+xml' || estimateBytes(rawDataUrl) <= maxBytes) {
    return {
      dataUrl: rawDataUrl,
      sizeKb: Math.max(1, Math.round((estimateBytes(rawDataUrl) / 1024) * 10) / 10)
    };
  }

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Gambar tidak dapat dimuat'));
    el.src = rawDataUrl;
  });

  let targetDim = 360;
  let bestUrl = rawDataUrl;

  for (let attempt = 0; attempt < 6; attempt++) {
    const scale = Math.min(1, targetDim / Math.max(img.width, img.height, 1));
    const w = Math.max(48, Math.round(img.width * scale));
    const h = Math.max(48, Math.round(img.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) break;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);

    // Pertahankan transparansi dengan PNG jika kecil, atau WebP/JPEG terkompresi
    const pngAttempt = canvas.toDataURL('image/png');
    if (estimateBytes(pngAttempt) <= maxBytes) {
      bestUrl = pngAttempt;
      break;
    }

    const webpAttempt = canvas.toDataURL('image/webp', 0.82 - attempt * 0.08);
    if (webpAttempt.startsWith('data:image/webp') && estimateBytes(webpAttempt) <= maxBytes) {
      bestUrl = webpAttempt;
      break;
    }

    // Fallback JPEG dengan latar putih bersih
    const jpgCanvas = document.createElement('canvas');
    jpgCanvas.width = w;
    jpgCanvas.height = h;
    const jCtx = jpgCanvas.getContext('2d');
    if (jCtx) {
      jCtx.fillStyle = '#ffffff';
      jCtx.fillRect(0, 0, w, h);
      jCtx.drawImage(img, 0, 0, w, h);
      const q = Math.max(0.45, 0.85 - attempt * 0.08);
      bestUrl = jpgCanvas.toDataURL('image/jpeg', q);
      if (estimateBytes(bestUrl) <= maxBytes) {
        break;
      }
    }

    targetDim = Math.round(targetDim * 0.78);
  }

  return {
    dataUrl: bestUrl,
    sizeKb: Math.max(1, Math.round((estimateBytes(bestUrl) / 1024) * 10) / 10)
  };
}

/**
 * Menghitung dimensi efektif dengan skala global printLogoScale
 */
function resolveLogoDimensions(
  printLogoScale: number,
  size: number,
  widthPx?: number,
  heightPx?: number,
  maxScale?: number,
  ignoreGlobalScale?: boolean
) {
  if (ignoreGlobalScale) {
    return {
      w: Math.round(widthPx ?? size),
      h: Math.round(heightPx ?? size)
    };
  }
  const rawPct = printLogoScale || 100;
  const boundedPct = maxScale ? Math.min(maxScale, rawPct) : rawPct;
  const factor = boundedPct / 100;
  return {
    w: Math.round((widthPx ?? size) * factor),
    h: Math.round((heightPx ?? size) * factor)
  };
}

/**
 * Komponen Lambang Profil Pelajar Pancasila (6 Kelopak Kurikulum Merdeka)
 * Tampil di bagian atas kaver rapor jika pengguna belum mengganti dengan Logo Sekolah.
 */
export const LogoProfilPelajarPancasila: React.FC<LogoProps> = ({
  url,
  className = '',
  size = 112,
  widthPx,
  heightPx,
  maxScale,
  ignoreGlobalScale = false,
  label = 'Profil Pelajar Pancasila'
}) => {
  const { printLogoScale } = useApp();
  const { w, h } = resolveLogoDimensions(printLogoScale, size, widthPx, heightPx, maxScale, ignoreGlobalScale);

  if (url && url.trim().length > 0) {
    return (
      <img
        src={url}
        alt={label}
        className={`${className} object-contain mx-auto block select-none`}
        style={{ width: w, height: h, maxWidth: '100%', maxHeight: '100%' }}
      />
    );
  }

  return (
    <div
      className={`${className} mx-auto flex items-center justify-center shrink-0 select-none`}
      title={label}
      style={{ width: w, height: h }}
    >
      <svg
        viewBox="0 0 220 220"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full mx-auto block"
      >
        {/* 6 Kelopak Profil Pelajar Pancasila */}
        {/* 1. Atas Kiri - Beriman & Bertakwa (Oranye/Amber) */}
        <g>
          <circle cx="76" cy="48" r="27" fill="#D97706" stroke="#92400E" strokeWidth="2" />
          <text x="76" y="42" textAnchor="middle" fill="#FFFFFF" fontSize="6.4" fontWeight="700" fontFamily="sans-serif">
            Beriman &amp;
          </text>
          <text x="76" y="51" textAnchor="middle" fill="#FFFFFF" fontSize="6.4" fontWeight="700" fontFamily="sans-serif">
            Bertakwa
          </text>
          <text x="76" y="60" textAnchor="middle" fill="#FEF3C7" fontSize="5.4" fontWeight="600" fontFamily="sans-serif">
            Akhlak Mulia
          </text>
        </g>

        {/* 2. Atas Kanan - Berkebinekaan Global (Ungu) */}
        <g>
          <circle cx="144" cy="48" r="27" fill="#7C3AED" stroke="#4C1D95" strokeWidth="2" />
          <text x="144" y="45" textAnchor="middle" fill="#FFFFFF" fontSize="6.2" fontWeight="700" fontFamily="sans-serif">
            Berkebinekaan
          </text>
          <text x="144" y="55" textAnchor="middle" fill="#FFFFFF" fontSize="6.4" fontWeight="700" fontFamily="sans-serif">
            Global
          </text>
        </g>

        {/* 3. Tengah Kanan - Bergotong Royong (Biru) */}
        <g>
          <circle cx="172" cy="110" r="27" fill="#0284C7" stroke="#075985" strokeWidth="2" />
          <text x="172" y="107" textAnchor="middle" fill="#FFFFFF" fontSize="6.4" fontWeight="700" fontFamily="sans-serif">
            Bergotong
          </text>
          <text x="172" y="117" textAnchor="middle" fill="#FFFFFF" fontSize="6.4" fontWeight="700" fontFamily="sans-serif">
            Royong
          </text>
        </g>

        {/* 4. Bawah Kanan - Kreatif (Cokelat/Terracotta) */}
        <g>
          <circle cx="144" cy="172" r="27" fill="#9A3412" stroke="#431407" strokeWidth="2" />
          <text x="144" y="174" textAnchor="middle" fill="#FFFFFF" fontSize="7.5" fontWeight="700" fontFamily="sans-serif">
            Kreatif
          </text>
        </g>

        {/* 5. Bawah Kiri - Bernalar Kritis (Hijau) */}
        <g>
          <circle cx="76" cy="172" r="27" fill="#15803D" stroke="#14532D" strokeWidth="2" />
          <text x="76" y="169" textAnchor="middle" fill="#FFFFFF" fontSize="6.6" fontWeight="700" fontFamily="sans-serif">
            Bernalar
          </text>
          <text x="76" y="179" textAnchor="middle" fill="#FFFFFF" fontSize="6.6" fontWeight="700" fontFamily="sans-serif">
            Kritis
          </text>
        </g>

        {/* 6. Tengah Kiri - Mandiri (Merah) */}
        <g>
          <circle cx="48" cy="110" r="27" fill="#DC2626" stroke="#7F1D1D" strokeWidth="2" />
          <text x="48" y="112" textAnchor="middle" fill="#FFFFFF" fontSize="7.4" fontWeight="700" fontFamily="sans-serif">
            Mandiri
          </text>
        </g>

        {/* Cincin Penghubung */}
        <circle cx="110" cy="110" r="46" fill="#FFFFFF" stroke="#1E40AF" strokeWidth="2.5" />
        <circle cx="110" cy="110" r="40" fill="#1D4ED8" stroke="#93C5FD" strokeWidth="2" />

        {/* Teks Pusat: Profil Pelajar Pancasila */}
        <text x="110" y="99" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="800" fontFamily="sans-serif">
          Profil
        </text>
        <text x="110" y="113" textAnchor="middle" fill="#FEF08A" fontSize="11" fontWeight="800" fontFamily="sans-serif">
          Pelajar
        </text>
        <text x="110" y="127" textAnchor="middle" fill="#FFFFFF" fontSize="10.5" fontWeight="800" fontFamily="sans-serif">
          Pancasila
        </text>
      </svg>
    </div>
  );
};

/**
 * Komponen Lambang / Logo Kabupaten (Logo Kiri Pemda / Sekolah)
 * Jika pengguna mengunggah foto logoKiriUrl, maka gambar tersebut yang ditampilkan.
 * Jika belum, ditampilkan emblem resmi Pemda Kabupaten Pegunungan Bintang berbentuk SVG.
 */
export const LogoKabupaten: React.FC<LogoProps> = ({
  url,
  className = '',
  size = 72,
  widthPx,
  heightPx,
  maxScale,
  ignoreGlobalScale = false,
  label = 'PEMKAB PEGUNUNGAN BINTANG'
}) => {
  const { printLogoScale } = useApp();
  const { w, h } = resolveLogoDimensions(printLogoScale, size, widthPx, heightPx, maxScale, ignoreGlobalScale);

  if (url && url.trim().length > 0) {
    return (
      <img
        src={url}
        alt={label}
        className={`${className} object-contain mx-auto block select-none`}
        style={{ width: w, height: h, maxWidth: '100%', maxHeight: '100%' }}
      />
    );
  }

  return (
    <div
      className={`${className} mx-auto flex items-center justify-center shrink-0 text-center select-none`}
      title={label}
      style={{ width: w, height: h }}
    >
      <svg
        viewBox="0 0 100 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full mx-auto block"
      >
        {/* Perisai Luar Emas & Navy */}
        <path
          d="M50 5 L88 20 C88 58 72 82 50 95 C28 82 12 58 12 20 Z"
          fill="#1E3A8A"
          stroke="#D97706"
          strokeWidth="3.5"
        />
        {/* Perisai Dalam */}
        <path
          d="M50 11 L82 24 C82 55 68 76 50 88 C32 76 18 55 18 24 Z"
          fill="#1E40AF"
          stroke="#FDE68A"
          strokeWidth="1.5"
        />
        {/* Pegunungan Bintang (Gunung Salju & Puncak Papua) */}
        <path
          d="M26 62 L42 42 L52 54 L62 38 L74 62 Z"
          fill="#059669"
          stroke="#10B981"
          strokeWidth="1"
        />
        <path d="M42 42 L47 48 L37 48 Z" fill="#FFFFFF" />
        <path d="M62 38 L67 45 L57 45 Z" fill="#FFFFFF" />
        {/* Bintang Emas Bersegi Lima */}
        <polygon
          points="50,18 53,27 62,27 55,32 58,41 50,36 42,41 45,32 38,27 47,27"
          fill="#FBBF24"
          stroke="#B45309"
          strokeWidth="0.8"
        />
        {/* Padi dan Kapas Lingkar Bawah */}
        <path d="M30 68 C40 76 60 76 70 68" stroke="#F59E0B" strokeWidth="2.5" strokeLinecap="round" />
        {/* Pita Bawah */}
        <path
          d="M24 78 Q50 85 76 78 L72 83 Q50 90 28 83 Z"
          fill="#DC2626"
          stroke="#FEF08A"
          strokeWidth="0.8"
        />
        <text
          x="50"
          y="82"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="4"
          fontWeight="900"
          fontFamily="sans-serif"
          letterSpacing="0.5"
        >
          KAB. PEG. BINTANG
        </text>
      </svg>
    </div>
  );
};

/**
 * Komponen Lambang / Logo Tut Wuri Handayani (Kementerian Pendidikan)
 * Jika pengguna mengunggah foto logoKananUrl, maka gambar tersebut yang ditampilkan.
 * Jika belum, ditampilkan lambang resmi Tut Wuri Handayani Kementerian Pendidikan berbentuk SVG.
 */
export const LogoTutWuriHandayani: React.FC<LogoProps> = ({
  url,
  className = '',
  size = 72,
  widthPx,
  heightPx,
  maxScale,
  ignoreGlobalScale = false,
  label = 'TUT WURI HANDAYANI'
}) => {
  const { printLogoScale } = useApp();
  const { w, h } = resolveLogoDimensions(printLogoScale, size, widthPx, heightPx, maxScale, ignoreGlobalScale);

  if (url && url.trim().length > 0) {
    return (
      <img
        src={url}
        alt={label}
        className={`${className} object-contain mx-auto block select-none`}
        style={{ width: w, height: h, maxWidth: '100%', maxHeight: '100%' }}
      />
    );
  }

  return (
    <div
      className={`${className} mx-auto flex items-center justify-center shrink-0 text-center select-none`}
      title={label}
      style={{ width: w, height: h }}
    >
      <svg
        viewBox="0 0 100 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full mx-auto block"
      >
        {/* Segi Lima Biru Khas Tut Wuri Handayani */}
        <polygon points="50,6 92,36 76,88 24,88 8,36" fill="#0284C7" stroke="#FFFFFF" strokeWidth="2" />
        <polygon points="50,9 89,37 74,85 26,85 11,37" fill="#0369A1" stroke="#FDE047" strokeWidth="1.5" />
        {/* Sayap Garuda / Sayap Pendidikan Emas */}
        <path
          d="M50 38 C38 34 26 44 24 58 C32 60 42 56 48 50 Z"
          fill="#F59E0B"
          stroke="#B45309"
          strokeWidth="0.8"
        />
        <path
          d="M50 38 C62 34 74 44 76 58 C68 60 58 56 52 50 Z"
          fill="#F59E0B"
          stroke="#B45309"
          strokeWidth="0.8"
        />
        {/* Buku Terbuka Putih */}
        <path
          d="M26 62 Q50 67 50 74 Q50 67 74 62 L74 72 Q50 77 50 82 Q50 77 26 72 Z"
          fill="#FFFFFF"
          stroke="#0F172A"
          strokeWidth="1"
        />
        {/* Belencong / Api Menyala */}
        <path
          d="M50 20 C46 27 44 32 46 38 C48 42 52 42 54 38 C56 32 54 27 50 20 Z"
          fill="#EF4444"
          stroke="#FEF08A"
          strokeWidth="0.8"
        />
        <circle cx="50" cy="34" r="3.5" fill="#FBBF24" />
        {/* Pita & Teks Tut Wuri Handayani */}
        <path
          d="M22 84 Q50 91 78 84 L76 90 Q50 96 24 90 Z"
          fill="#FFFFFF"
          stroke="#0284C7"
          strokeWidth="0.8"
        />
        <text
          x="50"
          y="88.5"
          textAnchor="middle"
          fill="#0369A1"
          fontSize="4.2"
          fontWeight="900"
          fontFamily="sans-serif"
          letterSpacing="0.4"
        >
          TUT WURI HANDAYANI
        </text>
      </svg>
    </div>
  );
};
