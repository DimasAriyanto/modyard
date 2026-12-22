CREATE TABLE "media_usage" (
	"source_type" varchar(40) NOT NULL,
	"source_id" varchar(64) NOT NULL,
	"asset_id" uuid NOT NULL,
	"field" varchar(300) NOT NULL,
	CONSTRAINT "media_usage_source_type_source_id_asset_id_field_pk" PRIMARY KEY("source_type","source_id","asset_id","field")
);
--> statement-breakpoint
ALTER TABLE "media_usage" ADD CONSTRAINT "media_usage_asset_id_media_assets_id_fk" FOREIGN KEY ("asset_id") REFERENCES "public"."media_assets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "media_usage_asset_idx" ON "media_usage" USING btree ("asset_id");