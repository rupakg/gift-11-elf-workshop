// The gift number is read from package.json "name" (gift-NN-slug) by next.config.mjs, so nothing to edit here.
// Everything else derives from series-config.json.
import config from "./series-config";

export const GIFT_NUMBER = Number(process.env.NEXT_PUBLIC_GIFT_NUMBER) || 1;

export const gift = config.gifts.find((g) => g.n === GIFT_NUMBER)!;
export { config };
