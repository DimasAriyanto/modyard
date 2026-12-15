ALTER TABLE "appointment_resources" ADD COLUMN "company_id" uuid;--> statement-breakpoint
ALTER TABLE "appointments" ADD COLUMN "company_id" uuid;--> statement-breakpoint
ALTER TABLE "rental_units" ADD COLUMN "company_id" uuid;--> statement-breakpoint
ALTER TABLE "rentals" ADD COLUMN "company_id" uuid;--> statement-breakpoint
ALTER TABLE "appointment_resources" ADD CONSTRAINT "appointment_resources_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rental_units" ADD CONSTRAINT "rental_units_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rentals" ADD CONSTRAINT "rentals_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "appointments_company_id_idx" ON "appointments" USING btree ("company_id");--> statement-breakpoint
CREATE INDEX "rentals_company_id_idx" ON "rentals" USING btree ("company_id");--> statement-breakpoint
-- Existing rentals and appointments belong to the first company (the oldest one with no parent)
UPDATE "rentals" SET "company_id" = (SELECT "id" FROM "companies" WHERE "parent_id" IS NULL ORDER BY "created_at", "id" LIMIT 1) WHERE "company_id" IS NULL;--> statement-breakpoint
UPDATE "appointments" SET "company_id" = (SELECT "id" FROM "companies" WHERE "parent_id" IS NULL ORDER BY "created_at", "id" LIMIT 1) WHERE "company_id" IS NULL;--> statement-breakpoint
ALTER TABLE "rentals" ALTER COLUMN "company_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "appointments" ALTER COLUMN "company_id" SET NOT NULL;
