import { isUnlocked } from "../utils/s19Rules"
import { champions as champion, poolSize, sonaBands } from "../data/seasons"
import { create } from "zustand";
import shopRates from "../assets/tft-shop-drop-rates-data.json";
import { set17TransitionBoards } from "../data/transitionBoards";
import { useSiteStore } from "./siteStore";
import { canDeploy } from "../utils/boardUnits";
import {
  ChampionData,
  ChampionJSON,
  ShopStore,
  MatchesTuple,
  MatchesType,
  SeasonKey,
} from "../types/shopStoreTypes";


const initializeBanner = (season: SeasonKey): Record<string, ChampionData> =>
  Object.fromEntries(Object.values(champion[season].data).map(unit =>
    [unit.id, { ...unit, trait: [...unit.trait], count: poolSize(unit.tier) }]))

const preferredRowsByRange = (range?: number) => {
  if (!range || range <= 1) return [0, 1, 2, 3];
  if (range === 2) return [1, 2, 0, 3];
  if (range === 3) return [2, 3, 1, 0];
  return [3, 2, 1, 0];
};

const findPreferredSpaceIndex = (
  space: (ChampionData | null)[],
  range?: number,
) => {
  const rowOrder = preferredRowsByRange(range);

  for (const row of rowOrder) {
    for (let column = 0; column < 7; column += 1) {
      const index = row * 7 + column;
      if (space[index] === null) return index;
    }
  }

  return -1;
};

const shuffle = <T>(items: T[]) => {
  const next = [...items];
  for (let index = next.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [next[index], next[swapIndex]] = [next[swapIndex], next[index]];
  }
  return next;
};

export const rollShopCards = (
  level: number,
  banner: Record<string, ChampionData>,
  playerSide: Record<string, { owned: number }>,
  season: SeasonKey = "set17",
  unlockedIds: string[] = [],
) => {
  const nextBanner = { ...banner }
  const shop: (ChampionData | null)[] = []
  const rates = shopRates.data.Shop[Math.min(11, Math.max(1, level)) - 1].dropRatesByTier
  for (let slot = 0; slot < 5; slot++) {
    const eligible = Object.values(nextBanner).filter(card => card.count > 0 &&
      (playerSide[card.id]?.owned ?? 0) < 9 &&
      (season !== "set19" || (card.tier <= 5 && isUnlocked(card, unlockedIds, level))))
    const availableRates = rates.filter(rate => rate.rate > 0 && eligible.some(card => card.tier === rate.cost))
    let tierRoll = Math.random() * availableRates.reduce((sum, rate) => sum + rate.rate, 0)
    const rate = availableRates.find(rate => { tierRoll -= rate.rate; return tierRoll < 0 })
    if (!rate) { shop.push(null); continue }
    const candidates = eligible.filter(card => card.tier === rate.cost)
    let cardRoll = Math.random() * candidates.reduce((sum, card) => sum + card.count, 0)
    const card = candidates.find(card => { cardRoll -= card.count; return cardRoll < 0 })
    if (!card) { shop.push(null); continue }
    nextBanner[card.id] = { ...card, count: card.count - 1 }
    shop.push({ ...card, star: 1 })
  }
  return { banner: nextBanner, shop }
}

const getCopiesByStar = (star = 1) => [1, 3, 9][star - 1] ?? 1;

const adjustBannerCount = (
  banner: Record<string, ChampionData>,
  unit: ChampionData | null,
  delta: number,
) => {
  if (!unit || unit.isSummon) return banner;

  const nextBanner = { ...banner };
  const bannerUnit = nextBanner[unit.id];
  if (!bannerUnit) return banner;

  nextBanner[unit.id] = {
    ...bannerUnit,
    count: bannerUnit.count + delta * getCopiesByStar(unit.star),
  };

  return nextBanner;
};

const deductShopCardsFromBanner = (
  banner: Record<string, ChampionData>,
  shopList: (ChampionData | null)[],
) =>
  shopList.reduce(
    (nextBanner, card) => adjustBannerCount(nextBanner, card, -1),
    banner,
  );

const frontTankSlots = [3, 2, 4, 1, 5, 0, 6];
const frontReachSlots = [10, 9, 11, 8, 12, 7, 13];

const backSlotsByCount = (count: number) => {
  if (count >= 4) return [21, 23, 25, 27, 15, 17, 19];
  if (count === 3) return [21, 24, 27, 15, 19, 17];
  if (count === 2) return [21, 27, 24, 15, 19, 17];
  return [24, 21, 27, 17, 15, 19];
};

export const useShopStore = create<ShopStore>((set, get) => {
  const {
    setSeat,
    setSpace,
    setPlayerSide,
    setHoverCard,
    setBlockedSeatIndex,
    setSeatAnimate,
    setSpaceAnimate,
  } = useSiteStore.getState();

  // 找尋場上及備戰席相同卡牌
  const findMatchingCards = (
    card: ChampionData,
    willBeStars: number,
  ): MatchesType => {
    const { space, seat } = useSiteStore.getState();
    let matches: MatchesType = [];

    const toMatchTuple = (i: number, index: number): MatchesTuple => [
      i === 0 ? "space" : "seat",
      index,
    ];

    if (willBeStars === 2) {
      matches = [space, seat].flatMap((list, i) =>
        list.flatMap((item, index) =>
          item && item.id === card.id && item.star === willBeStars - 1
            ? [toMatchTuple(i, index)]
            : [],
        ),
      );
    }

    if (willBeStars === 3) {
      matches = [space, seat].flatMap((list, i) =>
        list.flatMap((item, index) =>
          item && item.id === card.id ? [toMatchTuple(i, index)] : [],
        ),
      );
    }

    return matches;
  };

  // 設置升星動畫
  const playMergeAnimation = (
    site: "seat" | "space",
    index: number,
    willBeStars: number,
  ) => {
    const { setSpaceAnimate, setSeatAnimate } = useSiteStore.getState();

    if (site === "space") {
      setSpaceAnimate((prev) => new Map(prev).set(index, willBeStars));
      setTimeout(() => {
        setSpaceAnimate((prev) => {
          const newMap = new Map(prev);
          newMap.delete(index);
          return newMap;
        });
      }, 1000);
    } else {
      setSeatAnimate((prev) => new Map(prev).set(index, willBeStars));
      setTimeout(() => {
        setSeatAnimate((prev) => {
          const newMap = new Map(prev);
          newMap.delete(index);
          return newMap;
        });
      }, 1000);
    }
  };

  // 合成卡牌
  const mergeCards = (
    matches: MatchesType,
    card: ChampionData,
    willBeStars: number,
  ) => {
    const { seat, space, setSeat, setSpace } = useSiteStore.getState();
    let updatedSpace = [...space];
    let updatedSeat = [...seat];
    let mergeSite = matches[0][0]; // 合成的場地
    let mergeIndex = matches[0][1]; // 合成的位置

    // 將多餘卡牌清除
    matches.slice(1).forEach(([site, index]: [string, number]) => {
      if (site === "space") updatedSpace[index] = null;
      if (site === "seat") updatedSeat[index] = null;
    });

    // 將卡牌升星
    if (mergeSite === "space")
      updatedSpace[mergeIndex] = {
        ...card,
        star: willBeStars,
      };
    if (mergeSite === "seat")
      updatedSeat[mergeIndex] = {
        ...card,
        star: willBeStars,
      };

    // 設置動畫
    playMergeAnimation(mergeSite, mergeIndex, willBeStars);

    setSpace(updatedSpace);
    setSeat(updatedSeat);
  };

  // 購買卡牌時若玩家擁有相同卡牌則可升星
  const getUpStars = (card: ChampionData, willBeStars: number) => {
    const matches = findMatchingCards(card, willBeStars);

    mergeCards(matches, card, willBeStars);
  };

  const loadTransitionBoardFromTemplate = (templateId?: string) => {
    const { season, total, lastTransitionBoardId, level, xp, shopList } =
      get();
    if (season !== "set17") return;

    const seasonChampions = champion[season as SeasonKey]
      .data as ChampionJSON["data"];
    const template = templateId
      ? set17TransitionBoards.find((item) => item.id === templateId)
      : (() => {
          const candidates =
            set17TransitionBoards.length > 1
              ? set17TransitionBoards.filter(
                  (item) => item.id !== lastTransitionBoardId,
                )
              : set17TransitionBoards;

          return candidates[Math.floor(Math.random() * candidates.length)];
        })();

    if (!template) return;

    const twoStarCount = Math.min(
      template.preferredTwoStarIds.length,
      Math.floor(Math.random() * 4) + 1,
    );
    const twoStarIds = new Set(
      shuffle(template.preferredTwoStarIds).slice(0, twoStarCount),
    );

    const boardUnits = template.unitIds
      .map((unitId): ChampionData | null => {
        const championData = seasonChampions[unitId];
        if (!championData) return null;

        return {
          ...championData,
          count: [30, 25, 18, 10, 9, 9][championData.tier - 1],
          star: twoStarIds.has(unitId) ? 2 : 1,
        } satisfies ChampionData;
      })
      .filter((unit): unit is ChampionData => Boolean(unit));

    const frontliners = boardUnits.filter((unit) => (unit.range ?? 1) <= 1);
    const reachFrontliners = boardUnits.filter(
      (unit) => (unit.range ?? 1) === 2,
    );
    const backliners = boardUnits.filter((unit) => (unit.range ?? 1) >= 4);
    const midliners = boardUnits.filter((unit) => {
      const range = unit.range ?? 1;
      return range === 3;
    });

    const nextSpace = Array(28).fill(null) as (ChampionData | null)[];
    const nextSeat = Array(9).fill(null) as (ChampionData | null)[];
    const nextPlayerSide: Record<string, { owned: number }> = {};
    const availableFrontSlots = [...frontTankSlots];
    const availableReachFrontSlots = [...frontReachSlots];
    const availableBackSlots = [...backSlotsByCount(backliners.length)];

    const placeUnit = (unit: ChampionData, slotPool: number[]) => {
      const nextSlot = slotPool.shift();
      if (nextSlot === undefined) return;
      nextSpace[nextSlot] = unit;
      nextPlayerSide[unit.id] = {
        owned:
          (nextPlayerSide[unit.id]?.owned ?? 0) + (unit.star === 2 ? 3 : 1),
      };
    };

    shuffle(frontliners).forEach((unit) =>
      placeUnit(unit, availableFrontSlots),
    );
    shuffle(reachFrontliners).forEach((unit) =>
      placeUnit(unit, availableReachFrontSlots),
    );
    shuffle(midliners).forEach((unit) => {
      const targetPool =
        availableBackSlots.length >
        availableFrontSlots.length + availableReachFrontSlots.length
          ? availableBackSlots
          : availableReachFrontSlots.length > 0
            ? availableReachFrontSlots
            : availableFrontSlots;
      placeUnit(unit, targetPool);
    });
    shuffle(backliners).forEach((unit) => placeUnit(unit, availableBackSlots));

    const nextLevel = level < 7 ? 7 : level;
    const nextXp = level < 7 ? 0 : xp;
    const shouldRefillShop = shopList.every((card) => !card);
    let nextBanner = deductShopCardsFromBanner(
      initializeBanner(season as SeasonKey),
      shopList,
    );

    boardUnits.forEach((unit) => {
      nextBanner = adjustBannerCount(nextBanner, unit, -1);
    });

    const nextShopResult = shouldRefillShop
      ? rollShopCards(nextLevel, nextBanner, nextPlayerSide)
      : null;

    set(() => ({
      level: nextLevel,
      xp: nextXp,
      total,
      shopList: shouldRefillShop
        ? (nextShopResult?.shop ?? Array(5).fill(null))
        : shopList,
      banner: shouldRefillShop
        ? (nextShopResult?.banner ?? nextBanner)
        : nextBanner,
      isOutside: false,
      dragTargetIndex: null,
      isDragging: false,
      lastTransitionBoardId: template.id,
    }));

    setSeat(nextSeat);
    setSpace(nextSpace);
    setPlayerSide(nextPlayerSide);
    setHoverCard(null);
    setBlockedSeatIndex(null);
    setSeatAnimate(new Map());
    setSpaceAnimate(new Map());
  };

  return {
    level: 7,
    xp: 0,
    total: 80,
    season: "set19",
    shopList: Array(5).fill(null),
    banner: initializeBanner("set19"),
    isOutside: false,
    startPosition: { x: 0, y: 0 },
    lastPosition: { x: 0, y: 0 },
    dragOffset: { x: 0, y: 0 },
    dragTargetIndex: null,
    isDragging: false,
    lastTransitionBoardId: null,
    unlockedIds: [], sonaBand: "", questTiers: [],

    setLevel: (updater) => {
      set((state) => ({
        level: Math.min(state.season === "set19" ? 11 : 10, Math.max(1, Math.floor(typeof updater === "function" ? updater(state.level) : updater))),
        xp: 0,
      }));
    },

    setTotal: (updater) => {
      set((state) => ({
        total: typeof updater === "function" ? updater(state.total) : updater,
      }));
    },

    setSeason: (updater: SeasonKey) => {
      set(() => ({
        season: updater,
        unlockedIds: [], sonaBand: "", questTiers: [], lastTransitionBoardId: null,
        isDragging: false, dragTargetIndex: null, isOutside: false,
        banner: initializeBanner(updater),
        shopList: Array(5).fill(null),
        level: 8,
        xp: 0,
        total: 50,
      }));
      setSeat(Array(9).fill(null));
      setSpace(Array(28).fill(null));
      setPlayerSide({});
      setHoverCard(null); setBlockedSeatIndex(null);
      setSeatAnimate(new Map()); setSpaceAnimate(new Map());
    },

    resetRun: (initialLevel: number, initialTotal: number) => {
      const { season } = get();
      const shopList: (ChampionData | null)[] = Array(5).fill(null);
      const normalizedLevel = Math.min(season === "set19" ? 11 : 10, Math.max(1, Math.floor(initialLevel)));
      const normalizedTotal = Math.min(999, Math.max(0, initialTotal));
      const shouldRefillShop = shopList.every((card) => !card);
      const resetBanner = deductShopCardsFromBanner(
        initializeBanner(season as SeasonKey),
        shopList,
      );
      const nextShopResult = shouldRefillShop
        ? rollShopCards(normalizedLevel, resetBanner, {}, season as SeasonKey, [])
        : null;

      set(() => ({
        level: normalizedLevel,
        unlockedIds: [], sonaBand: "", questTiers: [], lastTransitionBoardId: null,
        xp: 0,
        total: normalizedTotal,
        shopList: shouldRefillShop
          ? (nextShopResult?.shop ?? Array(5).fill(null))
          : shopList,
        banner: shouldRefillShop
          ? (nextShopResult?.banner ?? resetBanner)
          : resetBanner,
        isOutside: false,
        dragTargetIndex: null,
        isDragging: false,
      }));

      setSeat(Array(9).fill(null));
      setSpace(Array(28).fill(null));
      setPlayerSide({});
      setHoverCard(null);
      setBlockedSeatIndex(null);
      setSeatAnimate(new Map());
      setSpaceAnimate(new Map());
    },

    loadRandomTransitionBoard: () => {
      loadTransitionBoardFromTemplate();
    },
    loadTransitionBoardById: (templateId) => {
      loadTransitionBoardFromTemplate(templateId);
    },

    setUnlockedIds: (ids) => {
      if (get().season !== "set19") return;
      let unlockedIds = [...new Set(ids)].filter(id => champion.set19.data[id]?.unlock);
      const akalis = unlockedIds.filter(id => id.startsWith("TFT19_akali-"));
      if (akalis.length > 1) unlockedIds = unlockedIds.filter(id => !id.startsWith("TFT19_akali-") || id === akalis.at(-1));
      const { shopList, banner, level } = get();
      let nextBanner = { ...banner };
      const nextShop = shopList.map(card => {
        if (!card || isUnlocked(card, unlockedIds, level)) return card;
        nextBanner = adjustBannerCount(nextBanner, card, 1);
        return null;
      });
      set({ unlockedIds, banner: nextBanner, shopList: nextShop });
    },
    setSonaBand: (band) => set({ sonaBand: sonaBands.includes(band) ? band : "" }),
    setQuestTiers: (tiers) => set({ questTiers: [...new Set(tiers)] }),
    buySpecialCard: (id) => {
      const card = get().banner[id];
      if (card) get().buyCard(card, -1);
    },

    setIsOutside: (updater) => set({ isOutside: updater }),
    setDragTargetIndex: (updater) => set({ dragTargetIndex: updater }),
    setIsDragging: (updater) => set({ isDragging: updater }),

    // 刷新商店
    drawCard: () => {
      const { level, total, shopList, banner, season, unlockedIds } = get();
      const { playerSide } = useSiteStore.getState();
      const numberTotal = Number(total);
      if (numberTotal < 2) return;

      let tempBanner = { ...banner };

      // 將商店上一輪沒有買下的卡放回牌池
      shopList.forEach((card) => {
        if (!card) return;
        const key = Object.keys(tempBanner).find(
          (key) => key === card.id,
        );
        if (key) {
          tempBanner[key] = {
            ...tempBanner[key],
            count: tempBanner[key].count + 1,
          };
        }
      });
      const nextShopResult = rollShopCards(level, tempBanner, playerSide, season as SeasonKey, unlockedIds);

      set({
        banner: nextShopResult.banner,
        shopList: nextShopResult.shop,
        total: numberTotal - 2,
      });
    },

    // 購買經驗
    buyXp: () => {
      const { level, total, xp } = get();
      const xpList = [2, 2, 6, 10, 20, 36, 48, 68, 84, 0];
      const levelNeededXp = xpList[level - 1];
      const numberTotal = Number(total);

      if (level >= 10) return; // 滿等時無法購買經驗
      if (numberTotal < 4) return; // 錢不夠時無法購買

      // 當升級xp不會造成等級提升時
      if (levelNeededXp - xp > 4) {
        set({
          total: numberTotal - 4,
          xp: xp + 4,
        });
      }

      // 當升級xp會造成等級提升時
      if (levelNeededXp - xp <= 4) {
        set({
          total: numberTotal - 4,
          xp: 4 - levelNeededXp + xp,
          level: level + 1,
        });
      }
    },

    // 購買卡牌
    buyCard: (card, index) => {
      const { total, shopList, banner, season, unlockedIds, level } = get();
      const special = index === -1;
      if (special ? season !== "set19" || card.tier !== 7 || !banner[card.id] || banner[card.id].count <= 0 || !isUnlocked(card, unlockedIds, level) : shopList[index]?.id !== card.id) return;
      if (season === "set19" && !isUnlocked(card, unlockedIds, level)) return;
      const { playerSide, setPlayerSide, seat, setSeat } =
        useSiteStore.getState();
      const numberTotal = Number(total);

      const cost = card.tier;
      if ((playerSide[card.id]?.owned ?? 0) >= 9) return;
      if (numberTotal < cost) return;

      // 檢查購買後是否升星
      const canIncreaseStars =
        playerSide[card.id]?.owned === 2 || playerSide[card.id]?.owned === 5;
      const canIncreaseThreeStars = playerSide[card.id]?.owned === 8;

      // 檢查備戰席是否已滿
      let full = true;
      for (let item of Object.values(seat)) {
        if (!item) {
          full = false;
          break;
        }
      }

      // 如果購買英雄無法升星，備戰席又已經滿了，則return
      if (full && !canIncreaseStars && !canIncreaseThreeStars) return;

      // 以下開始購買流程，從商店將牌取出
      set({
        shopList: shopList.map((item, i) => (i === index ? null : item)),
        ...(special ? { banner: { ...banner, [card.id]: { ...banner[card.id], count: banner[card.id].count - 1 } } } : {}),
      });

      // 若購買卡牌後可升至二星
      if (canIncreaseStars) {
        getUpStars(card, 2);
      }

      // 若購買卡牌後可升至三星
      if (canIncreaseThreeStars) {
        getUpStars(card, 3);
      }

      // 將卡牌加入備戰席
      if (!canIncreaseStars && !canIncreaseThreeStars) {
        setSeat((prev) => {
          let done = false;
          return prev.map((item) => {
            if (!item && !done) {
              done = true;
              return {
                ...card,
                star: 1,
              };
            }
            return item;
          });
        });
      }

      // 計入玩家擁有卡牌數量統計
      setPlayerSide((prev) => {
        const newCounter = { ...prev };
        if (!newCounter[card.id]) {
          newCounter[card.id] = {
            owned: 0,
          };
        }
        return {
          ...newCounter,
          [card.id]: {
            owned: newCounter[card.id].owned + 1,
          },
        };
      });

      // 扣除購買英雄費用
      set({
        total: numberTotal - cost,
      });
    },

    // 販賣卡牌
    sellCard: (hoverCard) => {
      if (hoverCard?.cardData?.isSummon) return;

      const { banner, total } = get();
      const { setSeat, setSpace, setPlayerSide, setHoverCard } =
        useSiteStore.getState();
      const cardCount = [1, 3, 9][hoverCard.cardData.star - 1];
      const numberTotal = Number(total);

      // 增加卡池該卡牌數量
      if (hoverCard) {
        const key = Object.keys(banner).find(
          (key) => key === hoverCard.cardData.id,
        );

        if (key)
          set({
            banner: {
              ...banner,
              [key]: {
                ...banner[key],
                count: banner[key].count + cardCount,
              },
            },
          });
      }

      // 將場地內位置清空
      if (hoverCard.place === "seat") {
        setSeat((prev) =>
          prev.map((item, index) => (index === hoverCard.index ? null : item)),
        );
      }
      if (hoverCard.place === "space") {
        setSpace((prev) =>
          prev.map((item, index) => (index === hoverCard.index ? null : item)),
        );
      }

      // 從玩家擁有卡牌統計中扣除該卡牌
      setPlayerSide((prev) => {
        return {
          ...prev,
          [hoverCard.cardData.id]: {
            owned: prev[hoverCard.cardData.id].owned - cardCount,
          },
        };
      });

      // 獲得販賣卡牌費用
      set({
        total: numberTotal + hoverCard.cardData.tier * cardCount,
      });

      // 將存放所選卡牌state清空
      setHoverCard(null);
    },

    // 將卡牌移至備戰席與戰區
    placeCard: (hoverCard) => {
      const { level } = get();
      const { seat, space, setSeat, setSpace, setHoverCard } =
        useSiteStore.getState();

      // 對著備戰區卡牌使用時
      if (hoverCard.place === "seat") {
        // 檢查戰區位置是否已達等級上限(可放置張數與等級相同)


        // 若戰區已滿則return
        if (!canDeploy(space, hoverCard.cardData, level)) {
          setBlockedSeatIndex(hoverCard.index);
          setTimeout(() => {
            setBlockedSeatIndex((prev) =>
              prev === hoverCard.index ? null : prev,
            );
          }, 260);
          return;
        }

        // 將備戰區該位置清空
        setSeat((prev) =>
          prev.map((item, i) => (i === hoverCard.index ? null : item)),
        );

        // 移至戰區
        const targetIndex = findPreferredSpaceIndex(
          space,
          hoverCard.cardData.range,
        );
        if (targetIndex === -1) return;

        setSpace((prev) =>
          prev.map((item, index) =>
            index === targetIndex
              ? {
                  ...hoverCard.cardData,
                }
              : item,
          ),
        );
      }

      // 對著戰區卡牌使用時
      if (hoverCard.place === "space") {
        if (hoverCard.cardData.isSummon) {
          setHoverCard(null);
          return;
        }

        // 檢查備戰區是否已滿
        let full = true;

        for (let item of seat) {
          if (!item) {
            full = false;
            break;
          }
        }

        // 若備戰區已滿則return
        if (full) return;

        // 將戰區該位置清空
        setSpace((prev) =>
          prev.map((item, i) => (i === hoverCard.index ? null : item)),
        );

        // 移至備戰區
        setSeat((prev) => {
          let done = false;
          return prev.map((item) => {
            if (!item && !done) {
              done = true;
              return {
                ...hoverCard.cardData,
              };
            }
            return item;
          });
        });
      }

      setHoverCard(null);
    },

    // 確認拖曳目標是否離開父層框內
    checkIsOutside: (x, y, rect) => {
      const isNowOutside =
        x < rect.left || x > rect.right || y < rect.top || y > rect.bottom;

      set((state) => {
        if (state.isOutside !== isNowOutside) {
          return { isOutside: isNowOutside };
        }
        return state;
      });
    },

    // 拖曳以販售
    dropToSellCard: (hoverCard) => {
      if (!hoverCard) return;
      if (hoverCard.cardData?.isSummon) {
        get().setIsDragging(false);
        return;
      }
      const { sellCard, setIsDragging } = get();
      sellCard(hoverCard);
      setIsDragging(false);
    },
  };
});
