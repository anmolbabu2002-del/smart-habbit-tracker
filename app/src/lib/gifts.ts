// Every 7 votes a plant gains something new you can see (an acorn, a rose, a mushroom). It gets 24
// of them, from its 21st vote; then one by one they turn golden, until the whole plant does at 365.
export const SLOTS = 24;
export const giftsAt = (v: number) => v < 21 ? 0 : Math.min(SLOTS * 2, Math.floor(v / 7) - 2);
export const isGoldGift = (n: number) => n > SLOTS;
export const giftSlot = (n: number) => (n - 1) % SLOTS;
/** Votes until the next one; 0 before they start and once it has them all */
export const toNextGift = (v: number) => giftsAt(v) && giftsAt(v + 7) > giftsAt(v) ? 7 - (v % 7) : 0;
