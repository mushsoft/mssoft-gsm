-- New earbuds prices from the owner (1 Jan 2027). Only touched while they
-- still have the old price, so a later change made in the admin is kept.
UPDATE "Product" SET "price" = 60000, "updatedAt" = now()
WHERE "slug" = 'samsung-galaxy-buds-pro-3' AND "price" = 45000;

UPDATE "Product" SET "price" = 65000, "updatedAt" = now()
WHERE "slug" = 'jbl-buds-pro-3' AND "price" = 50000;
