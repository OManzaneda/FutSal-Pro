import React from 'react';
import { KitIcon } from './KitIcon';
import { mapFcfKitPattern, normalizeAndSortFcfKits, normalizeHexColor } from '../lib/kitUtils';

export const KitDisplay = ({ kits }: { kits: any[] }) => {
  const orderedKits = normalizeAndSortFcfKits(kits);
  if (orderedKits.length === 0) return null;

  return (
    <div className="col-span-full grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4">
      {orderedKits.map((kit: any, idx: number) => {
        const isPrimary = kit.PRINCIPAL === '1' || (idx === 0 && kit.PRINCIPAL !== '2' && kit.PRINCIPAL !== '0');
        const pattern = mapFcfKitPattern(kit);
        const designLabel = kit.NOMBRE_CAMISETA || kit.DISSENY_CAMISETA || (pattern !== 'solid' ? pattern : '');

        const c1 = normalizeHexColor(kit.COLOR_CAMISETA1 || kit.COLOR_CAMISETA || kit.color1, '#FFFFFF');
        const c2 = normalizeHexColor(kit.COLOR_CAMISETA2 || kit.color2, '') || undefined;
        const p1 = normalizeHexColor(kit.COLOR_PANTALON1 || kit.COLOR_PANTALON || kit.pantsColor, c1 || '#FFFFFF');
        const m1 = normalizeHexColor(kit.COLOR_MEDIAS1 || kit.COLOR_MEDIAS || kit.socksColor, c1 || '#FFFFFF');

        return (
          <div
            key={`kit_display_${idx}`}
            className="bg-zinc-900/60 border border-white/10 rounded-2xl p-4 flex items-center justify-between group hover:bg-zinc-800 transition-all shadow-sm"
          >
            <div className="space-y-1.5">
              <div className="flex flex-col">
                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 w-fit">
                  {isPrimary ? '1ª Equipación' : '2ª Equipación'}
                </span>
                <span className="text-[9px] text-zinc-500 font-bold uppercase tracking-wider pl-1 mt-0.5">
                  {isPrimary ? 'Principal' : 'Alternativa'}
                </span>
              </div>
              {designLabel && (
                <p className="text-[8px] text-zinc-500 font-bold uppercase pl-1 bg-white/5 rounded px-1 w-fit">{designLabel}</p>
              )}
            </div>

            <div className="flex items-center gap-5">
              <div className="flex flex-col items-center gap-1.5">
                <div className="w-14 h-14 flex items-center justify-center bg-black/20 rounded-xl border border-white/5 group-hover:border-white/10 transition-colors">
                  <KitIcon
                    type="shirt"
                    color1={c1}
                    color2={c2}
                    pattern={pattern}
                    className="w-12 h-12"
                  />
                </div>
                <span className="text-[8px] font-black text-zinc-500 uppercase tracking-tighter">Camiseta</span>
              </div>
              <div className="flex flex-col items-center gap-1.5">
                <div className="w-14 h-14 flex items-center justify-center bg-black/20 rounded-xl border border-white/5 group-hover:border-white/10 transition-colors">
                  <KitIcon type="shorts" color1={p1} color2={normalizeHexColor(kit.COLOR_PANTALON2, '') || undefined} className="w-12 h-12" />
                </div>
                <span className="text-[8px] font-black text-zinc-500 uppercase tracking-tighter">Pantalón</span>
              </div>
              <div className="flex flex-col items-center gap-1.5">
                <div className="w-14 h-14 flex items-center justify-center bg-black/20 rounded-xl border border-white/5 group-hover:border-white/10 transition-colors">
                  <KitIcon type="socks" color1={m1} color2={normalizeHexColor(kit.COLOR_MEDIAS2, '') || undefined} className="w-12 h-12" />
                </div>
                <span className="text-[8px] font-black text-zinc-500 uppercase tracking-tighter">Medias</span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};
