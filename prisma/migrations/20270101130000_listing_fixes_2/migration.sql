-- Owner's confirmation (1 Jan 2027): the iPhone 17 is UK used. Its condition
-- already says so, but the description said "BRAND NEW". Only touched while it
-- still has that text, so a later change made in the admin is kept.
UPDATE "Product" SET "description" = 'UK used iPhone 17, 256GB storage.', "updatedAt" = now()
WHERE "slug" = 'iphone-17' AND upper(trim("description")) = 'BRAND NEW';

-- The Vivo Y85 screen is no longer a hot deal.
UPDATE "Product" SET "isHotDeal" = false, "updatedAt" = now()
WHERE "slug" = 'vivo-y85' AND "isHotDeal";
