-- AlterTable: simulation_runs - add updated_at, started_at, finished_at and status index
ALTER TABLE "simulation_runs" ADD COLUMN "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "simulation_runs" ADD COLUMN "started_at" TIMESTAMP(3);
ALTER TABLE "simulation_runs" ADD COLUMN "finished_at" TIMESTAMP(3);

CREATE INDEX "simulation_runs_status_idx" ON "simulation_runs"("status");

-- CreateTable: simulation_status_history
CREATE TABLE "simulation_status_history" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "run_id" UUID NOT NULL,
    "status" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "simulation_status_history_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "simulation_status_history_run_id_idx" ON "simulation_status_history"("run_id");

-- CreateTable: simulation_events
CREATE TABLE "simulation_events" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "run_id" UUID NOT NULL,
    "event_name" TEXT NOT NULL,
    "payload" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "simulation_events_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "simulation_events_run_id_idx" ON "simulation_events"("run_id");
CREATE INDEX "simulation_events_event_name_idx" ON "simulation_events"("event_name");

-- CreateTable: webhook_subscriptions
CREATE TABLE "webhook_subscriptions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "client_id" UUID NOT NULL,
    "target_url" TEXT NOT NULL,
    "secret" TEXT NOT NULL,
    "events" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "webhook_subscriptions_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "webhook_subscriptions_client_id_idx" ON "webhook_subscriptions"("client_id");

-- CreateTable: webhook_delivery_attempts
CREATE TABLE "webhook_delivery_attempts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "webhook_id" UUID NOT NULL,
    "simulation_id" UUID,
    "event_name" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "response_status" INTEGER,
    "response_body" TEXT,
    "attempt_number" INTEGER NOT NULL,
    "delivered_at" TIMESTAMP(3),
    "failed_at" TIMESTAMP(3),
    "next_retry_at" TIMESTAMP(3),
    "status" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "webhook_delivery_attempts_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "webhook_delivery_attempts_webhook_id_idx" ON "webhook_delivery_attempts"("webhook_id");
CREATE INDEX "webhook_delivery_attempts_simulation_id_idx" ON "webhook_delivery_attempts"("simulation_id");
CREATE INDEX "webhook_delivery_attempts_status_next_retry_at_idx" ON "webhook_delivery_attempts"("status", "next_retry_at");

-- AddForeignKey: simulation_status_history -> simulation_runs
ALTER TABLE "simulation_status_history" ADD CONSTRAINT "simulation_status_history_run_id_fkey" FOREIGN KEY ("run_id") REFERENCES "simulation_runs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey: simulation_events -> simulation_runs
ALTER TABLE "simulation_events" ADD CONSTRAINT "simulation_events_run_id_fkey" FOREIGN KEY ("run_id") REFERENCES "simulation_runs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey: webhook_subscriptions -> api_clients
ALTER TABLE "webhook_subscriptions" ADD CONSTRAINT "webhook_subscriptions_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "api_clients"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey: webhook_delivery_attempts -> webhook_subscriptions
ALTER TABLE "webhook_delivery_attempts" ADD CONSTRAINT "webhook_delivery_attempts_webhook_id_fkey" FOREIGN KEY ("webhook_id") REFERENCES "webhook_subscriptions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey: webhook_delivery_attempts -> simulation_runs
ALTER TABLE "webhook_delivery_attempts" ADD CONSTRAINT "webhook_delivery_attempts_simulation_id_fkey" FOREIGN KEY ("simulation_id") REFERENCES "simulation_runs"("id") ON DELETE SET NULL ON UPDATE CASCADE;
