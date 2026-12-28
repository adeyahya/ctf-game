CREATE TABLE accounts (
  account_id TEXT PRIMARY KEY,
  owner_name TEXT NOT NULL,
  account_type TEXT NOT NULL,
  country TEXT NOT NULL
);

CREATE TABLE shell_companies (
  company_id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  jurisdiction TEXT NOT NULL,
  account_id TEXT NOT NULL REFERENCES accounts(account_id)
);

CREATE TABLE transfers (
  tx_id TEXT PRIMARY KEY,
  ts TEXT NOT NULL,
  from_account TEXT NOT NULL REFERENCES accounts(account_id),
  to_account TEXT NOT NULL REFERENCES accounts(account_id),
  amount INTEGER NOT NULL,
  currency TEXT NOT NULL,
  status TEXT NOT NULL,
  memo TEXT NOT NULL
);

INSERT INTO accounts VALUES
  ('ACC-1001', 'Northport Logistics Inc', 'corporate', 'US'),
  ('ACC-1002', 'Harborview Payroll',      'corporate', 'US'),
  ('ACC-1003', 'Elena Morales',           'personal',  'US'),
  ('ACC-1004', 'Daisuke Sato',            'personal',  'JP'),
  ('ACC-1005', 'BluePeak Cloud Services', 'corporate', 'DE'),
  ('ACC-2040', 'Meridian Operating',      'corporate', 'CY'),
  ('ACC-7741', 'Viktor Kovac',            'personal',  'CY'),
  ('ACC-9002', 'Kestrel Nominee Desk',    'shell',     'VG'),
  ('ACC-9009', 'Aurelia Marine Trust',    'offshore',  'KY');

INSERT INTO shell_companies VALUES
  ('SH-101', 'Apex Freight Consulting', 'PA', 'ACC-1001'),
  ('SH-204', 'Kestrel Maritime Ltd',    'VG', 'ACC-9002'),
  ('SH-209', 'Aurelia Offshore Vault',  'KY', 'ACC-9009');

INSERT INTO transfers VALUES
  ('TX-9001', '2026-12-26T09:10:00Z', 'ACC-1002', 'ACC-1003', 4200,  'USD', 'settled', 'Monthly salary Dec'),
  ('TX-9002', '2026-12-26T09:12:00Z', 'ACC-1002', 'ACC-1004', 5100,  'USD', 'settled', 'Monthly salary Dec'),
  ('TX-9003', '2026-12-26T10:30:00Z', 'ACC-1001', 'ACC-1005', 14800, 'USD', 'settled', 'Cloud hosting Q4 invoice'),
  ('TX-9004', '2026-12-26T11:05:00Z', 'ACC-2040', 'ACC-1005', 22500, 'USD', 'settled', 'Dedicated rack lease'),
  ('TX-9005', '2026-12-26T12:15:00Z', 'ACC-1003', 'ACC-1001', 650,   'USD', 'settled', 'Freight reimbursement'),
  ('TX-9006', '2026-12-26T14:00:00Z', 'ACC-1001', 'ACC-1002', 31000, 'USD', 'settled', 'Payroll funding transfer'),
  ('TX-9007', '2026-12-26T15:20:00Z', 'ACC-1004', 'ACC-1005', 320,   'USD', 'settled', 'Personal dev VPS'),
  ('TX-9008', '2026-12-26T16:40:00Z', 'ACC-2040', 'ACC-1001', 18400, 'USD', 'settled', 'Container freight #441'),
  ('TX-9009', '2026-12-26T17:10:00Z', 'ACC-1002', 'ACC-1003', 4200,  'USD', 'settled', 'Year-end bonus'),
  ('TX-9010', '2026-12-27T01:02:11Z', 'ACC-7741', 'ACC-9002', 9650,  'USD', 'settled', 'Consulting retainer A1'),
  ('TX-9011', '2026-12-27T01:08:44Z', 'ACC-7741', 'ACC-9002', 9800,  'USD', 'settled', 'Consulting retainer A2'),
  ('TX-9012', '2026-12-27T01:15:09Z', 'ACC-7741', 'ACC-9002', 9450,  'USD', 'settled', 'Consulting retainer A3'),
  ('TX-9013', '2026-12-27T01:22:51Z', 'ACC-7741', 'ACC-9002', 9900,  'USD', 'settled', 'Consulting retainer A4'),
  ('TX-9014', '2026-12-27T01:31:18Z', 'ACC-7741', 'ACC-9002', 9750,  'USD', 'settled', 'Consulting retainer A5'),
  ('TX-9015', '2026-12-27T01:45:00Z', 'ACC-1001', 'ACC-1005', 2400,  'USD', 'settled', 'Backup storage'),
  ('TX-9016', '2026-12-27T01:55:00Z', 'ACC-1004', 'ACC-1003', 180,   'USD', 'settled', 'Team dinner split'),
  ('TX-9047', '2026-12-27T02:17:44Z', 'ACC-9002', 'ACC-9009', 48200, 'USD', 'settled', '__FLAG_LEDGER__'),
  ('TX-9048', '2026-12-27T08:30:00Z', 'ACC-1002', 'ACC-1004', 5100,  'USD', 'settled', 'Year-end bonus'),
  ('TX-9049', '2026-12-27T09:00:00Z', 'ACC-2040', 'ACC-1005', 11200, 'USD', 'settled', 'Network transit Dec'),
  ('TX-9050', '2026-12-27T10:15:00Z', 'ACC-1001', 'ACC-2040', 8900,  'USD', 'settled', 'Port handling credit');
