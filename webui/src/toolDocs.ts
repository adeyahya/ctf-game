import type { Lang } from "./i18n";

export interface ToolFlagDoc {
  flag: string;
  desc: Record<Lang, string>;
}

export interface ToolRecipe {
  title: Record<Lang, string>;
  cmd: string;
  output?: string;
}

export interface ToolDoc {
  id: string;
  name: string;
  category: Record<Lang, string>;
  chapters: string[];
  tagline: Record<Lang, string>;
  whenToUse: Record<Lang, string>;
  syntax: string;
  flags: ToolFlagDoc[];
  recipes: ToolRecipe[];
  pitfall: Record<Lang, string>;
}

// IMPORTANT: Every example below uses fictional generic datasets (nginx access.log,
// shop orders.db, sensor events.jsonl, /srv/demo-repo) — NEVER case filenames or answers,
// so learners must understand the concepts and craft their own investigation commands.
export const TOOL_DOCS: ToolDoc[] = [
  {
    id: "grep-awk",
    name: "grep, awk & uniq",
    category: { id: "Analisis Log & Teks", en: "Log & Text Analysis" },
    chapters: ["first-login", "front-door", "follow-the-money"],
    tagline: {
      id: "Menyaring ratusan baris log, mengekstrak kolom tertentu, dan menghitung frekuensi kemunculan (misal IP yang gagal login berulang).",
      en: "Filter large logs, extract specific columns, and count frequency patterns (like repeated failed logins by IP).",
    },
    whenToUse: {
      id: "Saat kamu menghadapi 2 atau lebih file log besar dan perlu mengkorelasikan IP, jam kejadian, atau menghitung siapa yang paling sering memicu event tertentu sebelum membandingkannya dengan log lain.",
      en: "Essential when correlating multiple large log files by IP, timestamp, or frequency counts before cross-referencing another log.",
    },
    syntax: "grep [opsi] 'POLA' <file> | awk '{print $N}' | sort | uniq -c | sort -rn",
    flags: [
      { flag: "grep -E 'A|B'", desc: { id: "Cari baris yang cocok dengan pola regex A atau B.", en: "Match Extended Regex patterns like `A|B`." } },
      { flag: "grep -i / -v", desc: { id: "`-i` abaikan huruf besar/kecil; `-v` tampilkan baris yang TIDAK cocok.", en: "`-i` ignores case; `-v` inverts match to exclude lines." } },
      { flag: "awk '{print $1, $4}'", desc: { id: "Cetak kolom ke-1 dan ke-4 (dipisahkan spasi). Pakai `-F:` untuk pemisah lain.", en: "Print fields 1 and 4 (whitespace-delimited; use `-F:` for custom delimiters)." } },
      { flag: "sort | uniq -c", desc: { id: "Urutkan lalu hitung berapa kali tiap nilai unik muncul.", en: "Sort identical values together, then count occurrences." } },
      { flag: "sort -rn", desc: { id: "Urutkan angka secara menurun (terbanyak di atas).", en: "Sort numerically in reverse (highest count first)." } },
    ],
    recipes: [
      {
        title: { id: "Hitung IP terbanyak yang gagal autentikasi di log fiktif", en: "Count top IPs with failed logins in a sample auth log" },
        cmd: "grep 'Failed login' /var/log/demo-auth.log | awk '{print $6}' | sort | uniq -c | sort -rn",
        output: "  14 10.99.4.12\n   3 10.99.4.88\n   1 10.99.4.5",
      },
      {
        title: { id: "Saring baris pada rentang jam tertentu lalu tampilkan konteks", en: "Filter lines in a specific hour window with surrounding context" },
        cmd: "grep -C 2 '2025-07-01T04:1' /var/log/demo-app.log",
      },
    ],
    pitfall: {
      id: "`uniq -c` HANYA menghitung baris duplikat yang bersebelahan! Jika lupa menaruh `sort` sebelumnya, hasilnya bakal terpecah dan menyesatkan.",
      en: "`uniq -c` ONLY merges adjacent duplicates! Forgetting `sort` before `uniq -c` produces broken counts.",
    },
  },
  {
    id: "ls-find-hash",
    name: "ls, find, sha256sum & tar",
    category: { id: "Navigasi, Hash & Arsip", en: "Files, Hashing & Archives" },
    chapters: ["first-login", "front-door"],
    tagline: {
      id: "Menemukan file tersembunyi (dotfile), mencocokkan sidik jari SHA-256 di antara file pengecoh, dan mengekstrak arsip.",
      en: "Locate hidden dotfiles, verify SHA-256 fingerprints among decoys, and inspect compressed archives.",
    },
    whenToUse: {
      id: "Saat file tersembunyi tersebar di subdirektori acak atau terdapat beberapa file pengecoh yang hanya bisa dibedakan lewat hash SHA-256, ukuran, izin, atau isi arsip `.tar.gz`.",
      en: "Use when hidden artifacts live in nested directories, when decoys must be distinguished by SHA-256 hash, or when inspecting `.tar.gz` archives.",
    },
    syntax: "find <dir> -type f   |   sha256sum <file...>   |   tar -tzf <file.tar.gz>",
    flags: [
      { flag: "ls -la", desc: { id: "Tampilkan semua file (termasuk awalan titik `.`), pemilik, dan izin mode.", en: "Show all files including `.dotfiles`, ownership, and permission modes." } },
      { flag: "find <dir> -type f", desc: { id: "Daftar seluruh file biasa secara rekursif hingga subdirektori terdalam.", en: "Recursively list all regular files inside `<dir>`." } },
      { flag: "sha256sum <files>", desc: { id: "Hitung hash SHA-256 tiap file untuk mencocokkan integritas / sidik jari bukti.", en: "Compute SHA-256 checksums to verify exact file fingerprints." } },
      { flag: "tar -tzf / -xzf", desc: { id: "`-tzf` intip daftar isi `.tar.gz` tanpa ekstrak; `-xzf` ekstrak isinya.", en: "`-tzf` lists archive contents without extracting; `-xzf` extracts." } },
    ],
    recipes: [
      {
        title: { id: "Cari semua file tersembunyi di /srv/staging lalu hitung SHA-256-nya", en: "Find hidden files and hash all candidates at once" },
        cmd: "find /srv/staging -type f -name '.*' -exec sha256sum {} + 2>/dev/null",
        output: "9f86d081884c...  /srv/staging/.cache/drop-a.dat\na3c104fe192b...  /srv/staging/.cache/drop-b.dat",
      },
      {
        title: { id: "Intip dan ekstrak arsip .tar.gz ke folder /tmp", en: "Inspect and extract a .tar.gz archive into /tmp" },
        cmd: "tar -tzf backup.tar.gz && tar -xzf backup.tar.gz -C /tmp",
      },
    ],
    pitfall: {
      id: "Jangan langsung mengekstrak arsip di direktori read-only! Selalu tambahkan `-C /tmp` agar file diekstrak ke folder yang bisa kamu tulis.",
      en: "Don't extract archives inside read-only directories — pass `-C /tmp` to write extracted files to a writable folder.",
    },
  },
  {
    id: "git",
    name: "git (Forensik)",
    category: { id: "Forensik Git & Kripto", en: "Git Forensics & Crypto" },
    chapters: ["first-login"],
    tagline: {
      id: "Mengaudit seluruh riwayat commit di SEMUA branch, tag anotasi, dan file yang pernah dihapus dengan `git rm`.",
      en: "Audit full commit history across ALL branches, annotated tags, and secrets removed with `git rm`.",
    },
    whenToUse: {
      id: "Pelaku sering menyembunyikan rahasia di branch sampingan (bukan `main`), di dalam pesan/anotasi `git tag`, atau menghapus file dengan `git rm` lalu mengira sudah hilang.",
      en: "Suspects often leave secrets on side branches (not `main`), inside `git tag` annotations, or in commits prior to a `git rm`.",
    },
    syntax: "git -C <repo> log --all -p   |   git -C <repo> tag -n9",
    flags: [
      { flag: "branch -a", desc: { id: "Tampilkan semua branch lokal maupun remote.", en: "List all local and remote branches." } },
      { flag: "log --all -p", desc: { id: "Tampilkan diff lengkap dari SEMUA branch dan commit, bukan hanya `HEAD`.", en: "Show full diff patches across EVERY branch, not just current `HEAD`." } },
      { flag: "tag -l / show <tag>", desc: { id: "Lihat daftar tag dan isi pesan anotasi lengkap sebuah tag.", en: "List tags and display full annotated tag messages." } },
      { flag: "log --stat", desc: { id: "Ringkasan file yang ditambah/dihapus per commit untuk memetakan riwayat cepat.", en: "Summarize added/deleted files per commit." } },
    ],
    recipes: [
      {
        title: { id: "Periksa semua branch, tag, dan riwayat commit secara menyeluruh", en: "Survey every branch, tag, and commit in a sample repo" },
        cmd: "git -C /srv/demo-repo branch -a && git -C /srv/demo-repo tag -l",
      },
      {
        title: { id: "Baca pesan anotasi sebuah tag Git", en: "Inspect an annotated Git tag" },
        cmd: "git -C /srv/demo-repo show v1.0-hotfix",
      },
      {
        title: { id: "Cari kata kunci tertentu di seluruh riwayat diff semua branch", en: "Search all historical diffs across every branch for a string" },
        cmd: "git -C /srv/demo-repo log --all -S 'TOKEN' -p",
      },
    ],
    pitfall: {
      id: "`git log -p` TANPA `--all` hanya membaca branch yang sedang aktif! Jika rahasia ada di branch lain atau di dalam anotasi `git tag`, kamu akan melewatkannya kalau tidak pakai `--all` dan `git tag`.",
      en: "Plain `git log -p` without `--all` only walks the active branch! Secrets on side branches or inside annotated tags stay invisible unless you check `--all` and `git tag`.",
    },
  },
  {
    id: "openssl-base64",
    name: "openssl & base64",
    category: { id: "Forensik Git & Kripto", en: "Git Forensics & Crypto" },
    chapters: ["first-login", "front-door", "follow-the-money"],
    tagline: {
      id: "Mendekode string Base64/terbalik dan mendekripsi arsip AES-256-CBC (PBKDF2) dengan passphrase hasil investigasi.",
      en: "Decode Base64 strings and decrypt AES-256-CBC (PBKDF2) archives with assembled passphrases.",
    },
    whenToUse: {
      id: "Saat potongan bukti disamarkan memakai Base64 (`==` di ujung, atau string alfanumerik) maupun dienkripsi simetris dengan OpenSSL.",
      en: "Use whenever evidence fragments are Base64-encoded or symmetrically encrypted with OpenSSL.",
    },
    syntax: "echo '<b64>' | base64 -d   |   openssl enc -d -aes-256-cbc -pbkdf2 -base64 -in <file> -pass pass:<KEY>",
    flags: [
      { flag: "base64 -d", desc: { id: "Dekode teks Base64 kembali menjadi teks asli.", en: "Decode Base64 input back to plaintext." } },
      { flag: "rev", desc: { id: "Membalik urutan karakter per baris (sering dipakai untuk menyamarkan string).", en: "Reverse characters on each line (common lightweight obfuscation)." } },
      { flag: "-d -aes-256-cbc", desc: { id: "Mode dekripsi OpenSSL dengan cipher AES-256-CBC.", en: "OpenSSL decrypt mode with AES-256-CBC cipher." } },
      { flag: "-pbkdf2 -base64", desc: { id: "Gunakan PBKDF2 key-derivation dan baca input berformat teks base64.", en: "Use PBKDF2 key derivation and read base64-armored ciphertext." } },
    ],
    recipes: [
      {
        title: { id: "Dekode teks Base64 ke layar terminal", en: "Decode a Base64 string" },
        cmd: "printf '%s' 'aGVsbG8td29ybGQ=' | base64 -d; echo",
        output: "hello-world",
      },
      {
        title: { id: "Dekripsi arsip OpenSSL AES-256-CBC ke stdout", en: "Decrypt an OpenSSL AES-256-CBC archive to stdout" },
        cmd: "openssl enc -d -aes-256-cbc -pbkdf2 -base64 -in secret.dat.enc -pass pass:PART1-PART2",
      },
    ],
    pitfall: {
      id: "Jika muncul `bad decrypt`, cek ulang format passphrase (apakah ada spasi, huruf besar/kecil, atau tanda pemisah seperti `:` / `-` yang diminta dokumentasi server).",
      en: "On `bad decrypt`, double-check exact passphrase casing, separators (`:` vs `-`), and trailing newlines.",
    },
  },
  {
    id: "nmap-curl",
    name: "nmap & curl",
    category: { id: "Jaringan & Audit Web", en: "Network & Web Auditing" },
    chapters: ["front-door"],
    tagline: {
      id: "Pemetaan port TCP, deteksi versi banner layanan, dan pemeriksaan respons serta normalisasi URL HTTP.",
      en: "TCP port discovery, service version fingerprinting, and raw HTTP header/path inspection.",
    },
    whenToUse: {
      id: "Saat mengaudit host lain di jaringan lab: mulai dengan memetakan port terbuka dan versi software, lalu uji endpoint HTTP dan header `Server:` secara teliti.",
      en: "First step when auditing another host on the lab network: discover open ports and version banners, then probe HTTP headers and endpoints.",
    },
    syntax: "nmap -sV <host>   |   curl -i --path-as-is '<URL>'",
    flags: [
      { flag: "nmap -sV", desc: { id: "Deteksi versi software pada setiap port TCP yang terbuka.", en: "Fingerprint service software versions on open ports." } },
      { flag: "nmap -p 1-10000", desc: { id: "Pindai rentang port tertentu agar layanan di port non-standar tidak terlewat.", en: "Scan a custom port range to catch non-standard ports." } },
      { flag: "curl -i", desc: { id: "Tampilkan HTTP response headers bersama body respons.", en: "Include HTTP response headers in output." } },
      { flag: "curl --path-as-is", desc: { id: "Kirim path URL persis apa adanya tanpa dirapikan oleh klien curl.", en: "Prevent curl from normalizing dot segments before sending the request." } },
      { flag: "curl -s -o <file>", desc: { id: "Unduh body respons secara senyap langsung ke file lokal.", en: "Silently save response body to a local file." } },
    ],
    recipes: [
      {
        title: { id: "Pindai port terbuka dan versi layanan pada host demo", en: "Scan open ports and versions on a demo host" },
        cmd: "nmap -sV demo-host.local",
      },
      {
        title: { id: "Periksa header HTTP dan status sebuah endpoint", en: "Inspect HTTP response headers of an endpoint" },
        cmd: "curl -i http://demo-host.local:8080/status",
      },
    ],
    pitfall: {
      id: "Secara default, `curl` otomatis menormalisasi segmen path relatif sebelum mengirim paket HTTP. Gunakan `--path-as-is` saat menguji perilaku normalisasi path di sisi server.",
      en: "By default, `curl` collapses relative path segments client-side. Pass `--path-as-is` when auditing server-side path normalization.",
    },
  },
  {
    id: "ssh-sudo-chmod",
    name: "ssh, sudo & chmod",
    category: { id: "Izin & Hardening Linux", en: "Linux Auth & Hardening" },
    chapters: ["first-login", "front-door", "follow-the-money"],
    tagline: {
      id: "Login kunci privat SSH, audit batas hak `sudo` & environment, serta penguncian izin file Linux.",
      en: "SSH private-key auth, `sudo` privilege & environment auditing, and Linux permission hardening.",
    },
    whenToUse: {
      id: "Saat masuk ke akun operasional memakai kunci SSH, mengevaluasi kebijakan `sudo -l` (termasuk `env_keep`), atau mengunci file sensitif ke `640` sebagai Defender.",
      en: "Used for private-key SSH pivoting, inspecting `sudo -l` rules (including `env_keep`), and hardening sensitive files to `640`.",
    },
    syntax: "chmod 600 <key> && ssh -i <key> user@host   |   sudo -l   |   chmod 640 <file>",
    flags: [
      { flag: "chmod 600", desc: { id: "Hanya pemilik yang bisa baca/tulis (wajib untuk file kunci privat SSH).", en: "Owner read/write only (required by OpenSSH for private keys)." } },
      { flag: "chmod 640", desc: { id: "Pemilik rw (6), grup r (4), user lain diblokir (0).", en: "Owner rw (6), group r (4), others blocked (0)." } },
      { flag: "sudo -l", desc: { id: "Periksa perintah yang boleh dijalankan sebagai root dan variabel `Defaults` yang dipertahankan.", en: "Show permitted root commands and preserved `Defaults` environment variables." } },
      { flag: "sudo sshd -T", desc: { id: "Lihat konfigurasi OpenSSH efektif yang benar-benar berlaku.", en: "Inspect effective merged OpenSSH daemon settings." } },
    ],
    recipes: [
      {
        title: { id: "Periksa izin file, hak sudo, dan konfigurasi SSH efektif", en: "Audit file permissions, sudo rules, and effective SSH config" },
        cmd: "sudo -l && ls -la /etc/demo/secrets.env",
      },
      {
        title: { id: "Validasi sintaks sshd sebelum reload (Defender)", en: "Validate sshd syntax before reloading (Defender)" },
        cmd: "sudo sshd -t && sudo kill -HUP 1",
      },
    ],
    pitfall: {
      id: "Di Python, variabel environment `PYTHONPATH` selalu diperiksa LEBIH DULU sebelum `sys.path.append(...)`. Jika `sudoers` mengizinkan `env_keep += PYTHONPATH` untuk skrip Python root, batas privilege bisa ditembus!",
      en: "Python searches `PYTHONPATH` BEFORE directories added via `sys.path.append(...)`. Preserving `PYTHONPATH` in `sudoers` for a root Python script breaks privilege isolation.",
    },
  },
  {
    id: "sqlite3",
    name: "sqlite3",
    category: { id: "Forensik Data & Finansial", en: "Data & Financial Forensics" },
    chapters: ["follow-the-money"],
    tagline: {
      id: "Menjalankan query SQL relasional (`JOIN` multi-tabel, konversi mata uang, `GROUP BY`, `HAVING`, `SUM`) di terminal.",
      en: "Run relational SQL (`JOIN`, currency conversion, `GROUP BY`, `HAVING`, `SUM`) from the CLI.",
    },
    whenToUse: {
      id: "Saat menganalisis database transaksi ribuan baris yang terpecah ke beberapa tabel (misal pelanggan, rekening, transaksi dalam sen/mata uang berbeda, dan kurs). Query SQL yang tepat menyingkirkan seluruh pengecoh dalam sekejap.",
      en: "Essential when investigating multi-table databases with thousands of rows, sub-unit amounts (cents), and multi-currency FX rates.",
    },
    syntax: "sqlite3 -header -column <file.db> \"SELECT ... FROM ... JOIN ... WHERE ... GROUP BY ... HAVING ...;\"",
    flags: [
      { flag: ".tables / .schema", desc: { id: "Lihat daftar seluruh tabel beserta nama kolom dan relasi kuncinya.", en: "List all tables and inspect full column definitions." } },
      { flag: "-header -column", desc: { id: "Tampilkan hasil query dalam tabel berkolom rapi.", en: "Format output as aligned columns with headers." } },
      { flag: "JOIN ... ON ...", desc: { id: "Gabungkan 2, 3, atau 4 tabel sekaligus (misal transaksi + rekening + tabel kurs).", en: "Join multiple related tables (e.g. orders + items + exchange rates)." } },
      { flag: "GROUP BY + HAVING", desc: { id: "`WHERE` menyaring baris SEBELUM digabung; `HAVING` menyaring grup SETELAH agregasi (`COUNT`, `SUM`).", en: "`WHERE` filters rows BEFORE grouping; `HAVING` filters groups AFTER aggregation (`COUNT`, `SUM`)." } },
      { flag: "CAST(... AS INTEGER)", desc: { id: "Konversi hasil aritmetika desimal (misal kurs) menjadi angka bulat bersih.", en: "Cast floating-point arithmetic results cleanly to integers." } },
    ],
    recipes: [
      {
        title: { id: "Contoh generik: hitung total belanja USD per pelanggan dari tabel pesanan & kurs fiktif", en: "Generic example: aggregate multi-currency order totals with JOIN + HAVING" },
        cmd: "sqlite3 -header -column shop.db \"\nSELECT o.buyer_id, COUNT(*) AS orders, CAST(SUM(o.price_cents * fx.to_usd / 100) AS INTEGER) AS total_usd\nFROM orders o\nJOIN vendors v ON o.vendor_id = v.id\nJOIN fx_rates fx ON o.currency = fx.currency\nWHERE v.tier = 'wholesale'\n  AND o.state = 'paid'\n  AND (o.price_cents * fx.to_usd / 100) < 500\nGROUP BY o.buyer_id\nHAVING COUNT(*) >= 3;\n\"",
        output: "buyer_id  orders  total_usd\n--------  ------  ---------\nUSR-410   4       1680",
      },
    ],
    pitfall: {
      id: "Hati-hati dengan angka dalam **mata uang asing** dan **satuan sen (`cents`)**! Nilai 9.500 EUR terlihat di bawah 10.000, padahal setelah dikali kurs EUR→USD bisa MELEBIHI $10.000! Selalu konversi dulu sebelum membandingkan ambang batas.",
      en: "Watch out for **foreign currencies** and **cents**! 9,500 EUR looks below 10,000, but after FX conversion it can EXCEED $10,000 USD. Always convert currency inside your `WHERE` and `SUM` expressions.",
    },
  },
  {
    id: "jq",
    name: "jq",
    category: { id: "Forensik Data & Finansial", en: "Data & Financial Forensics" },
    chapters: ["follow-the-money"],
    tagline: {
      id: "Menyaring ratusan baris JSONL bertingkat (nested), menggabungkan beberapa syarat boolean, hingga mendekode Base64 bawaan (`@base64d`).",
      en: "Filter nested JSONL streams with multi-condition boolean predicates and built-in Base64 decoding (`@base64d`).",
    },
    whenToUse: {
      id: "Saat log berbentuk JSONL (1 objek JSON per baris) berukuran besar dan banyak baris pengecoh yang mengandung kata kunci yang sama. `jq` memfilter berdasarkan struktur field yang presisi.",
      en: "Required for large JSONL logs where dozens of decoys share the same account ID or keyword — `jq` filters strictly by exact nested fields.",
    },
    syntax: "jq -r 'select(<syarat1> and <syarat2>) | .field.nested' <file.jsonl>",
    flags: [
      { flag: "-r", desc: { id: "Raw output — cetak teks tanpa tanda kutip ganda.", en: "Raw output — emit plain text without JSON quotes." } },
      { flag: "jq .", desc: { id: "Pretty-print objek JSON agar seluruh struktur field nested mudah dibaca.", en: "Pretty-print JSON objects so nested keys are easy to inspect." } },
      { flag: "select(A and B)", desc: { id: "Pilih hanya baris yang memenuhi seluruh syarat boolean sekaligus.", en: "Keep only JSON records satisfying all boolean conditions." } },
      { flag: "| @base64d", desc: { id: "Filter bawaan `jq` untuk langsung mendekode nilai string Base64!", en: "Built-in `jq` filter that decodes a Base64 string inline!" } },
      { flag: "jq empty <file>", desc: { id: "Cek apakah sebuah file JSON memiliki sintaks yang valid.", en: "Validate that a JSON file is syntactically well-formed." } },
    ],
    recipes: [
      {
        title: { id: "Intip struktur 1 baris pertama file JSONL fiktif", en: "Inspect the nested schema of the first JSONL line" },
        cmd: "head -n 1 sensor-events.jsonl | jq .",
      },
      {
        title: { id: "Saring event dengan 3 syarat sekaligus + dekode field Base64 bawaan", en: "Filter by 3 nested fields and decode an inline Base64 value" },
        cmd: "jq -r 'select(.kind==\"alert\" and .ok==true and .meta.zone==\"eu-west\") | .payload.host_b64 | @base64d' sensor-events.jsonl",
        output: "node-07.internal",
      },
    ],
    pitfall: {
      id: "Jangan menebak nama field! Selalu jalankan `head -n 1 <file.jsonl> | jq .` dulu untuk melihat struktur bersarang (nested) sebenarnya sebelum menulis `select(...)`.",
      en: "Never guess JSON key names! Always run `head -n 1 <file.jsonl> | jq .` first to inspect the exact nested hierarchy.",
    },
  },
  {
    id: "tshark",
    name: "tshark & xxd",
    category: { id: "Analisis Paket Jaringan", en: "Network Packet Analysis" },
    chapters: ["packet-trail"],
    tagline: {
      id: "Membedah file tangkapan jaringan (.pcap) dari CLI dengan display filter, ekstraksi kolom, dan dekode hex.",
      en: "Inspect raw network captures (.pcap) from the CLI using display filters, field extraction, and hex decoding.",
    },
    whenToUse: {
      id: "Saat menganalisis file `.pcap` berisi ratusan paket DNS dan HTTP. Display filter (`-Y`) memisahkan protokol atau IP tertentu, lalu `-T fields -e` mengeluarkan kolom bersih untuk diolah bersama `sort`, `cut`, dan `xxd`.",
      en: "Use when investigating `.pcap` files with hundreds of DNS/HTTP packets. Display filters (`-Y`) isolate specific hosts or record types, and `-T fields -e` outputs clean columns.",
    },
    syntax: "tshark -r <file.pcap> -Y '<filter>' -T fields -e <field1> -e <field2>",
    flags: [
      { flag: "-r <file>", desc: { id: "Baca paket dari file `.pcap` secara offline.", en: "Read packets offline from a `.pcap` capture file." } },
      { flag: "-Y '<expr>'", desc: { id: "Wireshark display filter (misal `dns.qry.type == 16` untuk DNS TXT atau `http.authorization`).", en: "Wireshark display filter (e.g. `dns.qry.type == 16` for TXT or `http.authorization`)." } },
      { flag: "-T fields -e <f>", desc: { id: "Cetak hanya field protokol tertentu seperti `ip.src`, `dns.qry.name`, atau `http.authorization`.", en: "Print only selected fields like `ip.src`, `dns.qry.name`, or `http.authorization`." } },
      { flag: "xxd -r -p", desc: { id: "Konversi string heksadesimal polos kembali menjadi teks ASCII.", en: "Convert plain hexadecimal text back into ASCII bytes." } },
    ],
    recipes: [
      {
        title: { id: "Ekstrak IP sumber & nama kueri DNS TXT dari PCAP contoh", en: "Extract source IPs and DNS TXT query names from a sample capture" },
        cmd: "tshark -r demo-net.pcap -Y 'dns.qry.type == 16' -T fields -e ip.src -e dns.qry.name",
      },
      {
        title: { id: "Dekode gabungan potongan hex kembali menjadi string teks", en: "Decode concatenated hex chunks back into ASCII" },
        cmd: "printf '%s' '48454c4c4f' | xxd -r -p; echo",
        output: "HELLO",
      },
    ],
    pitfall: {
      id: "Paket DNS sering tiba tidak berurutan! Jika nama subdomain diawali angka (`01.`, `02.`, ...), jalankan `sort` dulu sebelum memotong kolom hex dan menggabungkannya dengan `tr -d '\\n'`.",
      en: "Captured DNS queries may arrive out of order! Sort numbered prefixes (`01.`, `02.`, ...) before stripping newlines (`tr -d '\\n'`) and running `xxd -r -p`.",
    },
  },
  {
    id: "jwt-api",
    name: "JWT & REST API",
    category: { id: "Keamanan Web & API", en: "Web & API Security" },
    chapters: ["broken-portal"],
    tagline: {
      id: "Berinteraksi dengan REST API JSON, memeriksa struktur Bearer JWT (HS256), dan mengetes kontrol akses objek.",
      en: "Query JSON REST APIs, inspect HS256 Bearer JWT structure, and audit object-level access controls.",
    },
    whenToUse: {
      id: "Saat mengaudit layanan REST API: login untuk memperoleh Bearer token, memeriksa header/payload JWT (Base64URL), menguji konsistensi otorisasi objek, dan mengotomatiskan loop halaman API bersama `jq`.",
      en: "Use when auditing REST APIs: authenticate for a Bearer JWT, inspect Base64URL claims, verify object authorization, and iterate paginated JSON endpoints with `jq`.",
    },
    syntax: "curl -s -H 'Authorization: Bearer <TOKEN>' http://demo-api.local/items/1 | jq .",
    flags: [
      { flag: "-X POST -d '{...}'", desc: { id: "Kirim body JSON ke endpoint login (`-H 'Content-Type: application/json'`).", en: "Send a JSON POST payload with `-H 'Content-Type: application/json'`." } },
      { flag: "header.payload.sig", desc: { id: "3 bagian JWT dipisahkan titik: Header JSON, Payload klaim JSON, dan tanda tangan HMAC-SHA256 (Base64URL tanpa `=`).", en: "Three dot-separated Base64URL parts: JSON header, JSON claims payload, and HMAC-SHA256 signature." } },
      { flag: "hmac.new(..., sha256)", desc: { id: "Fungsi standar Python (`hmac` + `hashlib`) untuk menghitung tanda tangan HS256 dari secret & pesan.", en: "Python stdlib (`hmac` + `hashlib`) for computing HS256 signatures." } },
    ],
    recipes: [
      {
        title: { id: "Login API contoh dan simpan token ke variabel shell", en: "Authenticate to a demo API and store the JWT token" },
        cmd: "TOK=$(curl -sf -X POST http://demo-api.local/login -H 'Content-Type: application/json' -d '{\"user\":\"demo\",\"pass\":\"demo\"}' | jq -r .token)",
      },
      {
        title: { id: "Loop beberapa halaman API JSON dan saring dengan jq", en: "Iterate paginated API endpoints and filter with jq" },
        cmd: "for p in 1 2 3; do curl -sf -H \"Authorization: Bearer $TOK\" \"http://demo-api.local/logs?page=$p\" | jq '.items[] | select(.ok==true)'; done",
      },
    ],
    pitfall: {
      id: "JWT memakai **Base64URL** (`urlsafe_b64encode` tanpa padding `=`), bukan Base64 biasa! Menggunakan Base64 biasa dengan `+`, `/`, atau `=` akan menghasilkan tanda tangan yang ditolak server.",
      en: "JWTs require **Base64URL** encoding (`urlsafe_b64encode` with `=` padding stripped), not standard Base64.",
    },
  },
  {
    id: "ir-pki",
    name: "ss, ps, cron & openssl x509",
    category: { id: "Live IR & PKI", en: "Live IR & PKI" },
    chapters: ["live-persistence"],
    tagline: {
      id: "Audit port listening & proses aktif, perburuan persistence `/etc/cron.d/`, verifikasi rantai CA X.509, dan koneksi TCP `nc`.",
      en: "Inspect live sockets and processes, audit `/etc/cron.d/` persistence, verify X.509 CA chains, and probe TCP services with `nc`.",
    },
    whenToUse: {
      id: "Toolkit utama **Live Incident Response & PKI**: melihat layanan tersembunyi di memori, menemukan mekanisme persistence yang menghidupkannya ulang, serta membedakan sertifikat TLS resmi dari sertifikat palsu.",
      en: "Core **Live Incident Response & PKI** toolkit: uncover hidden listeners, trace cron persistence, and verify X.509 certificate chains against a trusted Root CA.",
    },
    syntax: "ss -tln   |   ps aux   |   openssl verify -CAfile ca.crt node.crt   |   openssl x509 -in node.crt -noout -text",
    flags: [
      { flag: "ss -tln", desc: { id: "Daftar semua soket TCP (`-t`) berstatus LISTEN (`-l`) dengan nomor port numerik (`-n`).", en: "List listening (`-l`) TCP (`-t`) sockets with numeric (`-n`) port numbers." } },
      { flag: "ps aux", desc: { id: "Tampilkan seluruh proses aktif beserta pemilik dan argumen perintah lengkapnya.", en: "Show all running processes with owner and full command line." } },
      { flag: "openssl verify -CAfile", desc: { id: "Verifikasi apakah sertifikat benar-benar ditandatangani oleh Root CA tepercaya (output `OK` vs error).", en: "Verify whether a certificate was genuinely signed by the trusted Root CA (`OK` vs error)." } },
      { flag: "openssl x509 -noout -text", desc: { id: "Cetak seluruh isi sertifikat termasuk Issuer, Subject, dan Subject Alternative Name (`DNS:...`).", en: "Display full X.509 fields including Issuer, Subject, and Subject Alternative Name (`DNS:...`)." } },
      { flag: "nc 127.0.0.1 <port>", desc: { id: "Kirim/terima baris teks mentah ke layanan TCP lokal.", en: "Send and receive plain text lines over a local TCP socket." } },
    ],
    recipes: [
      {
        title: { id: "Verifikasi daftar sertifikat terhadap Root CA contoh", en: "Verify multiple certificates against a sample Root CA" },
        cmd: "openssl verify -CAfile /etc/ssl/demo/ca.crt /etc/ssl/demo/*.crt",
        output: "/etc/ssl/demo/svc-02.crt: OK",
      },
      {
        title: { id: "Baca ekstensi Subject Alternative Name (SAN) dari sertifikat valid", en: "Read Subject Alternative Name (SAN) from a valid certificate" },
        cmd: "openssl x509 -in /etc/ssl/demo/svc-02.crt -noout -text | grep -A1 'Subject Alternative Name'",
      },
    ],
    pitfall: {
      id: "Jangan hanya melihat field `Subject` atau `CN` pada sertifikat! Siapa pun bisa membuat sertifikat palsu dengan `CN` identik — **hanya `openssl verify -CAfile ca.crt`** yang membuktikan tanda tangan kriptografis CA-nya sah.",
      en: "Never trust a certificate's `CN` text alone — anyone can forge a self-signed cert with the same `CN`. Always run `openssl verify -CAfile ca.crt` first!",
    },
  },
];
