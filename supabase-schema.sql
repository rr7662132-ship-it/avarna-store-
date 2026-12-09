-- AVARNA PLANT STORE - Supabase Database Schema
-- Run this script in your Supabase SQL Editor (https://supabase.com/dashboard/project/_/sql)

-- 1. Create Products Table
CREATE TABLE IF NOT EXISTS public.products (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  scientific_name TEXT,
  price NUMERIC NOT NULL,
  original_price NUMERIC,
  sale_price NUMERIC,
  description TEXT NOT NULL,
  short_description TEXT,
  long_description TEXT,
  category TEXT NOT NULL,
  image TEXT NOT NULL,
  images TEXT[] DEFAULT '{}',
  in_stock BOOLEAN DEFAULT true,
  stock_count INTEGER DEFAULT 10,
  sunlight TEXT DEFAULT 'Indirect Light',
  watering TEXT DEFAULT 'Moderate watering',
  difficulty TEXT DEFAULT 'Easy',
  size TEXT,
  pet_friendly BOOLEAN DEFAULT false,
  air_purifying BOOLEAN DEFAULT false,
  tags TEXT[] DEFAULT '{}',
  rating NUMERIC DEFAULT 4.5,
  review_count INTEGER DEFAULT 0,
  featured BOOLEAN DEFAULT false,
  best_seller BOOLEAN DEFAULT false,
  new_arrival BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Create Orders Table
CREATE TABLE IF NOT EXISTS public.orders (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  items JSONB NOT NULL,
  total NUMERIC NOT NULL,
  subtotal NUMERIC,
  shipping_cost NUMERIC DEFAULT 0,
  discount NUMERIC DEFAULT 0,
  tax NUMERIC DEFAULT 0,
  shipping_address JSONB NOT NULL,
  payment_method TEXT NOT NULL,
  payment_status TEXT DEFAULT 'pending',
  order_status TEXT DEFAULT 'confirmed',
  timeline JSONB DEFAULT '[]',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  estimated_delivery TIMESTAMPTZ
);

-- 3. Enable Row Level Security (RLS)
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

-- 4. Set Policies for Products (Everyone can view, anyone or authenticated can update)
CREATE POLICY "Public Read Access for Products"
  ON public.products FOR SELECT
  USING (true);

CREATE POLICY "Allow All Modifications for Products"
  ON public.products FOR ALL
  USING (true);

-- 5. Set Policies for Orders
CREATE POLICY "Public Read Access for Orders"
  ON public.orders FOR SELECT
  USING (true);

CREATE POLICY "Public Insert Access for Orders"
  ON public.orders FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Public Update Access for Orders"
  ON public.orders FOR UPDATE
  USING (true);

-- 6. Enable Realtime Replication
ALTER PUBLICATION supabase_realtime ADD TABLE public.products;
ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;

-- 7. Create Store Settings Table (for Shipping Charges & Delivery Configuration)
CREATE TABLE IF NOT EXISTS public.store_settings (
  id TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.store_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public Read Access for Store Settings"
  ON public.store_settings FOR SELECT
  USING (true);

CREATE POLICY "Allow All Modifications for Store Settings"
  ON public.store_settings FOR ALL
  USING (true);

ALTER PUBLICATION supabase_realtime ADD TABLE public.store_settings;

-- 8. Backend RPC for atomic checkout PIN & inventory validation (prevents bypassing frontend checks)
CREATE OR REPLACE FUNCTION public.place_verified_order(
  p_order_id TEXT,
  p_user_id TEXT,
  p_items JSONB,
  p_subtotal NUMERIC,
  p_shipping_cost NUMERIC,
  p_discount NUMERIC,
  p_tax NUMERIC,
  p_total NUMERIC,
  p_shipping_address JSONB,
  p_payment_method TEXT,
  p_payment_status TEXT,
  p_order_status TEXT,
  p_timeline JSONB,
  p_created_at TIMESTAMPTZ,
  p_fallback_pincodes TEXT[] DEFAULT '{}'
) RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_pincode TEXT;
  v_supported_pins TEXT[];
  v_item JSONB;
  v_prod_id TEXT;
  v_qty INTEGER;
  v_stock INTEGER;
  v_in_stock BOOLEAN;
  v_prod_name TEXT;
BEGIN
  IF p_payment_method IS NULL OR LOWER(TRIM(p_payment_method)) <> 'cod' THEN
    RAISE EXCEPTION 'Only Cash on Delivery is currently enabled until online payment gateway integration is completed.';
  END IF;

  IF LOWER(TRIM(COALESCE(p_payment_status, 'pending'))) IN ('completed', 'paid') AND LOWER(TRIM(p_payment_method)) <> 'cod' THEN
    RAISE EXCEPTION 'Unverified online payment cannot be marked as paid.';
  END IF;

  v_pincode := COALESCE(TRIM(p_shipping_address->>'pincode'), '');
  IF v_pincode !~ '^[1-9][0-9]{5}$' THEN
    RAISE EXCEPTION 'Invalid PIN code. Please enter a valid 6-digit PIN code.';
  END IF;

  SELECT ARRAY(
    SELECT jsonb_array_elements_text(value->'supportedPincodes')
  )
  INTO v_supported_pins
  FROM public.store_settings
  WHERE id = 'shipping_config'
    AND jsonb_typeof(value->'supportedPincodes') = 'array';

  IF v_supported_pins IS NULL OR array_length(v_supported_pins, 1) IS NULL THEN
    v_supported_pins := p_fallback_pincodes;
  END IF;

  IF NOT (v_pincode = ANY(v_supported_pins)) THEN
    RAISE EXCEPTION 'Delivery is not available to PIN code %.', v_pincode;
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    v_prod_id := v_item->>'productId';
    v_qty := GREATEST(1, COALESCE((v_item->>'quantity')::INTEGER, 1));

    SELECT stock_count, in_stock, name
    INTO v_stock, v_in_stock, v_prod_name
    FROM public.products
    WHERE id = v_prod_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Product % not found.', v_prod_id;
    END IF;

    IF NOT COALESCE(v_in_stock, false) OR COALESCE(v_stock, 0) < v_qty THEN
      RAISE EXCEPTION 'Insufficient stock for "%". Only % left.', v_prod_name, GREATEST(0, COALESCE(v_stock, 0));
    END IF;

    UPDATE public.products
    SET stock_count = stock_count - v_qty,
        in_stock = (stock_count - v_qty) > 0
    WHERE id = v_prod_id;
  END LOOP;

  INSERT INTO public.orders (
    id, user_id, items, total, subtotal, shipping_cost, discount, tax,
    shipping_address, payment_method, payment_status, order_status, timeline, created_at
  ) VALUES (
    p_order_id, p_user_id, p_items, p_total, p_subtotal, p_shipping_cost,
    COALESCE(p_discount, 0), COALESCE(p_tax, 0),
    p_shipping_address, p_payment_method, p_payment_status, p_order_status, p_timeline, p_created_at
  );
END;
$$;
