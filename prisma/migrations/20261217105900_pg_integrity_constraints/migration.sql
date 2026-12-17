-- Qudraty LMS: PostgreSQL-native concurrency & domain integrity constraints (ADR-002, ADR-005)

CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE "course_offerings"
  ADD CONSTRAINT "chk_offering_max_capacity_positive"
  CHECK ("max_capacity" IS NULL OR "max_capacity" >= 1);

ALTER TABLE "sessions"
  ADD CONSTRAINT "chk_session_time_order"
  CHECK ("ends_at" > "starts_at");

ALTER TABLE "booking_slots"
  ADD CONSTRAINT "chk_booking_slot_time_order"
  CHECK ("ends_at" > "starts_at");

ALTER TABLE "payments"
  ADD CONSTRAINT "chk_payment_gross_non_negative"
  CHECK ("gross_amount_minor" >= 0);

CREATE UNIQUE INDEX "uniq_student_active_offering_enrollment"
  ON "enrollments" ("student_id", "offering_id")
  WHERE "status" IN ('PENDING_PAYMENT', 'ACTIVE') AND "booking_slot_id" IS NULL;

ALTER TABLE "sessions"
  ADD CONSTRAINT "no_overlapping_instructor_sessions"
  EXCLUDE USING gist (
    "instructor_id" WITH =,
    tsrange("starts_at", "ends_at", '[)') WITH &&
  )
  WHERE ("status" IN ('SCHEDULED', 'RESCHEDULED', 'LIVE'));
