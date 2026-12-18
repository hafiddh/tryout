export const KATEGORI = {
  TWK: {
    nama: "Tes Wawasan Kebangsaan",
    deskripsi: "Pancasila, UUD 1945, NKRI, dan Bhinneka Tunggal Ika.",
  },
  TIU: {
    nama: "Tes Intelegensia Umum",
    deskripsi: "Verbal, numerik, penalaran logis.",
  },
  TKP: {
    nama: "Tes Karakteristik Pribadi",
    deskripsi: "Integritas, pelayanan publik, kerja sama.",
  },
} as const;

export type Kategori = keyof typeof KATEGORI;

export const KATEGORI_LIST = Object.keys(KATEGORI) as Kategori[];

export const SKOR_KATEGORI = {
  TWK: { maks: 150, ambang: 65 },
  TIU: { maks: 175, ambang: 80 },
  TKP: { maks: 225, ambang: 166 },
} as const;

export function isKategori(value: string): value is Kategori {
  return Object.hasOwn(KATEGORI, value);
}
