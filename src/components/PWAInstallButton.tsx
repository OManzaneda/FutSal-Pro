import React, { useState, useEffect } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { Smartphone, Download, Share, PlusSquare, Monitor, CheckCircle, X, Sparkles, Check, Image as ImageIcon, Upload, Shield } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { get, set } from 'idb-keyval';
import { ImageCropModal } from './ImageCropModal';
import { downscaleImageBeforeCrop } from '../lib/cropUtils';
import { updatePWAIconCacheAndManifest, downloadAppIconImage } from '../lib/appIconUtils';
import { Team } from '../types';

interface PWAInstallButtonProps {
  t: (key: string) => string;
  className?: string;
  variant?: 'card' | 'compact' | 'button';
  appIconId?: string;
  customAppIcon?: string | null;
  teams?: Team[];
  onSelectAppIcon?: (id: string) => void;
  onUploadCustomAppIcon?: (dataUrl: string) => void;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ 
  t, 
  className = '', 
  variant = 'card',
  appIconId,
  customAppIcon,
  teams,
  onSelectAppIcon,
  onUploadCustomAppIcon
}) => {
  const { isInstallable, isInstalled, install } = usePWAInstall();
  const [showModal, setShowModal] = useState(false);
  const [downloadSuccess, setDownloadSuccess] = useState(false);
  const [downloadMessage, setDownloadMessage] = useState('');
  const [selectedIconId, setSelectedIconId] = useState<string>(() => {
    return localStorage.getItem('futsal_app_icon_id') || 'option1';
  });
  const [customCrestUrl, setCustomCrestUrl] = useState<string | null>(() => {
    return localStorage.getItem('futsal_custom_app_icon') || null;
  });
  const [cropSrc, setCropSrc] = useState<string | null>(null);

  const defaultClubLogo = teams?.find(t => !t.isRival && t.logoUrl)?.logoUrl || teams?.find(t => t.logoUrl)?.logoUrl || null;
  const effectiveIconId = appIconId || selectedIconId;
  const effectiveCustomUrl = customAppIcon !== undefined ? customAppIcon : (customCrestUrl || defaultClubLogo);

  useEffect(() => {
    const loadCustomCrest = async () => {
      try {
        const savedIconId = await get('futsal_app_icon_id');
        if (savedIconId && !appIconId) {
          setSelectedIconId(savedIconId);
        }
        const saved = await get('futsal_custom_app_icon');
        if (saved && customAppIcon === undefined) {
          setCustomCrestUrl(saved);
        }
      } catch (e) {
        console.error('Error loading custom app icon:', e);
      }
    };
    loadCustomCrest();
  }, [appIconId, customAppIcon]);

  const iconOptions = [
    {
      id: 'option1',
      name: 'Balón RFEF Maximizado',
      desc: 'Balón oficial de futsal sobre parquet',
      src: '/futsal_icon_option1.jpg',
    },
    {
      id: 'option2',
      name: 'Logo Oficial FutSal App',
      desc: 'Logo 3D de bienvenida con estela dinámica',
      src: '/futsal_icon_option2.jpg',
    },
    {
      id: 'custom',
      name: 'Escudo de tu Equipo',
      desc: defaultClubLogo ? 'Escudo del club configurado en Ajustes' : 'Sube o selecciona el escudo de tu club',
      src: effectiveCustomUrl || '/futsal_icon_option3.jpg',
      isCustom: true,
    },
  ];

  const selectedIcon = iconOptions.find(o => o.id === effectiveIconId) || iconOptions[0];

  const handleSelectIcon = async (iconId: string) => {
    setSelectedIconId(iconId);
    if (onSelectAppIcon) onSelectAppIcon(iconId);
    try {
      localStorage.setItem('futsal_app_icon_id', iconId);
      await set('futsal_app_icon_id', iconId);
      if (iconId === 'custom' && !customAppIcon && defaultClubLogo) {
        setCustomCrestUrl(defaultClubLogo);
        if (onUploadCustomAppIcon) onUploadCustomAppIcon(defaultClubLogo);
        localStorage.setItem('futsal_custom_app_icon', defaultClubLogo);
        await set('futsal_custom_app_icon', defaultClubLogo);
      }
    } catch (e) {
      console.error('Error saving futsal_app_icon_id:', e);
    }

    const opt = iconOptions.find(o => o.id === iconId);
    if (!opt) return;

    // Update DOM links, dynamic manifest, and Service Worker Cache
    await updatePWAIconCacheAndManifest(opt.src);
  };

  const handleCustomCrestUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const downscaled = await downscaleImageBeforeCrop(file, 800);
      setCropSrc(downscaled);
    } catch (err) {
      console.error('Error pre-processing custom icon:', err);
    }
    if (e.target) e.target.value = '';
  };

  const applyCustomCrest = async (croppedDataUrl: string) => {
    setCropSrc(null);
    setCustomCrestUrl(croppedDataUrl);
    setSelectedIconId('custom');
    if (onUploadCustomAppIcon) onUploadCustomAppIcon(croppedDataUrl);
    if (onSelectAppIcon) onSelectAppIcon('custom');

    try {
      await set('futsal_custom_app_icon', croppedDataUrl);
      localStorage.setItem('futsal_custom_app_icon', croppedDataUrl);
      await set('futsal_app_icon_id', 'custom');
      localStorage.setItem('futsal_app_icon_id', 'custom');
    } catch (err) {
      console.error('Error saving custom app icon:', err);
    }

    // Update DOM links, dynamic manifest, and Service Worker Cache
    await updatePWAIconCacheAndManifest(croppedDataUrl);
  };

  const handleInstallClick = async () => {
    // Ensure manifest and cache are in sync prior to opening prompt
    await updatePWAIconCacheAndManifest(selectedIcon.src);

    if (isInstallable) {
      const success = await install();
      if (!success) {
        setShowModal(true);
      }
    } else {
      setShowModal(true);
    }
  };

  const handleDownloadIconImage = async () => {
    const filename =
      selectedIcon.id === 'custom'
        ? 'FutSalApp-Escudo-512x512.png'
        : selectedIcon.id === 'option2'
          ? 'FutSalApp-Logo-Oficial-512x512.png'
          : 'FutSalApp-Balon-512x512.png';
    const success = await downloadAppIconImage(selectedIcon.src, filename, 512);
    if (success) {
      setDownloadMessage(`Logo ${filename} descargado (PNG 512×512 listo para publicar)`);
      setDownloadSuccess(true);
      setTimeout(() => setDownloadSuccess(false), 4500);
    }
  };

  const handleDownloadUrlShortcut = () => {
    const currentUrl = window.location.href;
    const shortcutContent = `[InternetShortcut]\nURL=${currentUrl}\nIDList=\nHotKey=0\nIconFile=${window.location.origin}${selectedIcon.src}\nIconIndex=0`;
    const blob = new Blob([shortcutContent], { type: 'application/x-mswinurl' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'FutSalApp Pro.url';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setDownloadMessage('Archivo FutSalApp Pro.url descargado correctamente');
    setDownloadSuccess(true);
    setTimeout(() => setDownloadSuccess(false), 4000);
  };

  return (
    <>
      {variant === 'card' ? (
        <div className={`bg-gradient-to-br from-emerald-500/10 via-zinc-900 to-zinc-950 border-y sm:border border-emerald-500/30 sm:rounded-2xl p-4 sm:p-5 shadow-lg relative overflow-hidden ${className}`}>
          <div className="absolute -top-12 -right-12 w-28 h-28 bg-emerald-500/10 rounded-full blur-2xl pointer-events-none" />
          
          <div className="flex items-start justify-between gap-3 mb-3">
            <div className="flex items-center gap-3">
              <img
                src={selectedIcon.src}
                alt="FutSalApp Pro Icon"
                className="w-12 h-12 rounded-xl border-2 border-emerald-500/40 object-cover shadow-md shrink-0 bg-zinc-950"
                referrerPolicy="no-referrer"
              />
              <div>
                <h4 className="text-xs font-black text-white flex items-center gap-1.5 tracking-wide">
                  FutSalApp Pro
                  <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                </h4>
                <p className="text-[10px] text-zinc-400 leading-tight mt-0.5">
                  {t('installAppDesc')}
                </p>
              </div>
            </div>
          </div>

          {/* Icon Options Selector Gallery */}
          <div className="mb-3 space-y-2 pt-2 border-t border-white/5">
            <div className="flex items-center justify-between text-[10px] font-bold text-zinc-400">
              <span className="flex items-center gap-1">
                <ImageIcon className="w-3 h-3 text-emerald-400" />
                Elige el icono de la app:
              </span>
              <span className="text-emerald-400 font-extrabold">{selectedIcon.name}</span>
            </div>
            
            <div className="grid grid-cols-3 gap-2">
              {iconOptions.map((opt) => {
                const isSelected = opt.id === effectiveIconId;
                return (
                  <button
                    key={opt.id}
                    onClick={() => handleSelectIcon(opt.id)}
                    className={`relative p-1.5 rounded-lg border text-left transition-all flex flex-col items-center gap-1 group ${
                      isSelected
                        ? 'border-emerald-500 bg-emerald-500/10 ring-2 ring-emerald-500/30'
                        : 'border-white/10 bg-black/40 hover:border-white/20 hover:bg-white/5'
                    }`}
                  >
                    <div className="relative">
                      <img
                        src={opt.src}
                        alt={opt.name}
                        className="w-10 h-10 rounded-lg object-cover border border-white/10 shadow bg-zinc-950"
                        referrerPolicy="no-referrer"
                      />
                      {isSelected && (
                        <div className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-emerald-500 text-black flex items-center justify-center shadow">
                          <Check className="w-2.5 h-2.5 stroke-[3]" />
                        </div>
                      )}
                    </div>
                    <span className={`text-[8px] font-bold text-center leading-tight truncate w-full ${isSelected ? 'text-emerald-400' : 'text-zinc-400'}`}>
                      {opt.id === 'custom' ? 'Escudo Club' : opt.id === 'option2' ? 'Logo App' : 'Balón RFEF'}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Custom Crest File Upload Input for Option 3 */}
            <div className="pt-1">
              <label className="w-full py-1.5 px-2.5 rounded-lg border border-dashed border-emerald-500/40 bg-emerald-500/5 hover:bg-emerald-500/10 text-emerald-400 text-[10px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors">
                <Shield className="w-3.5 h-3.5" />
                <span>{customCrestUrl ? 'Cambiar Escudo de Tu Equipo' : 'Subir Escudo / Logo de Tu Equipo'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleCustomCrestUpload}
                />
              </label>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <button
              onClick={handleInstallClick}
              className="flex-1 py-2 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-black flex items-center justify-center gap-2 shadow-md transition-all active:scale-[0.98] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 stroke-[2.5]" />
              {isInstalled ? t('appInstalled') : t('installApp')}
            </button>
            <button
              type="button"
              onClick={handleDownloadIconImage}
              className="py-2 px-3 rounded-lg border border-white/15 bg-black/40 hover:bg-white/10 text-zinc-200 hover:text-white text-xs font-bold flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer"
              title="Descargar el logo seleccionado en PNG 512×512 listo para publicar en Google Cloud o tiendas"
            >
              <ImageIcon className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>Descargar Logo (PNG)</span>
            </button>
          </div>
          {downloadSuccess && !showModal && (
            <p className="mt-2 text-[10px] text-emerald-400 text-center font-bold flex items-center justify-center gap-1">
              <CheckCircle className="w-3 h-3 shrink-0" /> {downloadMessage}
            </p>
          )}
        </div>
      ) : variant === 'button' ? (
        <button
          onClick={handleInstallClick}
          className={`py-2 px-3 rounded-lg border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 text-xs font-bold flex items-center justify-center gap-2 transition-all ${className}`}
        >
          <Smartphone className="w-4 h-4" />
          {t('installApp')}
        </button>
      ) : (
        <button
          onClick={handleInstallClick}
          className={`p-1.5 rounded-md border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 text-[10px] font-bold flex items-center gap-1.5 hover:bg-emerald-500/20 transition-all ${className}`}
        >
          <Smartphone className="w-3.5 h-3.5" />
          {t('installApp')}
        </button>
      )}

      <AnimatePresence>
        {showModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-2xl shadow-2xl p-5 overflow-hidden relative text-white"
            >
              <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
                <div className="flex items-center gap-2.5">
                  <img
                    src={selectedIcon.src}
                    alt="FutSalApp Pro Icon"
                    className="w-9 h-9 rounded-lg border border-emerald-500/40 object-cover"
                    referrerPolicy="no-referrer"
                  />
                  <div>
                    <h3 className="text-sm font-bold text-white">{t('installGuideTitle')}</h3>
                    <p className="text-[10px] font-bold text-emerald-400">FutSalApp Pro</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowModal(false)}
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="py-4 space-y-4">
                {/* iOS Instructions */}
                <div className="p-3.5 rounded-xl bg-zinc-950/80 border border-zinc-800 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-emerald-400">
                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-[9px] uppercase tracking-wider">iPhone / iPad</span>
                  </div>
                  <div className="space-y-2 text-xs text-zinc-300">
                    <div className="flex items-start gap-2.5">
                      <div className="p-1 rounded bg-zinc-800 text-zinc-300 shrink-0 mt-0.5">
                        <Share className="w-3.5 h-3.5" />
                      </div>
                      <p className="leading-snug">{t('installIOSStep1')}</p>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <div className="p-1 rounded bg-zinc-800 text-zinc-300 shrink-0 mt-0.5">
                        <PlusSquare className="w-3.5 h-3.5" />
                      </div>
                      <p className="leading-snug">{t('installIOSStep2')}</p>
                    </div>
                  </div>
                </div>

                {/* Android / PC Desktop Instructions */}
                <div className="p-3.5 rounded-xl bg-zinc-950/80 border border-zinc-800 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-cyan-400">
                    <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 text-[9px] uppercase tracking-wider">Android / Windows / Mac</span>
                  </div>
                  <div className="space-y-2 text-xs text-zinc-300">
                    <div className="flex items-start gap-2.5">
                      <div className="p-1 rounded bg-zinc-800 text-zinc-300 shrink-0 mt-0.5">
                        <Monitor className="w-3.5 h-3.5" />
                      </div>
                      <p className="leading-snug">{t('installDesktopStep1')}</p>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <div className="p-1 rounded bg-zinc-800 text-zinc-300 shrink-0 mt-0.5">
                        <Download className="w-3.5 h-3.5" />
                      </div>
                      <p className="leading-snug">{t('installDesktopStep2')}</p>
                    </div>
                  </div>
                </div>

                {/* Download Options for Mobile & Desktop */}
                <div className="pt-2 border-t border-zinc-800 flex flex-col gap-2">
                  <button
                    onClick={handleDownloadIconImage}
                    className="w-full py-2.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-black flex items-center justify-center gap-2 shadow-md transition-all active:scale-[0.98]"
                  >
                    <Download className="w-4 h-4 stroke-[2.5]" />
                    Descargar Imagen del {selectedIcon.id === 'custom' ? 'Escudo' : 'Icono'} (PNG para Móvil)
                  </button>

                  <button
                    onClick={handleDownloadUrlShortcut}
                    className="w-full py-2 px-3 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
                  >
                    <Monitor className="w-3.5 h-3.5 text-zinc-400" />
                    Descargar Acceso Directo (.url para PC)
                  </button>
                  {downloadSuccess && (
                    <p className="text-[10px] text-emerald-400 text-center font-bold flex items-center justify-center gap-1">
                      <CheckCircle className="w-3 h-3" /> {downloadMessage || 'Descargado correctamente'}
                    </p>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-zinc-800 flex justify-end">
                <button
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-lg bg-emerald-500 text-black text-xs font-black hover:bg-emerald-400 transition-colors"
                >
                  Entendido
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <ImageCropModal
        isOpen={!!cropSrc}
        imageSrc={cropSrc}
        title="Ajustar Icono de la App"
        initialCropShape="rect"
        onCancel={() => setCropSrc(null)}
        onCropComplete={applyCustomCrest}
      />
    </>
  );
};
