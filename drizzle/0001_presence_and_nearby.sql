CREATE TABLE "nearby_cache" (
	"key" varchar(32) PRIMARY KEY NOT NULL,
	"places" jsonb NOT NULL,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "property_viewers" (
	"property_id" uuid NOT NULL,
	"viewer_id" varchar(40) NOT NULL,
	"last_seen" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "property_viewers_property_id_viewer_id_pk" PRIMARY KEY("property_id","viewer_id")
);
--> statement-breakpoint
ALTER TABLE "property_viewers" ADD CONSTRAINT "property_viewers_property_id_properties_id_fk" FOREIGN KEY ("property_id") REFERENCES "public"."properties"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "property_viewers_seen_idx" ON "property_viewers" USING btree ("property_id","last_seen");