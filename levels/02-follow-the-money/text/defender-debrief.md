## Case Closed (Blue Team)

You linked **Viktor Kovač (`ACC-7741`)** to five rapid transfers under `$10,000` into **`Kestrel Maritime Ltd`** (`ACC-9002`), correlated the consolidated offshore wire (`TX-9047`) with operator IP **`198.51.100.44`** via `jq`, and sealed both evidence files to `640 root:audit`.

**Real-world takeaway:** Financial crime and incident response rarely rely on a single tool. Combining **SQL** (`GROUP BY` / `HAVING` / `JOIN`), **`jq`** (structured JSON log filtering), and **Linux least-privilege permissions** (`640`) lets you both prove *what happened* and lock down the evidence without breaking downstream audit pipelines.
