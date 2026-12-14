-- Adds Event and Food to the kinds of itinerary items
alter table public.trip_items drop constraint if exists trip_items_kind_check;
alter table public.trip_items add constraint trip_items_kind_check
  check (kind in ('flight', 'stay', 'road', 'event', 'activity', 'food'));
