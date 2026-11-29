"use client";

import * as React from "react";
import { UploadCloud, FileText, X, Download, RefreshCw, Image as ImageIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { Progress } from "@/components/ui/progress";

interface UploadedFile {
  name: string;
  url: string;
  isImage: boolean;
  file?: File;
}

function toPreview(f: File): UploadedFile {
  return { name: f.name, url: URL.createObjectURL(f), isImage: f.type.startsWith("image/"), file: f };
}

/**
 * File picker with drag & drop and local previews. When `onFilesChange` is
 * given the parent receives the real File objects (e.g. the profile wizard
 * uploads them to S3 after the profile is created); `initialFiles` restores
 * previews when the field remounts (wizard step navigation).
 */
export function FileUploadField({
  label,
  required,
  accept = "image/*,.pdf",
  multiple = false,
  hint,
  initialFiles,
  onFilesChange,
}: {
  label: string;
  required?: boolean;
  accept?: string;
  multiple?: boolean;
  hint?: string;
  initialFiles?: File[];
  onFilesChange?: (files: File[]) => void;
}) {
  const [files, setFiles] = React.useState<UploadedFile[]>(() => (initialFiles ?? []).map(toPreview));
  const [progress, setProgress] = React.useState<number | null>(null);
  const [dragOver, setDragOver] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const commit = (next: UploadedFile[]) => {
    setFiles(next);
    onFilesChange?.(next.map((f) => f.file).filter((f): f is File => !!f));
  };

  const simulateUpload = (fileList: FileList) => {
    const incoming = Array.from(fileList).map(toPreview);
    if (onFilesChange) {
      // Real upload happens later (parent-controlled) - just select.
      commit(multiple ? [...files, ...incoming] : incoming);
      return;
    }
    setProgress(0);
    const timer = setInterval(() => {
      setProgress((p) => {
        if (p === null) return null;
        if (p >= 100) {
          clearInterval(timer);
          setFiles((prev) => (multiple ? [...prev, ...incoming] : incoming));
          return null;
        }
        return p + 20;
      });
    }, 120);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files.length) simulateUpload(e.dataTransfer.files);
  };

  const removeFile = (name: string) => commit(files.filter((f) => f.name !== name));

  return (
    <div className="flex flex-col gap-2">
      <label className="text-sm font-medium text-zinc-700 dark:text-zinc-200">
        {label} {required && <span className="text-rose-500">*</span>}
      </label>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        onClick={() => inputRef.current?.click()}
        className={cn(
          "flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed px-4 py-6 text-center transition-colors",
          dragOver ? "border-admin-primary bg-admin-primary-light" : "border-admin-border bg-admin-surface-2/40 hover:border-admin-primary/50",
        )}
      >
        <UploadCloud className="h-6 w-6 text-admin-primary" />
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          <span className="font-medium text-admin-primary">Click to upload</span> or drag & drop
        </p>
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          className="hidden"
          onChange={(e) => e.target.files && simulateUpload(e.target.files)}
        />
      </div>

      {progress !== null && <Progress value={progress} />}

      {files.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {files.map((file) => (
            <div
              key={file.name}
              className="flex items-center gap-2 rounded-lg border border-admin-border bg-admin-surface px-2.5 py-1.5 text-xs"
            >
              {file.isImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={file.url} alt={file.name} className="h-7 w-7 rounded object-cover" />
              ) : (
                <FileText className="h-4 w-4 text-admin-primary" />
              )}
              <span className="max-w-[140px] truncate text-zinc-600 dark:text-zinc-300">{file.name}</span>
              <a href={file.url} download={file.name} className="text-zinc-400 hover:text-admin-primary" title="Download">
                <Download className="h-3.5 w-3.5" />
              </a>
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="text-zinc-400 hover:text-admin-primary"
                title="Replace"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => removeFile(file.name)}
                className="text-zinc-400 hover:text-rose-500"
                title="Delete"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {files.length === 0 && progress === null && (
        <p className="flex items-center gap-1 text-[11px] text-zinc-400">
          <ImageIcon className="h-3 w-3" /> {hint ?? "No file uploaded yet"}
        </p>
      )}
    </div>
  );
}
