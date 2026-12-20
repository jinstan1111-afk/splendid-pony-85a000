CREATE TYPE "order_status" AS ENUM('Pending', 'Confirmed', 'Preparing', 'Ready', 'Completed', 'Cancelled');--> statement-breakpoint
CREATE TABLE "orders" (
	"request_id" uuid PRIMARY KEY,
	"order_number" text NOT NULL UNIQUE,
	"phone" text NOT NULL,
	"items" jsonb NOT NULL,
	"total" integer NOT NULL,
	"status" "order_status" DEFAULT 'Pending'::"order_status" NOT NULL,
	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "orders_recent_idx" ON "orders" ("created_at","order_number");