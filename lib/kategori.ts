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

export function isKategori(value: string): value is Kategori {
  return Object.hasOwn(KATEGORI, value);
}
