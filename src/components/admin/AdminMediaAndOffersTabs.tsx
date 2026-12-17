import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Edit3,
  Eye,
  EyeOff,
  Film,
  Image as ImageIcon,
  Instagram,
  Plus,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import type { CloudinaryFolder, InstagramPost, OfferBanner, SiteContent } from '../../types/store';

interface AdminOffersTabProps {
  siteContent: SiteContent;
  adminToken: string;
  onSaveSiteContent: (patch: Partial<SiteContent>) => Promise<void>;
  onShowToast: (msg: string) => void;
  cloudinaryConfigured?: boolean;
  databaseConfigured?: boolean;
  ephemeralServerless?: boolean;
}

export function AdminOffersTab({
  siteContent,
  adminToken,
  onSaveSiteContent,
  onShowToast,
  cloudinaryConfigured = false,
  databaseConfigured = false,
  ephemeralServerless = false,
}: AdminOffersTabProps) {
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [linkUrl, setLinkUrl] = useState('/shop');
  const [imageUrl, setImageUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [draftBanners, setDraftBanners] = useState<OfferBanner[]>(siteContent.offerBanners || []);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<OfferBanner | null>(null);

  useEffect(() => {
    setDraftBanners(siteContent.offerBanners || []);
  }, [siteContent.offerBanners]);

  const uploadToFolder = async (
    file: File,
    folder: CloudinaryFolder,
    onDone: (url: string) => void
  ) => {
    setUploading(true);
    try {
      const dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.readAsDataURL(file);
      });
      const res = await fetch('/api/upload', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ filename: file.name, dataUrl, folder }),
      });
      if (res.ok) {
        const data = (await res.json()) as { url: string; storage?: string };
        onDone(data.url);
        onShowToast(
          data.storage === 'cloudinary'
            ? 'Uploaded to Cloudinary (kartiki-resinart/offers) — click Save to publish'
            : 'Uploaded to temporary local storage — click Save to publish'
        );
      } else {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        onShowToast(err.error || 'Upload failed (max 8 MB image)');
      }
    } finally {
      setUploading(false);
    }
  };

  const handleAddBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !imageUrl.trim()) {
      onShowToast('Banner title and image are required');
      return;
    }
    setSaving(true);
    try {
      const newBanner: OfferBanner = {
        id: `offer-${Date.now()}`,
        title: title.trim(),
        subtitle: subtitle.trim() || undefined,
        imageUrl: imageUrl.trim(),
        linkUrl: linkUrl.trim() || '/shop',
        active: true,
        createdAt: new Date().toISOString(),
      };
      const updated = [newBanner, ...draftBanners];
      setDraftBanners(updated);
      await onSaveSiteContent({ offerBanners: updated });
      setTitle('');
      setSubtitle('');
      setLinkUrl('/shop');
      setImageUrl('');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveEditedBanner = async () => {
    if (!editDraft) return;
    if (!editDraft.title.trim() || !editDraft.imageUrl.trim()) {
      onShowToast('Title and image URL are required');
      return;
    }
    setSaving(true);
    try {
      const updated = draftBanners.map((b) => (b.id === editDraft.id ? editDraft : b));
      setDraftBanners(updated);
      await onSaveSiteContent({ offerBanners: updated });
      setEditingId(null);
      setEditDraft(null);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAllOffers = async () => {
    setSaving(true);
    try {
      let nextBanners = [...draftBanners];
      if (editingId && editDraft) {
        if (!editDraft.title.trim() || !editDraft.imageUrl.trim()) {
          onShowToast('Title and image URL are required');
          return;
        }
        nextBanners = nextBanners.map((b) => (b.id === editingId ? editDraft : b));
      }
      setDraftBanners(nextBanners);
      await onSaveSiteContent({ offerBanners: nextBanners });
      setEditingId(null);
      setEditDraft(null);
    } finally {
      setSaving(false);
    }
  };

  const makePrimaryBanner = async (id: string) => {
    const target = draftBanners.find((b) => b.id === id);
    if (!target) return;
    const updated = [{ ...target, active: true }, ...draftBanners.filter((b) => b.id !== id)];
    setDraftBanners(updated);
    await onSaveSiteContent({ offerBanners: updated });
  };

  const toggleBanner = async (id: string) => {
    const updated = draftBanners.map((b) => (b.id === id ? { ...b, active: !b.active } : b));
    setDraftBanners(updated);
    await onSaveSiteContent({ offerBanners: updated });
  };

  const deleteBanner = async (id: string) => {
    if (!window.confirm('Remove this offer banner?')) return;
    const updated = draftBanners.filter((b) => b.id !== id);
    setDraftBanners(updated);
    await onSaveSiteContent({ offerBanners: updated });
  };

  return (
    <div className="space-y-6">
      {/* Live Storage & Persistence Status */}
      <div
        className={`rounded-2xl border p-4 text-xs ${
          cloudinaryConfigured && !ephemeralServerless
            ? 'border-[#1D9E4E]/30 bg-emerald-50/70 text-[#178440]'
            : 'border-amber-300 bg-amber-50 text-amber-900'
        }`}
      >
        <p className="font-semibold">
          {cloudinaryConfigured
            ? 'Cloudinary Connected: New banner uploads are stored in kartiki-resinart/offers.'
            : 'Cloudinary Is Not Configured on This Server'}
        </p>
        <p className="mt-1 font-medium">
          {databaseConfigured
            ? 'Neon PostgreSQL Connected: Saved offer banners and catalog changes persist permanently across refreshes.'
            : ephemeralServerless
              ? 'Vercel Serverless Notice: No database URL is configured yet — /tmp storage resets on cold starts. Add DATABASE_URL in Vercel Environment Variables.'
              : 'Using local JSON storage (data/store.json). Set DATABASE_URL to connect Neon PostgreSQL.'}
        </p>
        {!cloudinaryConfigured && (
          <p className="mt-1 leading-relaxed">
            CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET are not active in
            this server environment, so uploads are temporarily written to local disk (/uploads/offers).
          </p>
        )}
      </div>

      <div className="rounded-2xl border border-[#ECE0E9] bg-white p-4 sm:p-6">
        <h2 className="font-display text-2xl font-bold text-[#241426]">
          Add 16:9 Offer Banner
        </h2>
        <p className="mt-1 text-xs text-[#6B576D]">
          Upload a 16:9 banner image (1920×1080 or 1600×900), enter an offer title, and click Save &amp; Publish Offer Banner.
        </p>

        <form onSubmit={handleAddBanner} className="mt-5 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[#241426]">Offer Title *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Festive Offer — 15% Off Gift Sets"
                className="mt-1 h-10 w-full rounded-lg border border-[#D8C6D6] px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#241426]">Click Destination Path</label>
              <input
                type="text"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="/shop or /product/..."
                className="mt-1 h-10 w-full rounded-lg border border-[#D8C6D6] px-3 text-sm"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[#241426]">Short Note (Optional)</label>
              <input
                type="text"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="Limited studio slots"
                className="mt-1 h-10 w-full rounded-lg border border-[#D8C6D6] px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#241426]">Banner Image URL or Upload *</label>
              <div className="mt-1 flex gap-2">
                <input
                  type="text"
                  required
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  className="h-10 flex-1 rounded-lg border border-[#D8C6D6] px-3 text-xs"
                />
                <label className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-lg bg-[#6A1B6D] px-3.5 text-xs font-semibold text-white hover:bg-[#561359] whitespace-nowrap">
                  <Upload className="h-3.5 w-3.5" />
                  <span>{uploading ? 'Uploading...' : 'Upload'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    disabled={uploading}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) uploadToFolder(f, 'offers', setImageUrl);
                      e.target.value = '';
                    }}
                    className="hidden"
                  />
                </label>
              </div>
            </div>
          </div>

          {imageUrl && (
            <div className="aspect-video w-full max-w-md overflow-hidden rounded-xl border border-[#ECE0E9] bg-[#FCF8FA]">
              <img
                src={imageUrl}
                alt="Offer banner preview"
                className="h-full w-full object-cover"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={saving || uploading}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#6A1B6D] px-5 text-sm font-semibold text-white hover:bg-[#561359] disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            <span>{saving ? 'Saving...' : 'Save & Publish Offer Banner'}</span>
          </button>
        </form>
      </div>

      <div className="rounded-2xl border border-[#ECE0E9] bg-white p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-2xl font-bold text-[#241426]">
            Configured Offer Banners ({draftBanners.length})
          </h3>
          <button
            type="button"
            disabled={saving}
            onClick={handleSaveAllOffers}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#1D9E4E] px-4 text-xs font-semibold text-white hover:bg-[#178440] disabled:opacity-60"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{saving ? 'Saving...' : 'Save Offer Changes'}</span>
          </button>
        </div>

        <div className="mt-4 space-y-4">
          {draftBanners.map((b, idx) => {
            const isEditing = editingId === b.id && editDraft;
            return (
              <div
                key={b.id}
                className="overflow-hidden rounded-xl border border-[#ECE0E9] bg-[#FCF8FA]"
              >
                <div className="aspect-video w-full overflow-hidden bg-[#4A154B]">
                  <img
                    src={isEditing ? editDraft.imageUrl : b.imageUrl}
                    alt={b.title}
                    className="h-full w-full object-cover"
                  />
                </div>

                {isEditing ? (
                  <div className="space-y-3 p-4">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="block text-[11px] font-semibold text-[#241426]">
                          Banner Title
                        </label>
                        <input
                          type="text"
                          value={editDraft.title}
                          onChange={(e) => setEditDraft({ ...editDraft, title: e.target.value })}
                          className="mt-1 h-9 w-full rounded border border-[#D8C6D6] bg-white px-2.5 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#241426]">
                          Click Destination Path
                        </label>
                        <input
                          type="text"
                          value={editDraft.linkUrl}
                          onChange={(e) => setEditDraft({ ...editDraft, linkUrl: e.target.value })}
                          className="mt-1 h-9 w-full rounded border border-[#D8C6D6] bg-white px-2.5 text-xs"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[#241426]">
                        Replace Banner Image (URL or Upload)
                      </label>
                      <div className="mt-1 flex gap-2">
                        <input
                          type="text"
                          value={editDraft.imageUrl}
                          onChange={(e) => setEditDraft({ ...editDraft, imageUrl: e.target.value })}
                          className="h-9 flex-1 rounded border border-[#D8C6D6] bg-white px-2.5 text-xs"
                        />
                        <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded bg-[#6A1B6D] px-3 text-xs font-semibold text-white whitespace-nowrap">
                          <Upload className="h-3.5 w-3.5" />
                          <span>{uploading ? '...' : 'Upload New'}</span>
                          <input
                            type="file"
                            accept="image/*"
                            disabled={uploading}
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) {
                                uploadToFolder(f, 'offers', (url) =>
                                  setEditDraft((prev) => (prev ? { ...prev, imageUrl: url } : prev))
                                );
                              }
                              e.target.value = '';
                            }}
                            className="hidden"
                          />
                        </label>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        disabled={saving || uploading}
                        onClick={handleSaveEditedBanner}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#6A1B6D] px-4 text-xs font-semibold text-white hover:bg-[#561359]"
                      >
                        <Save className="h-3.5 w-3.5" />
                        <span>{saving ? 'Saving...' : 'Save Banner'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(null);
                          setEditDraft(null);
                        }}
                        className="min-h-[38px] rounded-lg border border-[#D8C6D6] bg-white px-3 text-xs font-semibold text-[#241426]"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center">
                    <div>
                      <p className="font-semibold text-[#241426]">
                        {b.title}
                        {idx === 0 && b.active && (
                          <span className="ml-2 text-xs font-semibold text-[#1D9E4E]">
                            · Primary Homepage Banner
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-[#6B576D]">
                        Links to <span className="font-mono">{b.linkUrl}</span> ·{' '}
                        <span className={b.active ? 'font-semibold text-[#1D9E4E]' : 'text-[#7A647C]'}>
                          {b.active ? 'Visible on Homepage' : 'Hidden'}
                        </span>
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {idx > 0 && (
                        <button
                          type="button"
                          onClick={() => makePrimaryBanner(b.id)}
                          className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-[#6A1B6D] bg-white px-3 text-xs font-semibold text-[#6A1B6D]"
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>Make Primary</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(b.id);
                          setEditDraft({ ...b });
                        }}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D8C6D6] bg-white px-3 text-xs font-semibold text-[#241426]"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        <span>Edit &amp; Replace</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleBanner(b.id)}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D8C6D6] bg-white px-3 text-xs font-semibold text-[#241426]"
                      >
                        {b.active ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                        <span>{b.active ? 'Hide' : 'Activate'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteBanner(b.id)}
                        aria-label={`Delete banner ${b.title}`}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 text-xs font-semibold text-red-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function AdminInstagramTab({
  siteContent,
  adminToken,
  onSaveSiteContent,
  onShowToast,
}: AdminOffersTabProps) {
  const posts = siteContent.instagramPosts || [];
  const [mediaType, setMediaType] = useState<'image' | 'video'>('image');
  const [image, setImage] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [caption, setCaption] = useState('');
  const [likes, setLikes] = useState('148');
  const [url, setUrl] = useState(siteContent.instagramUrl || 'https://www.instagram.com/kartiki_resinart_studio/');
  const [uploading, setUploading] = useState(false);

  const handleUploadMedia = async (file: File) => {
    setUploading(true);
    try {
      const dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.readAsDataURL(file);
      });
      const res = await fetch('/api/upload', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          filename: file.name,
          dataUrl,
          folder: 'instagram',
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { url: string; mediaType?: 'image' | 'video'; storage?: string };
        if (data.mediaType === 'video' || file.type.startsWith('video/')) {
          setMediaType('video');
          setVideoUrl(data.url);
          if (!image) setImage(siteContent.heroImage);
        } else {
          setMediaType('image');
          setImage(data.url);
        }
        onShowToast(
          data.storage === 'cloudinary'
            ? 'Uploaded to Cloudinary (kartiki-resinart/instagram)'
            : 'Uploaded Instagram media'
        );
      } else {
        const err = (await res.json()) as { error?: string };
        onShowToast(err.error || 'Media upload failed');
      }
    } finally {
      setUploading(false);
    }
  };

  const handleAddPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!caption.trim() || (!image.trim() && !videoUrl.trim())) {
      onShowToast('Please provide a caption and upload a photo or reel video');
      return;
    }
    const newPost: InstagramPost = {
      id: `ig-${Date.now()}`,
      mediaType,
      caption: caption.trim(),
      image: image.trim() || siteContent.heroImage,
      videoUrl: mediaType === 'video' ? videoUrl.trim() : undefined,
      likes: likes.trim() || '120',
      url: url.trim() || siteContent.instagramUrl,
    };
    await onSaveSiteContent({ instagramPosts: [newPost, ...posts] });
    setCaption('');
    setImage('');
    setVideoUrl('');
  };

  const handleDeletePost = async (id: string) => {
    if (!window.confirm('Remove this Instagram item from the storefront gallery?')) return;
    await onSaveSiteContent({ instagramPosts: posts.filter((p) => p.id !== id) });
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[#ECE0E9] bg-white p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#241426]">
              Instagram Photos &amp; Reels (@kartiki_resinart_studio)
            </h2>
            <p className="text-xs text-[#6B576D]">
              Upload studio photos or .mp4/.mov/.webm reel videos into{' '}
              <code className="font-mono">kartiki-resinart/instagram</code>.
            </p>
          </div>
          <a
            href={siteContent.instagramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6A1B6D] hover:underline"
          >
            <Instagram className="h-4 w-4" />
            <span>Open @kartiki_resinart_studio</span>
          </a>
        </div>

        <form onSubmit={handleAddPost} className="mt-5 space-y-4">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setMediaType('image')}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold ${
                mediaType === 'image' ? 'bg-[#6A1B6D] text-white' : 'bg-[#FCF8FA] text-[#4B394D]'
              }`}
            >
              <ImageIcon className="h-3.5 w-3.5" /> Photo Post
            </button>
            <button
              type="button"
              onClick={() => setMediaType('video')}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold ${
                mediaType === 'video' ? 'bg-[#6A1B6D] text-white' : 'bg-[#FCF8FA] text-[#4B394D]'
              }`}
            >
              <Film className="h-3.5 w-3.5" /> Reel Video
            </button>
            <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#6A1B6D] px-3.5 text-xs font-semibold text-[#6A1B6D]">
              <Upload className="h-3.5 w-3.5" />
              <span>{uploading ? 'Uploading...' : 'Upload Photo or Video File'}</span>
              <input
                type="file"
                accept="image/*,video/mp4,video/webm,video/quicktime"
                disabled={uploading}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleUploadMedia(f);
                  e.target.value = '';
                }}
                className="hidden"
              />
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[#241426]">
                {mediaType === 'video' ? 'Reel Poster / Thumbnail Image URL *' : 'Photo Image URL *'}
              </label>
              <input
                type="text"
                value={image}
                onChange={(e) => setImage(e.target.value)}
                placeholder="/images/... or Cloudinary URL"
                className="mt-1 h-10 w-full rounded-lg border border-[#D8C6D6] px-3 text-xs"
              />
            </div>
            {mediaType === 'video' ? (
              <div>
                <label className="block text-xs font-semibold text-[#241426]">
                  Video File URL (.mp4/.webm) *
                </label>
                <input
                  type="text"
                  value={videoUrl}
                  onChange={(e) => setVideoUrl(e.target.value)}
                  placeholder="Uploaded video URL or Cloudinary .mp4"
                  className="mt-1 h-10 w-full rounded-lg border border-[#D8C6D6] px-3 text-xs"
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold text-[#241426]">Instagram Post URL</label>
                <input
                  type="url"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  className="mt-1 h-10 w-full rounded-lg border border-[#D8C6D6] px-3 text-xs"
                />
              </div>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-4">
            <div className="sm:col-span-3">
              <label className="block text-xs font-semibold text-[#241426]">Caption *</label>
              <input
                type="text"
                required
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Demolding floral varmala clock in Pune studio..."
                className="mt-1 h-10 w-full rounded-lg border border-[#D8C6D6] px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#241426]">Likes Display</label>
              <input
                type="text"
                value={likes}
                onChange={(e) => setLikes(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-[#D8C6D6] px-3 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#6A1B6D] px-5 text-sm font-semibold text-white hover:bg-[#561359]"
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>Add to Instagram Feed</span>
          </button>
        </form>
      </div>

      <div className="rounded-2xl border border-[#ECE0E9] bg-white p-4 sm:p-6">
        <h3 className="font-display text-2xl font-bold text-[#241426]">
          Published Storefront Gallery ({posts.length})
        </h3>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {posts.map((post) => (
            <div key={post.id} className="overflow-hidden rounded-xl border border-[#ECE0E9] bg-[#FCF8FA]">
              <div className="relative aspect-square bg-white">
                {post.mediaType === 'video' && post.videoUrl ? (
                  <video
                    src={post.videoUrl}
                    poster={post.image}
                    controls
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <img src={post.image} alt={post.caption} className="h-full w-full object-cover" />
                )}
                <span className="absolute left-2 top-2 rounded bg-[#241426]/80 px-2 py-0.5 text-[10px] font-semibold uppercase text-white">
                  {post.mediaType === 'video' ? 'Reel Video' : 'Photo'}
                </span>
              </div>
              <div className="p-3">
                <p className="line-clamp-2 text-xs text-[#241426]">{post.caption}</p>
                <div className="mt-2.5 flex items-center justify-between text-xs text-[#6B576D]">
                  <span>{post.likes} likes</span>
                  <button
                    type="button"
                    onClick={() => handleDeletePost(post.id)}
                    className="inline-flex items-center gap-1 font-semibold text-red-700 hover:underline"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Remove
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
