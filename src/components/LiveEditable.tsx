import React, { useState } from 'react';
import { Check, ImagePlus, Pencil, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { SiteContent } from '../types/store';

interface LiveEditableTextProps {
  field: keyof SiteContent;
  value: string;
  as?: 'h1' | 'h2' | 'h3' | 'p' | 'span' | 'div';
  className?: string;
  multiline?: boolean;
  label?: string;
}

export function LiveEditableText({
  field,
  value,
  as = 'span',
  className = '',
  multiline = false,
  label,
}: LiveEditableTextProps) {
  const { liveEditMode, adminToken, updateSiteContent } = useStore();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const [saving, setSaving] = useState(false);

  const Tag = as;

  if (!liveEditMode || !adminToken) {
    return <Tag className={className}>{value}</Tag>;
  }

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateSiteContent({ [field]: draft } as Partial<SiteContent>);
      setEditing(false);
    } finally {
      setSaving(false);
    }
  };

  if (editing) {
    return (
      <div className="relative z-20 rounded-xl border-2 border-[#6A1B6D] bg-white p-3 shadow-lg text-left">
        <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-[#6A1B6D]">
          <span>Editing: {label || String(field)}</span>
        </div>
        {multiline ? (
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={4}
            className="w-full rounded-lg border border-[#D8C6D6] p-2.5 text-sm text-[#241426] focus:border-[#6A1B6D] focus:outline-none"
          />
        ) : (
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            className="w-full rounded-lg border border-[#D8C6D6] px-3 py-2 text-sm text-[#241426] focus:border-[#6A1B6D] focus:outline-none"
          />
        )}
        <div className="mt-2.5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => {
              setDraft(value);
              setEditing(false);
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-[#D8C6D6] px-3 py-1.5 text-xs font-medium text-[#5E4B60] hover:bg-[#FCF8FA]"
          >
            <X className="h-3.5 w-3.5" /> Cancel
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="inline-flex items-center gap-1 rounded-lg bg-[#6A1B6D] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#561359] disabled:opacity-60"
          >
            <Check className="h-3.5 w-3.5" /> {saving ? 'Saving...' : 'Save Live'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <Tag
      className={`${className} group relative cursor-pointer rounded-md outline-2 outline-dashed outline-[#6A1B6D]/45 outline-offset-4 transition-all hover:outline-[#6A1B6D]`}
      onClick={(e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setDraft(value);
        setEditing(true);
      }}
      title={`Click to live-edit ${label || String(field)}`}
    >
      {value}
      <span className="ml-2 inline-flex items-center gap-1 rounded-md bg-[#6A1B6D] px-2 py-0.5 align-middle font-sans text-[11px] font-semibold text-white shadow-sm">
        <Pencil className="h-3 w-3" /> Edit
      </span>
    </Tag>
  );
}

interface LiveEditableImageProps {
  field: keyof SiteContent;
  src: string;
  alt: string;
  className?: string;
  label?: string;
}

export function LiveEditableImage({
  field,
  src,
  alt,
  className = '',
  label,
}: LiveEditableImageProps) {
  const { liveEditMode, adminToken, updateSiteContent, showToast } = useStore();
  const [open, setOpen] = useState(false);
  const [urlInput, setUrlInput] = useState(src);
  const [uploading, setUploading] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !adminToken) return;
    setUploading(true);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const res = await fetch('/api/upload', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({ filename: file.name, dataUrl: reader.result, folder: 'branding' }),
        });
        if (res.ok) {
          const data = (await res.json()) as { url: string };
          setUrlInput(data.url);
          await updateSiteContent({ [field]: data.url } as Partial<SiteContent>);
          setOpen(false);
        } else {
          showToast('Image upload failed (max 5MB)');
        }
      } finally {
        setUploading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="relative h-full w-full">
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        className={className}
      />
      {liveEditMode && adminToken && (
        <div className="absolute inset-0 flex items-end justify-end bg-[#241426]/10 p-3">
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setUrlInput(src);
              setOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#6A1B6D] px-3 py-2 text-xs font-semibold text-white shadow-md hover:bg-[#561359]"
          >
            <ImagePlus className="h-3.5 w-3.5" /> Change {label || 'Image'}
          </button>
        </div>
      )}

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#241426]/50 p-4"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#E8D8E3] bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display text-2xl font-semibold text-[#241426]">
              Update {label || 'Image'}
            </h3>
            <p className="mt-1 text-sm text-[#5E4B60]">
              Upload a new photo or paste an image path to update this section live.
            </p>
            <div className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#5E4B60] mb-1.5">
                  Upload Image File (PNG/JPG, max 5MB)
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  disabled={uploading}
                  className="block w-full rounded-lg border border-[#D8C6D6] px-3 py-2 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-[#F7E4EF] file:px-3 file:py-1 file:text-xs file:font-semibold file:text-[#6A1B6D]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#5E4B60] mb-1.5">
                  Or Image URL / Path
                </label>
                <input
                  type="text"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  className="w-full rounded-lg border border-[#D8C6D6] px-3 py-2 text-sm text-[#241426]"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg border border-[#D8C6D6] px-4 py-2 text-sm font-medium text-[#5E4B60]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await updateSiteContent({ [field]: urlInput } as Partial<SiteContent>);
                  setOpen(false);
                }}
                className="rounded-lg bg-[#6A1B6D] px-4 py-2 text-sm font-semibold text-white hover:bg-[#561359]"
              >
                Apply Image
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
