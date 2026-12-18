import type { Kategori } from "./kategori";

export const HURUF = ["A", "B", "C", "D", "E"] as const;
export type Huruf = (typeof HURUF)[number];

export type Opsi = Partial<Record<Huruf, string>>;

export type Tabel = {
  header?: (string | number)[];
  baris?: (string | number)[][];
};

export type Soal = {
  id: string;
  kategori: Kategori | null;
  nomor: number;
  jenis: string | null;
  soal: string;
  opsi: Opsi;
  tabel: Tabel | null;
  gambar_soal_base64: string | null;
  gambar_pilihan_base64: string | null;
};

export type HasilItem = {
  nomor: number;
  pilihan: Huruf | null;
};

export type HasilKuis = {
  total: number;
  dijawab: number;
  detail: HasilItem[];
};
