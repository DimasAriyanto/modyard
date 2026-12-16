ALTER TABLE "rental_units" DROP CONSTRAINT "rental_units_name_unique";--> statement-breakpoint
ALTER TABLE "rental_units" ALTER COLUMN "name" SET DATA TYPE varchar(150);--> statement-breakpoint
ALTER TABLE "rental_units" ADD COLUMN "product_id" uuid;--> statement-breakpoint
ALTER TABLE "rental_units" ADD CONSTRAINT "rental_units_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rental_units" ADD CONSTRAINT "rental_units_product_id_unique" UNIQUE("product_id");