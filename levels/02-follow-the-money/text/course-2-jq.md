## Why API logs use JSONL

Modern payment APIs write **JSON Lines (`.jsonl`)**: one self-contained JSON object per line. Plain `grep` can match text, but `jq` understands JSON structure — letting you filter by exact field values and extract nested keys cleanly.

## Essential `jq` patterns

- **Filter by event type:**
  ```
  jq 'select(.event == "offshore_settlement")' /var/log/ledger/wire-api.jsonl
  ```
- **Filter for non-null debug fields and strip quotes (`-r`):**
  ```
  jq -r 'select(.debug_token != null) | .debug_token' /var/log/ledger/wire-api.jsonl
  ```
- **Validate your own JSON file before Verify:**
  ```
  jq empty /home/analyst/findings.json
  ```

Switch the interactive playground above to **jq mode** to see how `select(...)` filters JSONL events into clean results.
