CREATE TABLE "document_sequences" (
	"company_id" uuid NOT NULL,
	"doc_type" varchar(30) NOT NULL,
	"period" varchar(10) NOT NULL,
	"last_number" integer NOT NULL,
	CONSTRAINT "document_sequences_company_id_doc_type_period_pk" PRIMARY KEY("company_id","doc_type","period")
);
--> statement-breakpoint
ALTER TABLE "invoices" DROP CONSTRAINT "invoices_number_unique";--> statement-breakpoint
ALTER TABLE "payments" DROP CONSTRAINT "payments_number_unique";--> statement-breakpoint
ALTER TABLE "companies" ADD COLUMN "number_formats" jsonb;--> statement-breakpoint
ALTER TABLE "payments" ADD COLUMN "company_id" uuid;--> statement-breakpoint
-- A payment belongs to the company of its invoice
UPDATE "payments" SET "company_id" = (SELECT "company_id" FROM "invoices" WHERE "invoices"."id" = "payments"."invoice_id");--> statement-breakpoint
ALTER TABLE "payments" ALTER COLUMN "company_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "document_sequences" ADD CONSTRAINT "document_sequences_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_company_number_unique" UNIQUE("company_id","number");--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_company_number_unique" UNIQUE("company_id","number");