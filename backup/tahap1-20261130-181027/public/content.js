/* ==========================================================
   EDIT FILE INI UNTUK MENGGANTI NAMA, TEKS, LINK, DAN KONTEN.
   File desain (style.css) dan struktur website (index.html)
   tidak perlu diubah untuk mengganti isi portofolio.
   ========================================================== */

const PORTFOLIO_CONTENT = {
  // ===== IDENTITAS — GANTI TEKS DI DALAM TANDA KUTIP =====
  brand: "NAMA",
  firstName: "Nama",
  lastName: "Kamu.",
  footerName: "NAMA KAMU",
  role: "Creative Developer & Digital Explorer",
  greeting: "HALO, GUA ADALAH",
  tagline: "Membangun pengalaman digital yang terasa hidup, terlihat berkarakter, dan punya tujuan.",
  availability: "TERBUKA UNTUK PELUANG BARU",
  location: "INDONESIA",

  // ===== TENTANG KAMU =====
  aboutHeading: 'Sedikit tentang <span class="gradient-text">gua.</span>',
  aboutLead: "Penasaran, suka eksplorasi, dan selalu tertarik bikin sesuatu yang sebelumnya cuma ada di kepala.",
  aboutBody: "Gua menikmati proses mengubah ide menjadi sesuatu yang bisa digunakan dan dirasakan. Mulai dari desain, teknologi, sampai detail kecil yang bikin sebuah pengalaman jadi lebih berkesan.",
  quote: "Good design is not just what you see. It’s how it makes you feel.",
  quoteCredit: "MY PERSONAL PRINCIPLE",
  statOneValue: "∞",
  statOneLabel: "CURIOSITY",
  statTwoValue: "100%",
  statTwoLabel: "LEARNING MODE",

  // ===== PROYEK — DUPLIKASI SATU BLOK UNTUK MENAMBAH PROYEK =====
  projects: [
    {
      number: "01",
      title: "Project Pertama",
      category: "WEB DESIGN / DEVELOPMENT",
      description: "Deskripsi singkat tentang project ini. Ceritakan tujuan atau hal menarik yang kamu buat.",
      theme: "project-purple",
      symbol: "◈",
      link: "#",
      linkLabel: "EXPLORE PROJECT"
    },
    {
      number: "02",
      title: "Project Kedua",
      category: "CREATIVE EXPERIMENT",
      description: "Eksperimen kecil yang menggabungkan ide, visual, dan teknologi menjadi satu pengalaman.",
      theme: "project-blue",
      symbol: "✳",
      link: "#",
      linkLabel: "VIEW DETAILS"
    },
    {
      number: "03",
      title: "Project Ketiga",
      category: "PERSONAL PROJECT",
      description: "Project personal yang dibuat untuk belajar, mencoba hal baru, dan mengembangkan kemampuan.",
      theme: "project-pink",
      symbol: "⌘",
      link: "#",
      linkLabel: "TAKE A LOOK"
    }
  ],

  // ===== SKILL / TOOLS — BEBAS GANTI ATAU TAMBAH =====
  skillsIntro: "Teknologi adalah playground. Ini beberapa tools dan area yang lagi gua pelajari dan gunakan.",
  skillsNote: "Always curious. Always experimenting.",
  skills: ["HTML5", "CSS3", "JavaScript", "UI / UX", "Figma", "Git", "Linux", "Creative Coding"],

  // ===== KONTAK & SOSIAL MEDIA =====
  contactOverline: "PUNYA IDE MENARIK?",
  contactHeading: 'Let’s make<br /><span class="gradient-text">something real.</span>',
  contactDescription: "Terbuka untuk ngobrol, kolaborasi, atau sekadar bertukar ide. Jangan sungkan buat menyapa.",
  email: "hello@example.com", // GANTI DENGAN EMAIL KAMU
  socials: [
    { label: "GITHUB", url: "https://github.com/USERNAME" },
    { label: "INSTAGRAM", url: "https://instagram.com/USERNAME" },
    { label: "LINKEDIN", url: "https://linkedin.com/in/USERNAME" }
  ]
};
