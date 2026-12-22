ALTER TABLE "media_assets" ADD COLUMN "hash" varchar(64);--> statement-breakpoint
CREATE INDEX "media_assets_hash_idx" ON "media_assets" USING btree ("hash");