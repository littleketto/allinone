export type ModuleIconName =
  | "git-fork"
  | "calculator"
  | "layout-grid"
  | "calendar"
  | "book-open";

export interface AppModule {
  id: string;
  name: string;
  shortName: string;
  description: string;
  href: string;
  icon: ModuleIconName;
  category: "Akademik" | "Kişisel" | "Araçlar";
  status: "active" | "coming-soon";
  badge?: string;
}

export const ALL_MODULES: AppModule[] = [
  {
    id: "itu-prereq",
    name: "İTÜ Ön Şart Diyagramı",
    shortName: "Ön Şartlar",
    description:
      "İTÜ ÖBS müfredatlarını ve ders ön şartlarını otomatik çekip etkileşimli bağımlılık zinciri olarak görselleştirir.",
    href: "/itu-prereq",
    icon: "git-fork",
    category: "Akademik",
    status: "active",
    badge: "v1",
  },
  {
    id: "itu-gpa",
    name: "İTÜ Not & GNO Hesaplayıcı",
    shortName: "GNO Hesapla",
    description:
      "Kendi İTÜ müfredatını seçip harf notlarını girerek AGNO/DNO hesapla, yaz dönemi ve ek ders ekle, ders tekrarı simülasyonu yap.",
    href: "/itu-gpa",
    icon: "calculator",
    category: "Akademik",
    status: "active",
    badge: "v1",
  },
];
