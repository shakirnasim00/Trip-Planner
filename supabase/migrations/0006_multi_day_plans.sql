-- Multi-day plans: an all-day plan can run from `day` through `end_day`
alter table public.trip_items add column if not exists end_day date;
alter table public.trip_items drop constraint if exists trip_items_end_day_check;
alter table public.trip_items add constraint trip_items_end_day_check
  check (end_day is null or (day is not null and start_time is null and end_day > day));
