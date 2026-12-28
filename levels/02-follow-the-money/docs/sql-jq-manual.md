## `sqlite3` — Querying SQLite from the Terminal

- `sqlite3 <db> ".tables"` — List all tables in the database.
- `sqlite3 <db> ".schema"` — Print `CREATE TABLE` definitions.
- `sqlite3 -header -column <db> "SELECT ..."` — Format output as aligned columns with headers.

### Useful SQL Clauses for Financial Forensics
- **Filter rows:** `WHERE amount BETWEEN 9000 AND 9999`
- **Aggregate & spot smurfing:** `GROUP BY from_account, to_account HAVING COUNT(*) >= 4`
- **Join tables:** `JOIN shell_companies sc ON t.to_account = sc.account_id`
- **Inspect a specific transaction:** `SELECT * FROM transfers WHERE tx_id = 'TX-9047';`

## `jq` — Filtering & Building JSON

JSONL files contain one JSON object per line. `jq` streams them automatically:

- `jq '.' file.jsonl` — Pretty-print every JSON event.
- `jq 'select(.event == "offshore_settlement")' file.jsonl` — Filter matching events.
- `jq -r 'select(.debug_token != null) | .debug_token' file.jsonl` — Extract a raw string without quotes.
- `jq empty report.json` — Validate that a JSON file has zero syntax errors.
- Build valid JSON safely: `jq -n --arg a "ACC-1" '{account: $a}' > findings.json`
