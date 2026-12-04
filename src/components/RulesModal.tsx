import React from 'react';
import { ITEM_CATALOG } from '../game/rules';
import { ItemId } from '../game/types';
import { ItemLineIcon } from './LineIcons';

interface RulesModalProps {
  onClose: () => void;
}

export const RulesModal: React.FC<RulesModalProps> = ({ onClose }) => {
  const itemIds: ItemId[] = [
    'flashlight',
    'labelA',
    'substituteTicket',
    'soulChip',
    'whiteCard',
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Rules and Tools"
    >
      <div className="w-full max-w-2xl border border-[#e6e2d8]/25 bg-[#08080b] p-6 sm:p-8 shadow-2xl flex flex-col max-h-[86vh]">
        <div className="flex items-start justify-between border-b border-[#e6e2d8]/15 pb-4">
          <div>
            <div className="text-[10px] tracking-[0.26em] uppercase text-[#969084]">
              TABLE GUIDE
            </div>
            <h2 className="mt-1 font-display text-2xl tracking-[0.14em] text-[#ebe6dc]">
              RULES &amp; TOOLS
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="border border-[#e6e2d8]/30 px-3.5 py-1.5 text-xs tracking-[0.18em] uppercase text-[#d8d3c8] hover:border-[#e6e2d8] hover:text-white cursor-pointer"
          >
            CLOSE
          </button>
        </div>

        <div className="vb-scroll mt-5 space-y-5 overflow-y-auto pr-2 text-sm leading-relaxed text-[#c6c0b4]">
          <section className="space-y-2">
            <h3 className="font-display text-xs tracking-[0.22em] uppercase text-[#ebe6dc]">
              基本ルール
            </h3>
            <ul className="space-y-1.5 text-xs sm:text-sm text-[#afa99d]">
              <li>
                ・ブラインド・ディール：互いに配られる最初の1枚目は光を吸収する「ベンタブラックカード」となり、自分にも相手にも正体が見えません。
              </li>
              <li>
                ・山札のシャッフル：2組（104枚）の札をしっかり混ぜて使用します。ベット中は「SHUFFLE」または卓中央の山札をクリックして切り直せます。
              </li>
              <li>
                ・チップの賭けとソウル交換：各局の最初に賭け金を決めます。勝てば賭け金が2倍で戻ります。チップが0になっても、ソウルが2以上あれば自動で自分のソウル1つと引き換えに50チップを得ます。
              </li>
              <li>
                ・ソウルとステージクリア：初期ソウルは5。負けると自分のソウルが減り、闇が迫ります。反対に勝てば相手のソウルを1奪い、相手のソウルをすべて奪い切ると相手の残りチップをすべて徴収したうえで勝利報酬チップを獲得し、次の夜のステージへ進みます。
              </li>
              <li>
                ・対戦相手のAIと難易度：相手も懐中電灯・レッテル「A」・白いカード・代替券・ソウルチップを行使します。難易度は「CALM / DEEP / ABYSS」からいつでも変更できます。
              </li>
              <li>
                ・ブラックジャックと10＋A：絵札（J・Q・K）とAの2枚で作る「ブラックジャック」は、10＋Aや3枚以上の21に対して勝利します。
              </li>
              <li>
                ・ファイブカード：ベンタブラックカードを含めて手札が5枚（追加で4枚相当が揃った状態）に達し、合計が21を超えていなければ無条件で勝利となります。
              </li>
              <li>
                ・22の特例（アビス・リセット）：手札の合計がちょうど「22」になった場合のみ、1ゲームに1度バーストを回避し、手札をすべて捨てて合計0から引き直せます。
              </li>
              <li>
                ・オンライン対戦（PeerJS）：タイトル画面の「ONLINE MATCH」から、自動マッチングの「QUICK PLAY」と合言葉コードを使う「ROOM MATCH」の2通りで対人戦を行えます。
              </li>
            </ul>
          </section>

          <section className="space-y-2.5">
            <h3 className="font-display text-xs tracking-[0.22em] uppercase text-[#ebe6dc]">
              卓上の道具（テーブル左右から直接クリックして使用）
            </h3>
            <div className="space-y-2">
              {itemIds.map((id) => {
                const meta = ITEM_CATALOG[id];
                return (
                  <div
                    key={id}
                    className="flex items-start gap-3 border border-[#e6e2d8]/15 bg-[#0c0c10] p-3"
                  >
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center border border-[#e6e2d8]/25 text-[#e6e2d8]">
                      <ItemLineIcon itemId={id} className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="flex items-baseline gap-2">
                        <span className="text-sm font-medium text-[#ede8de]">
                          {meta.nameJa}
                        </span>
                        <span className="text-[10px] tracking-[0.14em] uppercase text-[#8a8479]">
                          {meta.nameEn}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-[#a59f93]">
                        {meta.shortDesc}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
