// Full links to pages on the live site, put into WhatsApp messages so the
// shop can open exactly what the customer was looking at. Always the live
// domain (never localhost or a preview URL), since the message is read on
// the shop's phone.
export const SITE_URL = 'https://www.mssoft-gsm.com';

export const productLink = (slug: string) => `${SITE_URL}/shop/product/${slug}`;
export const guideLink = (id: string) => `${SITE_URL}/learn-to-repair/${id}`;
export const unlockToolLink = (title: string) => `${SITE_URL}/shop/unlock-tools?q=${encodeURIComponent(title)}`;
