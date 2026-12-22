CREATE TABLE "page_media_usage" (
	"page_id" uuid NOT NULL,
	"asset_id" uuid NOT NULL,
	"field" varchar(300) NOT NULL,
	CONSTRAINT "page_media_usage_page_id_asset_id_field_pk" PRIMARY KEY("page_id","asset_id","field")
);
--> statement-breakpoint
ALTER TABLE "page_media_usage" ADD CONSTRAINT "page_media_usage_page_id_pages_id_fk" FOREIGN KEY ("page_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "page_media_usage" ADD CONSTRAINT "page_media_usage_asset_id_media_assets_id_fk" FOREIGN KEY ("asset_id") REFERENCES "public"."media_assets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "page_media_usage_asset_idx" ON "page_media_usage" USING btree ("asset_id");