import { createContext, useContext, useState, type ReactNode } from "react";

export type Lang = "id" | "en";

const LANG_KEY = "blueroom-lang";

function getInitialLang(): Lang {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (saved === "en" || saved === "id") return saved;
  } catch {
    // Ignore storage errors.
  }
  return "id";
}

export const STRINGS = {
  id: {
    brandSubtitle: "Kasus Investigasi Siber Interaktif",
    bookBadge: "BUKU I · 3 BAB",
    book2Badge: "BUKU II · 3 BAB · LANJUTAN",
    realShellBadge: "TERMINAL LINUX ASLI DI DALAM OS",
    bookTitle: "Hantu di Dalam Log",
    book2Title: "Sinyal di Balik Paket",
    bookIntro:
      "Terinspirasi dari perburuan siber nyata: buronan misterius berjuluk Nyx meninggalkan jejak samar di server staging, server burner offshore, hingga buku besar SQLite multi-kurs. Pilih kubumu — tiap kubu punya cerita, OS desktop, catatan, dan misi Linux asli yang berbeda.",
    book2Intro:
      "Sekuel Buku I — melengkapi pondasi penuh cyber security: bedah paket biner PCAP dengan tshark, audit keamanan Web/API OWASP (IDOR & JWT), respons insiden langsung di memori (ss/ps/cron), hingga verifikasi sertifikat X.509 PKI melawan arsitek sindikat Vespera (Marrow).",
    chooseSideHeading: "Pilih Kubu Untuk Memulai",
    book1Tab: "Buku I · Linux & DFIR",
    book2Tab: "Buku II · Network, Web & PKI",
    hunterDesc2:
      "Bermain sebagai Det. Maya Chen (Biro Kejahatan Siber). Buru arsitek sindikat Vespera (Marrow) lewat analisis PCAP tshark, audit REST API & JWT, serta respons insiden langsung + verifikasi X.509 PKI.",
    fugitiveDesc2:
      "Bermain sebagai Marrow (Arsitek Vespera). Tutup sensor tap PCAP & sinkhole DNS, tambal celah IDOR + rotasi secret JWT API, dan bersihkan seluruh persistence cron/SSH serta sertifikat palsu.",
    chooseSideHint: "Kamu bisa memainkan sisi lawannya kapan saja untuk melihat cerita utuhnya.",
    hunterBadge: "Kubu Baik · Attacker",
    hunterTitle: "Sisi A · Sang Pemburu",
    hunterDesc:
      "Bermain sebagai Det. Maya Chen (Biro Kejahatan Siber). Kejar Nyx dengan surat perintah: sisir log, bobol server burner SSH-nya, dan lacak aliran dana SQLite untuk membongkar identitas aslinya.",
    hunterCta: "Masuk BureauOS",
    hunterContinue: "Lanjut sebagai Pemburu",
    fugitiveBadge: "Kubu Jahat · Defender",
    fugitiveTitle: "Sisi B · Sang Buronan",
    fugitiveDesc:
      "Bermain sebagai Nyx (Buronan). Detektif sudah membuntuti jejakmu — bersihkan file sisa, kunci rapat SSH & sudo di server burner, dan segel ledger keuangan tanpa mematikan samaranmu.",
    fugitiveCta: "Masuk GhostShell",
    fugitiveContinue: "Lanjut sebagai Buronan",
    chapters: "bab",
    bookBtn: "Buku I",
    chapterPrefix: "Bab",
    idle: "Diam",
    live: "Aktif",
    dockStory: "Cerita",
    dockFiles: "Berkas",
    dockLearn: "Belajar",
    dockShell: "Shell",
    dockNotes: "Catatan",
    needRefresher: "Butuh penyegaran konsep sebelum pegang terminal?",
    openPrimer: "Buka Primer",
    backToStory: "Kembali ke Cerita",
    primerTitle: "Primer Interaktif",
    cleared: "Tuntas",
    hints: "Petunjuk",
    showHint: "Buka petunjuk",
    debriefUnlocked: "Debrief Bab Terbuka",
    continueNext: "Lanjut:",
    replayOther: "Mainkan Buku I sebagai",
    hunterShort: "Pemburu",
    fugitiveShort: "Buronan",
    yourAgenda: "Kepentinganmu:",
    goodLabel: "Kubu Baik",
    badLabel: "Kubu Jahat",
    bootTitleHunter: "Nyalakan Shell Workstation Pemburu",
    bootTitleFugitive: "Nyalakan Shell Burner Buronan",
    bootDesc:
      "Menyalakan kontainer Docker terisolasi dengan password dan flag acak baru, lalu langsung membuka bash Linux asli di dalam jendela OS ini.",
    bootBtn: "Nyalakan Lab & Buka Terminal",
    booting: "Menyalakan kontainer…",
    verifyBtn: "Verifikasi Server",
    verifying: "Memeriksa…",
    submitFlag: "Kirim Flag",
    flagPlaceholder: "Tempel flag BR{...} di sini",
    resetBtn: "Reset",
    confirmReset: "Konfirmasi?",
    stopBtn: "Hentikan",
    notesTitleHunter: "Buku Catatan Detektif",
    notesTitleFugitive: "Catatan Burner",
    notesPersist: "Tersimpan lintas bab",
    pinnedClues: "Petunjuk Tersemat",
    clueLabelPlaceholder: "Label (mis. IP)",
    clueValuePlaceholder: "Nilai (mis. INC-4092, 198.51.100.44)",
    pinBtn: "Sematkan",
    noClues:
      "Belum ada petunjuk tersemat. Catat username, IP, nomor akun, atau temuan penting di sini agar tidak hilang saat pindah bab.",
    manualNotesLabel: "Catatan Investigasi Manual",
    manualNotesPlaceholder:
      "Tulis perintah yang dicoba, nama tersangka, timestamp, password, atau teorimu di sini...",
    saving: "Menyimpan…",
    saved: "Tersimpan ✓",
    cluesCount: "petunjuk",
    filterDocs: "Cari dokumen...",
    noFilesMatch: "Tidak ada berkas yang cocok dengan",
    hunterShell: "Shell Pemburu",
    fugitiveShell: "Shell Buronan",
    labTerminal: "Terminal Lab",
    checks: "pemeriksaan",
    passed: "lolos",
    flags: "flag",
    securityObjectives: "Target & Keamanan",
    coverWorking: "Samaran / Layanan Aktif",
    otherLabRunning: "Lab lain sedang berjalan",
    stoppingOtherHint: "Menyalakan bab ini akan menghentikannya.",
    containerBooted: "Kontainer aktif. Terminal interaktif sudah terhubung di bawah.",
    allChecksPass: "Semua pemeriksaan lolos! Bab tuntas — Debrief terbuka di Cerita.",
    checksFailingSuffix: "pemeriksaan belum lolos — buka daftar cek di atas.",
    flagWrong: "Bukan flag aktif untuk bab ini.",
    flagDuplicatePrefix: "Sudah tercatat:",
    flagCapturedPrefix: "Flag tertangkap:",
    chapterCompleteSuffix: " Bab tuntas — baca Debrief di Cerita!",
    copiedClipboard: "Disalin ke clipboard.",
    failedLoadChapter: "Gagal memuat bab.",
    bootingWorkspace: "Memuat ruang kerja…",
    disconnectedHint: "[Sesi terputus — klik Reconnect jika lab masih aktif]",
    stageLabel: "Tahap",
    lockedStage: "Terkunci — selesaikan tahap sebelumnya terlebih dahulu",
    verifyEvidence: "Verifikasi Bukti",
    evidenceStages: "bukti",
    newInterceptSuffix: " Intercept baru masuk di panel Cerita!",
    caseGrade: "Peringkat",
    allStagesDone: "Seluruh bukti bab ini sudah terverifikasi!",
    evidenceWrong: "Bukti tidak cocok (hati-hati red herring / pengecoh di cerita).",
  },
  en: {
    brandSubtitle: "Interactive Cyber-Crime Casebook",
    bookBadge: "BOOK I · 3 CHAPTERS",
    book2Badge: "BOOK II · 3 CHAPTERS · SEQUEL",
    realShellBadge: "REAL LINUX SHELL INSIDE OS",
    bookTitle: "The Ghost in the Logs",
    book2Title: "Signals in the Wire",
    bookIntro:
      "Inspired by real digital manhunts: an elusive fugitive known only as Nyx left faint trails across an abandoned staging box, a rushed offshore burner server, and a multi-currency SQLite money ledger. Choose your perspective — both sides run completely different stories, OS desktops, notebooks, and real Linux missions.",
    book2Intro:
      "Direct sequel to Book I — completing full-spectrum cyber security foundations: dissect binary PCAPs with tshark, audit OWASP API security (IDOR & JWT), hunt live Linux persistence (ss/ps/cron), and verify X.509 PKI certificates against Vespera's architect (Marrow).",
    chooseSideHeading: "Choose Your Side to Begin",
    book1Tab: "Book I · Linux & DFIR",
    book2Tab: "Book II · Network, Web & PKI",
    hunterDesc2:
      "Play as Det. Maya Chen (Cyber Manhunt Unit). Hunt Vespera's architect (Marrow) through raw PCAPs with tshark, OWASP REST API & JWT audits, live host triage, and X.509 PKI verification.",
    fugitiveDesc2:
      "Play as Marrow (Vespera Architect). Triage and seal the tap PCAP with DNS sinkholing, patch IDOR & rotate JWT secrets, and eradicate rogue cron/SSH persistence and forged certs.",
    chooseSideHint: "You can replay the other side anytime to uncover the full story.",
    hunterBadge: "Good · Attacker",
    hunterTitle: "Side A · The Hunter",
    hunterDesc:
      "Play as Det. Maya Chen (Cyber Manhunt Unit). Track Nyx under court warrant: dig through logs, breach their burner SSH server, and follow the SQLite money trail to unmask them.",
    hunterCta: "Boot BureauOS",
    hunterContinue: "Continue as Hunter",
    fugitiveBadge: "Bad · Defender",
    fugitiveTitle: "Side B · The Fugitive",
    fugitiveDesc:
      "Play as Nyx (Wanted Suspect). Detectives are closing in — scrub your stray staging files, harden SSH & sudo on your burner box, and seal your financial ledger without breaking your cover.",
    fugitiveCta: "Boot GhostShell",
    fugitiveContinue: "Continue as Fugitive",
    chapters: "chapters",
    bookBtn: "Book I",
    chapterPrefix: "Ch.",
    idle: "Idle",
    live: "Live",
    dockStory: "Story",
    dockFiles: "Files",
    dockLearn: "Learn",
    dockShell: "Shell",
    dockNotes: "Notes",
    needRefresher: "Need a refresher before using the terminal?",
    openPrimer: "Open Primer",
    backToStory: "Back to Story",
    primerTitle: "Interactive Primer",
    cleared: "Cleared",
    hints: "Hints",
    showHint: "Show hint",
    debriefUnlocked: "Chapter Debrief Unlocked",
    continueNext: "Continue:",
    replayOther: "Replay Book I as",
    hunterShort: "Hunter",
    fugitiveShort: "Fugitive",
    yourAgenda: "Your agenda:",
    goodLabel: "Good",
    badLabel: "Bad",
    bootTitleHunter: "Launch Hunter Workstation Shell",
    bootTitleFugitive: "Boot Fugitive Burner Shell",
    bootDesc:
      "Boots isolated Docker containers with fresh random passwords and flags, then opens a real interactive bash terminal right here inside the OS.",
    bootBtn: "Boot Lab & Open Terminal",
    booting: "Booting containers…",
    verifyBtn: "Verify Server",
    verifying: "Verifying…",
    submitFlag: "Submit Flag",
    flagPlaceholder: "Paste captured BR{...} flag",
    resetBtn: "Reset",
    confirmReset: "Confirm?",
    stopBtn: "Stop",
    notesTitleHunter: "Detective Notebook",
    notesTitleFugitive: "Burner Scratchpad",
    notesPersist: "Persists across chapters",
    pinnedClues: "Pinned Clues & Leads",
    clueLabelPlaceholder: "Label (e.g. IP)",
    clueValuePlaceholder: "Value (e.g. INC-4092, 198.51.100.44)",
    pinBtn: "Pin",
    noClues:
      "No pinned clues yet. Pin usernames, IPs, account IDs, or findings here so you don't lose them across chapters.",
    manualNotesLabel: "Investigation Log (Manual Notes)",
    manualNotesPlaceholder:
      "Write down commands you ran, suspect names, timestamps, passwords, or theories...",
    saving: "Saving…",
    saved: "Saved ✓",
    cluesCount: "clues",
    filterDocs: "Filter docs...",
    noFilesMatch: "No files match",
    hunterShell: "Hunter Shell",
    fugitiveShell: "Fugitive Shell",
    labTerminal: "Lab Terminal",
    checks: "checks",
    passed: "passed",
    flags: "flags",
    securityObjectives: "Objectives & Security",
    coverWorking: "Cover / Still Working",
    otherLabRunning: "Another lab is currently running",
    stoppingOtherHint: "Launching this chapter stops it.",
    containerBooted: "Container booted. Interactive shell attached below.",
    allChecksPass: "All checks pass! Chapter cleared — Debrief unlocked in Story.",
    checksFailingSuffix: "checks failing — expand checks above.",
    flagWrong: "That's not one of this chapter's active flags.",
    flagDuplicatePrefix: "Already scored:",
    flagCapturedPrefix: "Captured",
    chapterCompleteSuffix: " Chapter complete — check Debrief in Story!",
    copiedClipboard: "Copied to clipboard.",
    failedLoadChapter: "Failed to load chapter.",
    bootingWorkspace: "Booting workspace…",
    disconnectedHint: "[Session disconnected — click Reconnect if the lab is still running]",
    stageLabel: "Stage",
    lockedStage: "Locked — verify the previous stage first",
    verifyEvidence: "Verify Evidence",
    evidenceStages: "stages",
    newInterceptSuffix: " New dispatch intercept unlocked in Story!",
    caseGrade: "Grade",
    allStagesDone: "All forensic evidence verified for this chapter!",
    evidenceWrong: "Evidence mismatch — watch out for red herrings in the case facts.",
  },
} as const;

export type UIStrings = (typeof STRINGS)[Lang];

interface LangContextValue {
  lang: Lang;
  t: UIStrings;
  setLang: (next: Lang) => void;
  toggleLang: () => void;
}

const LangContext = createContext<LangContextValue>({
  lang: "id",
  t: STRINGS.id,
  setLang: () => {},
  toggleLang: () => {},
});

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(getInitialLang);

  const setLang = (next: Lang) => {
    setLangState(next);
    try {
      localStorage.setItem(LANG_KEY, next);
    } catch {
      // Ignore storage errors.
    }
  };

  const toggleLang = () => setLang(lang === "id" ? "en" : "id");

  return (
    <LangContext.Provider value={{ lang, t: STRINGS[lang], setLang, toggleLang }}>
      {children}
    </LangContext.Provider>
  );
}

export function useLang() {
  return useContext(LangContext);
}
