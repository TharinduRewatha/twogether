"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ImagePlus, Puzzle, Trash2, Flag } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { EmptyState, Skeleton } from "@/components/ui/misc";
import { apiFetch } from "@/lib/api-client";

interface Photo {
  id: string;
  url: string;
  caption: string;
  ownerId: string;
  createdAt: string;
}

/** Resize in the browser before upload: smaller files, stripped EXIF (location) metadata. */
async function resizeImage(file: File, max = 1600): Promise<{ blob: Blob; width: number; height: number }> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, width, height);
  const blob = await new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("resize failed"))), "image/jpeg", 0.85));
  return { blob, width, height };
}

export function MemoriesClient({ me, paired }: { me: string; paired: boolean }) {
  const [photos, setPhotos] = useState<Photo[] | null>(null);
  const [uploading, setUploading] = useState(0);
  const input = useRef<HTMLInputElement>(null);

  const load = useCallback(() => {
    apiFetch<{ media: Photo[] }>("/api/media")
      .then((d) => setPhotos(d.media))
      .catch(() => setPhotos([]));
  }, []);
  useEffect(load, [load]);

  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const list = Array.from(files).slice(0, 10);
    setUploading(list.length);
    for (const f of list) {
      try {
        if (!f.type.startsWith("image/")) throw new Error(`${f.name} isn't an image`);
        if (f.size > 25 * 1024 * 1024) throw new Error(`${f.name} is too large`);
        const { blob, width, height } = await resizeImage(f);
        const form = new FormData();
        form.append("file", blob, "photo.jpg");
        form.append("width", String(width));
        form.append("height", String(height));
        const d = await apiFetch<{ media: Photo }>("/api/media", { form });
        setPhotos((p) => [d.media, ...(p ?? [])]);
      } catch (e) {
        toast.error((e as Error).message);
      } finally {
        setUploading((u) => u - 1);
      }
    }
    if (input.current) input.current.value = "";
  };

  const remove = async (id: string) => {
    try {
      await apiFetch(`/api/media/${id}`, { method: "DELETE" });
      setPhotos((p) => p?.filter((x) => x.id !== id) ?? null);
    } catch (e) {
      toast.error((e as Error).message);
    }
  };
  const caption = async (id: string, text: string) => {
    await apiFetch(`/api/media/${id}`, { method: "PATCH", body: { caption: text } }).catch((e) => toast.error((e as Error).message));
  };
  const report = async (id: string) => {
    const reason = window.prompt("Why are you reporting this photo?");
    if (!reason) return;
    await apiFetch("/api/reports", { body: { targetType: "media", targetId: id, reason } })
      .then(() => toast.success("Reported — thank you"))
      .catch((e) => toast.error((e as Error).message));
  };

  return (
    <div className="space-y-6">
      <div
        className="flex flex-col items-center gap-3 rounded-[2rem] border-2 border-dashed border-rose/30 bg-white/60 p-8 text-center"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          void onFiles(e.dataTransfer.files);
        }}
      >
        <ImagePlus className="size-10 text-primary" />
        <p className="font-semibold text-plum">Drop photos here or choose from your device</p>
        <p className="text-xs text-muted-foreground">JPEG, PNG or WebP. Photos are private to {paired ? "you and your partner" : "you"} and resized before upload.</p>
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple className="hidden" onChange={(e) => void onFiles(e.target.files)} />
        <Button onClick={() => input.current?.click()} loading={uploading > 0}>
          {uploading > 0 ? `Uploading ${uploading}…` : "Upload photos"}
        </Button>
      </div>
      {!photos ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="aspect-square" />
          ))}
        </div>
      ) : photos.length === 0 ? (
        <EmptyState icon="📸" title="No memories yet">
          Upload your favourite photos together — then turn them into puzzles and memory cards.
        </EmptyState>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="soft" size="sm">
              <Link href="/games/love-puzzle">
                <Puzzle /> Make a puzzle from a photo
              </Link>
            </Button>
            <Button asChild variant="soft" size="sm">
              <Link href="/games/match-my-heart">🃏 Play memory with our photos</Link>
            </Button>
          </div>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {photos.map((p) => (
              <li key={p.id} className="group overflow-hidden rounded-3xl bg-white shadow-sm">
                <div className="relative aspect-square">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.url} alt={p.caption || "Couple memory"} className="size-full object-cover" loading="lazy" />
                  <div className="absolute right-2 top-2 flex gap-1 opacity-0 transition group-hover:opacity-100 focus-within:opacity-100">
                    {p.ownerId === me ? (
                      <Button size="icon-sm" variant="outline" onClick={() => remove(p.id)} aria-label="Delete photo">
                        <Trash2 />
                      </Button>
                    ) : (
                      <Button size="icon-sm" variant="outline" onClick={() => report(p.id)} aria-label="Report photo">
                        <Flag />
                      </Button>
                    )}
                  </div>
                </div>
                <input
                  defaultValue={p.caption}
                  placeholder={p.ownerId === me ? "Add a caption…" : ""}
                  disabled={p.ownerId !== me}
                  maxLength={140}
                  onBlur={(e) => e.target.value !== p.caption && caption(p.id, e.target.value)}
                  className="w-full bg-transparent px-3 py-2 text-sm text-plum outline-none placeholder:text-muted-foreground/60"
                  aria-label="Caption"
                />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
