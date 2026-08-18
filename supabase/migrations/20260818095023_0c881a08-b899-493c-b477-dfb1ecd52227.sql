CREATE TABLE public.weather_records (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  location_query TEXT NOT NULL,
  resolved_name TEXT NOT NULL,
  country TEXT,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  weather_data JSONB NOT NULL DEFAULT '[]'::jsonb,
  raw_payload JSONB,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.weather_records TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.weather_records TO authenticated;
GRANT ALL ON public.weather_records TO service_role;

ALTER TABLE public.weather_records ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read weather records" ON public.weather_records FOR SELECT USING (true);
CREATE POLICY "Anyone can create weather records" ON public.weather_records FOR INSERT WITH CHECK (true);
CREATE POLICY "Anyone can update weather records" ON public.weather_records FOR UPDATE USING (true) WITH CHECK (true);
CREATE POLICY "Anyone can delete weather records" ON public.weather_records FOR DELETE USING (true);

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER weather_records_set_updated_at
BEFORE UPDATE ON public.weather_records
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();