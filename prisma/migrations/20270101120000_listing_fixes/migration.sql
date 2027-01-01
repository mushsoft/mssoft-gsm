-- Owner's correction (1 Jan 2027): this listing is a screen, not a phone, and
-- costs UGX 60,000. Only touched while it still has the old price, so a later
-- change made in the admin is kept. The slug stays, so existing links work.
UPDATE "Product" SET "title" = 'Vivo Y85 Screen', "price" = 60000, "updatedAt" = now()
WHERE "slug" = 'vivo-y85' AND "price" = 40000;

-- The iPhone 17 has 8GB of RAM, not 12GB.
UPDATE "Product" SET "specs" = jsonb_set("specs", '{ram}', '"8GB"'), "updatedAt" = now()
WHERE "slug" = 'iphone-17' AND "specs"->>'ram' = '12GB';
