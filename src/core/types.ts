export interface PhotoSrc { f: 'avif' | 'webp'; w: number; file: string }
export interface Photo { id: string; w: number; h: number; alt: string; focus: [number, number]; lqip: string; srcs: PhotoSrc[] }
export interface Memory {
  id: string; title: string; place?: string; date?: string; text?: string; note?: string; caption?: string;
  photos: Photo[];
  [k: string]: unknown;
}
export interface Album {
  slug: string; title: string; lang?: string;
  texts: Record<string, any>;
  memories: Memory[];
  extra?: Record<string, any>;
}
export interface LockCopy {
  title: string; subtitle?: string; hint?: string; button?: string; error?: string; remember?: string;
  unlocking?: string; placeholder?: string; pin?: number; mark?: string;
}
