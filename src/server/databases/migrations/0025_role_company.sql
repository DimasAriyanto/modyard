ALTER TABLE "user_role_links" DROP CONSTRAINT "user_role_links_user_id_role_id_pk";--> statement-breakpoint
ALTER TABLE "user_role_links" ADD COLUMN "company_id" uuid;--> statement-breakpoint
CREATE INDEX "user_role_links_company_id_idx" ON "user_role_links" USING btree ("company_id");--> statement-breakpoint
ALTER TABLE "user_role_links" ADD CONSTRAINT "user_role_links_user_role_company_unique" UNIQUE NULLS NOT DISTINCT("user_id","role_id","company_id");