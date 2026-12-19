// Seasonal (Christmas and New Year) decorations for the storefront.
//
// Manual switch: set FESTIVE_ENABLED to false after the holidays to remove the
// greeting bar, the snow and the greetings card everywhere at once. Nothing
// else needs changing.
export const FESTIVE_ENABLED = true;

// Auto off date. Even with FESTIVE_ENABLED true, the decorations switch
// themselves off after the holidays so nobody has to remember. This is the end
// of 6 January 2027 in East Africa time (UTC+3), the traditional close of the
// Christmas season.
export const FESTIVE_END = Date.parse('2027-01-06T20:59:59Z');

// True when the festive decorations should show right now: the manual switch is
// on and we are still inside the holiday window.
export function isFestiveOn(now: number = Date.now()): boolean {
  return FESTIVE_ENABLED && now <= FESTIVE_END;
}

// The greeting shown in the top bar and the homepage card. Short hyphens only.
export const FESTIVE_GREETING = 'Merry Christmas and a Happy New Year from MS Soft GSM';
export const FESTIVE_SUBNOTE = 'Shopping for the holidays? Message us on WhatsApp and we deliver across Uganda.';

// A warm one line holiday greeting for the bottom of customer emails. Returns
// an empty string outside the festive window so emails stay plain off season.
export function festiveEmailLine(now: number = Date.now()): string {
  if (!isFestiveOn(now)) return '';
  return `<p style="margin-top:16px;font-size:13px;color:#059669;font-weight:bold;">Merry Christmas and a Happy New Year from all of us at MS Soft GSM.</p>`;
}
