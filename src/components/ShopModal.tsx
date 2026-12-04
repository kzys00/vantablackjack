import React from 'react';
import { ITEM_CATALOG } from '../game/rules';
import { Inventory, ItemId } from '../game/types';
import { ChipIcon, ItemLineIcon } from './LineIcons';

interface ShopModalProps {
  chips: number;
  inventory: Inventory;
  message: string;
  onBuy: (item: ItemId) => void;
  onContinue: () => void;
}

export const ShopModal: React.FC<ShopModalProps> = ({
  chips,
  inventory,
  message,
  onBuy,
  onContinue,
}) => {
  const items: ItemId[] = [
    'flashlight',
    'labelA',
    'substituteTicket',
    'soulChip',
    'whiteCard',
  ];

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/78 p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Tabletop Shop"
    >
      <div className="w-full max-w-2xl border border-[#e6e2d8]/25 bg-[#08080b] p-6 sm:p-8 shadow-2xl">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#e6e2d8]/15 pb-4">
          <div>
            <div className="text-[10px] tracking-[0.26em] uppercase text-[#969084]">
              BETWEEN ROUNDS · PROVISIONER
            </div>
            <h2 className="mt-1 font-display text-2xl tracking-[0.14em] text-[#ebe6dc]">
              NIGHT SHOP
            </h2>
          </div>
          <div className="flex items-center gap-2 border border-[#e6e2d8]/20 bg-[#0d0d11] px-3.5 py-1.5">
            <ChipIcon className="w-4 h-4 text-[#d8d3c8]" />
            <span className="font-mono-num text-base text-[#ebe6dc]">{chips}</span>
            <span className="text-[10px] tracking-[0.18em] uppercase text-[#8d877b]">
              CHIPS
            </span>
          </div>
        </div>

        <p className="mt-3 text-xs text-[#a59f93]">{message}</p>

        <div className="mt-4 space-y-2.5">
          {items.map((id) => {
            const meta = ITEM_CATALOG[id];
            const canAfford = chips - meta.price >= 10;
            return (
              <div
                key={id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border border-[#e6e2d8]/15 bg-[#0c0c10] p-3.5"
              >
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center border border-[#e6e2d8]/25 text-[#e6e2d8]">
                    <ItemLineIcon itemId={id} className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-baseline gap-2">
                      <span className="text-sm font-medium text-[#ede8de]">
                        {meta.nameJa}
                      </span>
                      <span className="text-[10px] tracking-[0.14em] uppercase text-[#8b857a]">
                        {meta.nameEn}
                      </span>
                      <span className="font-mono-num text-xs text-[#9b9588]">
                        所持 {inventory[id]}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-[#9f998d]">{meta.shortDesc}</p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!canAfford}
                  onClick={() => onBuy(id)}
                  className={`shrink-0 border px-4 py-2 text-xs tracking-[0.16em] uppercase transition-colors cursor-pointer ${
                    canAfford
                      ? 'border-[#e6e2d8]/45 bg-[#15151b] text-[#ebe6dc] hover:bg-[#e6e2d8] hover:text-[#050507]'
                      : 'border-[#e6e2d8]/10 bg-transparent text-[#5a564f] cursor-not-allowed'
                  }`}
                >
                  BUY · <span className="font-mono-num">{meta.price}</span>
                </button>
              </div>
            );
          })}
        </div>

        <div className="mt-6 flex items-center justify-between border-t border-[#e6e2d8]/15 pt-4">
          <span className="text-[11px] text-[#857f74]">
            ※ 次の勝負のため最低10チップが手元に残ります
          </span>
          <button
            type="button"
            onClick={onContinue}
            className="border border-[#e8e3d8] bg-[#e8e3d8] px-6 py-2.5 text-xs font-display tracking-[0.2em] uppercase text-[#050507] hover:bg-white cursor-pointer"
          >
            NEXT ROUND
          </button>
        </div>
      </div>
    </div>
  );
};
