CREATE TABLE "signature_images" (
	"id" serial PRIMARY KEY NOT NULL,
	"signatory_name" text NOT NULL,
	"mime_type" text NOT NULL,
	"image" "bytea" NOT NULL,
	"sha256" text NOT NULL,
	"uploaded_by_id" uuid,
	"uploaded_by" text NOT NULL,
	"uploaded_at" timestamp with time zone DEFAULT now() NOT NULL,
	"removed_by_id" uuid,
	"removed_by" text,
	"removed_at" timestamp with time zone,
	CONSTRAINT "signature_images_mime" CHECK ("signature_images"."mime_type" IN ('image/png', 'image/jpeg'))
);
--> statement-breakpoint
ALTER TABLE "signature_images" ADD CONSTRAINT "signature_images_uploaded_by_id_users_id_fk" FOREIGN KEY ("uploaded_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "signature_images" ADD CONSTRAINT "signature_images_removed_by_id_users_id_fk" FOREIGN KEY ("removed_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "signature_images_one_active" ON "signature_images" USING btree ((1)) WHERE "signature_images"."removed_at" IS NULL;