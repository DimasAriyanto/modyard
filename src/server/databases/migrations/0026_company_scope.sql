ALTER TABLE "contacts" ADD COLUMN "company_id" uuid;--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN "company_id" uuid;--> statement-breakpoint
-- Documents must belong to a company, so one has to exist before the old invoices are given to it:
-- the first company is made from the business details in Settings, and every user may work in it.
INSERT INTO "companies" ("code", "name", "address", "phone", "email", "logo_url", "currency", "timezone")
SELECT 'HQ',
	COALESCE(NULLIF(trim((SELECT "value" #>> '{}' FROM "app_settings" WHERE "key" = 'app_name' AND "locale" = '' LIMIT 1)), ''), 'My Company'),
	NULLIF(trim((SELECT "value" #>> '{}' FROM "app_settings" WHERE "key" = 'address' AND "locale" = '' LIMIT 1)), ''),
	NULLIF(trim((SELECT "value" #>> '{}' FROM "app_settings" WHERE "key" = 'contact_phone' AND "locale" = '' LIMIT 1)), ''),
	NULLIF(trim((SELECT "value" #>> '{}' FROM "app_settings" WHERE "key" = 'contact_email' AND "locale" = '' LIMIT 1)), ''),
	NULLIF(trim((SELECT "value" #>> '{}' FROM "app_settings" WHERE "key" = 'logo_url' AND "locale" = '' LIMIT 1)), ''),
	NULLIF(upper(left(trim((SELECT "value" #>> '{}' FROM "app_settings" WHERE "key" = 'currency' AND "locale" = '' LIMIT 1)), 3)), ''),
	NULLIF(left(trim((SELECT "value" #>> '{}' FROM "app_settings" WHERE "key" = 'timezone' AND "locale" = '' LIMIT 1)), 60), '')
WHERE NOT EXISTS (SELECT 1 FROM "companies");--> statement-breakpoint
INSERT INTO "user_companies" ("user_id", "company_id", "is_default")
SELECT "users"."id", (SELECT "id" FROM "companies" WHERE "parent_id" IS NULL ORDER BY "created_at" LIMIT 1), true
FROM "users"
WHERE NOT EXISTS (SELECT 1 FROM "user_companies" WHERE "user_companies"."user_id" = "users"."id");--> statement-breakpoint
UPDATE "invoices" SET "company_id" = (SELECT "id" FROM "companies" WHERE "parent_id" IS NULL ORDER BY "created_at" LIMIT 1) WHERE "company_id" IS NULL;--> statement-breakpoint
ALTER TABLE "invoices" ALTER COLUMN "company_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "company_id" uuid;--> statement-breakpoint
ALTER TABLE "contacts" ADD CONSTRAINT "contacts_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "products_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "contacts_company_id_idx" ON "contacts" USING btree ("company_id");--> statement-breakpoint
CREATE INDEX "invoices_company_id_idx" ON "invoices" USING btree ("company_id");--> statement-breakpoint
CREATE INDEX "products_company_id_idx" ON "products" USING btree ("company_id");