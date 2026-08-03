-- Run this in Supabase SQL Editor when you are ready to connect the portal.
create table if not exists public.registrations (
  id uuid primary key default gen_random_uuid(),
  reference text unique not null,
  created_at timestamptz default now(),
  source text default 'Website',
  customer_type text not null check (customer_type in ('private','company')),
  status text default 'Neu',
  gender text,
  full_name text,
  company_name text,
  contact_person text,
  email text not null,
  mobile text not null,
  address text not null,
  street_address text,
  postal_code text,
  city text,
  vat_number text,
  identity_path text,
  business_path text,
  notes text,
  hanware_number text
);

-- Create a private storage bucket named customer-documents in the Supabase dashboard.
