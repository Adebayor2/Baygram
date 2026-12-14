"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ImagePlus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui";
import type { MediaType } from "@/lib/graphql/generated/graphql";

export type SelectedMedia = {
  id: string;
  file: File;
  previewUrl: string;
  type: MediaType;
};

const MAX_MEDIA = 10;
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const MAX_VIDEO_BYTES = 100 * 1024 * 1024;
const MAX_VIDEO_DURATION_SECONDS = 90;

function readVideoDuration(url: string): Promise<number> {
  return new Promise((resolve, reject) => {
    const video = document.createElement("video");
    video.preload = "metadata";
    video.onloadedmetadata = () => resolve(video.duration);
    video.onerror = () =>
      reject(new Error("The video file could not be read."));
    video.src = url;
  });
}

export function MediaPicker({
  files,
  onChange,
  progress,
  disabled = false,
}: {
  files: SelectedMedia[];
  onChange: (files: SelectedMedia[]) => void;
  progress?: ReadonlyMap<string, number>;
  disabled?: boolean;
}) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [errors, setErrors] = useState<string[]>([]);
  const [isValidating, setIsValidating] = useState(false);
  const filesRef = useRef(files);

  useEffect(() => {
    filesRef.current = files;
  }, [files]);
  useEffect(
    () => () => {
      filesRef.current.forEach((file) => URL.revokeObjectURL(file.previewUrl));
    },
    [],
  );

  async function addFiles(fileList: FileList | null) {
    if (!fileList) return;
    setIsValidating(true);
    const incoming = Array.from(fileList);
    const next: SelectedMedia[] = [];
    const messages: string[] = [];
    let remaining = Math.max(0, MAX_MEDIA - files.length);

    try {
      for (const file of incoming) {
        if (remaining === 0) {
          messages.push("You can add up to 10 photos or videos to a post.");
          break;
        }

        const type: MediaType | null = file.type.startsWith("image/")
          ? "IMAGE"
          : file.type.startsWith("video/")
            ? "VIDEO"
            : null;
        if (!type) {
          messages.push(`${file.name}: choose an image or video file.`);
          continue;
        }
        if (type === "IMAGE" && file.size > MAX_IMAGE_BYTES) {
          messages.push(`${file.name}: photos must be 10 MB or smaller.`);
          continue;
        }
        if (type === "VIDEO" && file.size > MAX_VIDEO_BYTES) {
          messages.push(`${file.name}: videos must be 100 MB or smaller.`);
          continue;
        }

        const previewUrl = URL.createObjectURL(file);
        if (type === "VIDEO") {
          try {
            const duration = await readVideoDuration(previewUrl);
            if (
              !Number.isFinite(duration) ||
              duration > MAX_VIDEO_DURATION_SECONDS
            ) {
              URL.revokeObjectURL(previewUrl);
              messages.push(
                `${file.name}: videos must be 90 seconds or shorter.`,
              );
              continue;
            }
          } catch {
            URL.revokeObjectURL(previewUrl);
            messages.push(`${file.name}: the video file could not be read.`);
            continue;
          }
        }

        next.push({
          id: crypto.randomUUID(),
          file,
          previewUrl,
          type,
        });
        remaining -= 1;
      }

      if (next.length > 0) {
        onChange([...files, ...next]);
        setSelectedIndex(files.length);
      }
      setErrors(messages);
    } finally {
      setIsValidating(false);
    }
  }

  function removeFile(index: number) {
    const removed = files[index];
    if (removed) URL.revokeObjectURL(removed.previewUrl);
    onChange(files.filter((_, fileIndex) => fileIndex !== index));
    setSelectedIndex((current) => {
      const lastIndex = Math.max(0, files.length - 2);
      return Math.min(current > index ? current - 1 : current, lastIndex);
    });
  }

  function moveFile(index: number, offset: -1 | 1) {
    const target = index + offset;
    if (target < 0 || target >= files.length) return;
    const reordered = [...files];
    [reordered[index], reordered[target]] = [
      reordered[target],
      reordered[index],
    ];
    onChange(reordered);
    setSelectedIndex(target);
  }

  const mediaDisabled = disabled || isValidating;
  const selected = files[selectedIndex];

  return (
    <section aria-label="Post media" className="space-y-4">
      <label className="flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed border-line bg-ice-50 px-4 text-sm font-semibold text-navy hover:bg-ice-100 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50">
        <ImagePlus size={19} aria-hidden="true" />
        Add photos or videos
        <input
          type="file"
          accept="image/*,video/*"
          multiple
          disabled={mediaDisabled || files.length >= MAX_MEDIA}
          onChange={(event) => {
            void addFiles(event.target.files);
            event.currentTarget.value = "";
          }}
          className="sr-only"
          aria-label="Add photos or videos"
        />
      </label>
      {isValidating ? (
        <p role="status" className="text-sm text-ink-muted">
          Checking selected media…
        </p>
      ) : null}

      {errors.length > 0 ? (
        <ul role="alert" className="space-y-1 text-sm text-danger">
          {errors.map((error, index) => (
            <li key={`${error}-${index}`}>{error}</li>
          ))}
        </ul>
      ) : null}

      {selected ? (
        <>
          <div className="relative flex aspect-square max-h-[28rem] items-center justify-center overflow-hidden rounded-lg bg-ice-100">
            {selected.type === "IMAGE" ? (
              <Image
                src={selected.previewUrl}
                alt={`Preview of ${selected.file.name}`}
                fill
                unoptimized
                sizes="(max-width: 768px) 100vw, 448px"
                className="object-contain"
              />
            ) : (
              <video
                src={selected.previewUrl}
                controls
                playsInline
                preload="metadata"
                className="max-h-full max-w-full"
                aria-label={`Preview of ${selected.file.name}`}
              />
            )}
            {files.length > 1 ? (
              <>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  className="absolute left-2 top-1/2 -translate-y-1/2"
                  aria-label="Previous media"
                  onClick={() =>
                    setSelectedIndex(
                      (selectedIndex - 1 + files.length) % files.length,
                    )
                  }
                >
                  <ArrowLeft size={17} aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  className="absolute right-2 top-1/2 -translate-y-1/2"
                  aria-label="Next media"
                  onClick={() =>
                    setSelectedIndex((selectedIndex + 1) % files.length)
                  }
                >
                  <ArrowRight size={17} aria-hidden="true" />
                </Button>
              </>
            ) : null}
          </div>
          <div className="space-y-2">
            {files.map((file, index) => (
              <div
                key={file.id}
                className="flex min-h-12 items-center gap-2 rounded-md border border-line px-3 py-2"
              >
                <button
                  type="button"
                  onClick={() => setSelectedIndex(index)}
                  aria-current={index === selectedIndex ? "true" : undefined}
                  className="min-w-0 flex-1 truncate text-left text-sm text-navy focus-visible:outline-2 focus-visible:outline-navy"
                >
                  {index + 1}. {file.file.name}
                </button>
                {progress?.has(file.id) ? (
                  <progress
                    value={progress.get(file.id)}
                    max={100}
                    aria-label={`Uploading ${file.file.name}`}
                    className="h-2 w-20 accent-navy"
                  />
                ) : null}
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={mediaDisabled || index === 0}
                  aria-label={`Move ${file.file.name} earlier`}
                  onClick={() => moveFile(index, -1)}
                >
                  <ArrowLeft size={16} aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={mediaDisabled || index === files.length - 1}
                  aria-label={`Move ${file.file.name} later`}
                  onClick={() => moveFile(index, 1)}
                >
                  <ArrowRight size={16} aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={mediaDisabled}
                  aria-label={`Remove ${file.file.name}`}
                  onClick={() => removeFile(index)}
                >
                  <Trash2 size={16} aria-hidden="true" />
                </Button>
              </div>
            ))}
          </div>
        </>
      ) : (
        <div className="flex aspect-square max-h-[28rem] flex-col items-center justify-center gap-2 rounded-lg bg-ice-50 text-center text-sm text-ink-muted">
          <ImagePlus size={32} aria-hidden="true" className="text-navy" />
          <p>Choose at least one photo or video to create your post.</p>
        </div>
      )}
    </section>
  );
}
