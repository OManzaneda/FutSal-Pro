import React, { useState, useCallback } from 'react';
import Cropper, { Area } from 'react-easy-crop';
import { motion } from 'motion/react';
import { X, Check, RotateCw, ZoomIn, ZoomOut, Circle, Square, RotateCcw } from 'lucide-react';
import { getCroppedImg } from '../lib/cropUtils';

export interface ImageCropModalProps {
  isOpen: boolean;
  imageSrc: string | null;
  onCropComplete: (croppedBase64: string) => void;
  onCancel: () => void;
  initialCropShape?: 'round' | 'rect';
  title?: string;
}

export const ImageCropModal: React.FC<ImageCropModalProps> = ({
  isOpen,
  imageSrc,
  onCropComplete,
  onCancel,
  initialCropShape = 'round',
  title = 'Ajustar y Recortar Foto'
}) => {
  const [crop, setCrop] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [cropShape, setCropShape] = useState<'round' | 'rect'>(initialCropShape);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const onCropChange = useCallback((newCrop: { x: number; y: number }) => {
    setCrop(newCrop);
  }, []);

  const onZoomChange = useCallback((newZoom: number) => {
    setZoom(newZoom);
  }, []);

  const onCropAreaChange = useCallback((_croppedArea: Area, currentCroppedAreaPixels: Area) => {
    setCroppedAreaPixels(currentCroppedAreaPixels);
  }, []);

  const handleApply = async () => {
    if (!imageSrc || !croppedAreaPixels) return;

    try {
      setIsProcessing(true);
      const croppedImage = await getCroppedImg(imageSrc, croppedAreaPixels, rotation, 280);
      onCropComplete(croppedImage);
    } catch (error) {
      console.error('Error al recortar la imagen:', error);
      // Fallback: If crop fails for any unexpected reason, pass the downscaled image safely
      onCropComplete(imageSrc);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReset = () => {
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setRotation(0);
  };

  if (!isOpen || !imageSrc) return null;

  return (
    <div 
      className="fixed inset-0 z-[99990] flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md select-none"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isProcessing) onCancel();
      }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 10 }}
        className="bg-zinc-900 border border-white/10 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl flex flex-col max-h-[95vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 bg-zinc-950/40">
          <div>
            <h3 className="text-sm font-bold text-white uppercase tracking-wider">{title}</h3>
            <p className="text-[10px] text-zinc-400">Arrastra para centrar y ajusta el zoom</p>
          </div>
          <button
            onClick={onCancel}
            disabled={isProcessing}
            className="p-1.5 text-zinc-400 hover:text-white rounded-lg hover:bg-white/5 transition-colors disabled:opacity-50"
            title="Cancelar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Cropper Canvas Area */}
        <div className="relative w-full aspect-square bg-black overflow-hidden flex items-center justify-center">
          <Cropper
            image={imageSrc}
            crop={crop}
            zoom={zoom}
            rotation={rotation}
            aspect={1}
            cropShape={cropShape}
            showGrid={true}
            minZoom={0.2}
            restrictPosition={false}
            onCropChange={onCropChange}
            onZoomChange={onZoomChange}
            onCropComplete={onCropAreaChange}
            classes={{
              containerClassName: 'w-full h-full relative',
              cropAreaClassName: 'border-2 border-emerald-400/80 shadow-2xl'
            }}
          />
        </div>

        {/* Control Toolbar */}
        <div className="p-3 sm:p-4 bg-zinc-950/50 space-y-3 border-t border-white/5">
          {/* Zoom Control */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => setZoom((z) => Math.max(0.2, Number((z - 0.1).toFixed(2))))}
              className="p-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-lg transition-colors"
              title="Alejar"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <input
              type="range"
              min={0.2}
              max={3}
              step={0.02}
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
              className="flex-1 accent-emerald-500 h-1.5 bg-zinc-800 rounded-lg cursor-pointer"
            />
            <button
              onClick={() => setZoom((z) => Math.min(3, Number((z + 0.1).toFixed(2))))}
              className="p-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-lg transition-colors"
              title="Acercar"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <span className="text-[10px] font-mono text-zinc-400 min-w-[32px] text-right">
              {zoom.toFixed(1)}x
            </span>
          </div>

          {/* Quick Actions (Rotate, Shape, Reset) */}
          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setRotation((r) => (r + 90) % 360)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-[11px] font-bold rounded-lg transition-colors border border-white/5"
                title="Girar 90° hacia la derecha"
              >
                <RotateCw className="w-3 h-3 text-emerald-400" />
                <span>Girar 90°</span>
              </button>

              <button
                onClick={() => setCropShape((s) => (s === 'round' ? 'rect' : 'round'))}
                className="flex items-center gap-1.5 px-2.5 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-[11px] font-bold rounded-lg transition-colors border border-white/5"
                title="Alternar marco circular o cuadrado"
              >
                {cropShape === 'round' ? (
                  <>
                    <Circle className="w-3 h-3 text-emerald-400" />
                    <span className="hidden xs:inline">Círculo</span>
                  </>
                ) : (
                  <>
                    <Square className="w-3 h-3 text-emerald-400" />
                    <span className="hidden xs:inline">Cuadrado</span>
                  </>
                )}
              </button>
            </div>

            <button
              onClick={handleReset}
              className="flex items-center gap-1 text-zinc-400 hover:text-white text-[11px] font-medium px-2 py-1 transition-colors"
              title="Restablecer posición y zoom"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Centrar</span>
            </button>
          </div>
        </div>

        {/* Footer Buttons */}
        <div className="flex items-center justify-end gap-2 px-4 py-3 bg-zinc-900 border-t border-white/10">
          <button
            onClick={onCancel}
            disabled={isProcessing}
            className="px-3.5 py-2 text-xs font-bold text-zinc-400 hover:text-white bg-zinc-800/80 hover:bg-zinc-800 rounded-xl transition-all disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            onClick={handleApply}
            disabled={isProcessing}
            className="px-4 py-2 text-xs font-black text-black bg-emerald-500 hover:bg-emerald-400 rounded-xl transition-all shadow-lg flex items-center gap-1.5 disabled:opacity-50"
          >
            {isProcessing ? (
              <span>Procesando...</span>
            ) : (
              <>
                <Check className="w-3.5 h-3.5 stroke-[3]" />
                <span>Aplicar Recorte</span>
              </>
            )}
          </button>
        </div>
      </motion.div>
    </div>
  );
};
