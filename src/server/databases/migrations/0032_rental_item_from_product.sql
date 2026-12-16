ALTER TABLE "rental_units" DROP CONSTRAINT "rental_units_product_id_products_id_fk";
--> statement-breakpoint
ALTER TABLE "rental_units" ALTER COLUMN "name" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "rental_units" ADD CONSTRAINT "rental_units_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE restrict ON UPDATE no action;