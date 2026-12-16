import React, { useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Film,
  Image as ImageIcon,
  Instagram,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import type { CloudinaryFolder, InstagramPost, OfferBanner, SiteContent } from '../../types/store';

interface AdminOffersTabProps {
  siteContent: SiteContent;
  adminToken: string;
  onSaveSiteContent: (patch: Partial<SiteContent>) => Promise<void>;
  onShowToast: (msg: string) => void;
}

export function AdminOffersTab({
  siteContent,
  adminToken,
  onSaveSiteContent,
  onShowToast,
}: AdminOffersTabProps) {
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [linkUrl, setLinkUrl] = useState('/shop');
  const [imageUrl, setImageUrl] = useState('/images/offer-festive-banner.svg');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const banners = siteContent.offerBanners || [];

  const uploadToFolder = async (file: File, folder: CloudinaryFolder) => {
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
        setImageUrl(data.url);
        onShowToast(
          data.storage === 'cloudinary'
            ? 'Uploaded banner to Cloudinary (kartiki-resinart/offers)'
            : 'Uploaded banner image'
        );
      } else {
        onShowToast('Upload failed (max 8 MB image)');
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
      await onSaveSiteContent({ offerBanners: [newBanner, ...banners] });
      setTitle('');
      setSubtitle('');
      setLinkUrl('/shop');
    } finally {
      setSaving(false);
    }
  };

  const toggleBanner = async (id: string) => {
    const updated = banners.map((b) => (b.id === id ? { ...b, active: !b.active } : b));
    await onSaveSiteContent({ offerBanners: updated });
  };

  const deleteBanner = async (id: string) => {
    if (!window.confirm('Remove this above-hero offer banner?')) return;
    await onSaveSiteContent({ offerBanners: banners.filter((b) => b.id !== id) });
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[#ECE0E9] bg-white p-4 sm:p-6">
        <h2 className="font-display text-2xl font-bold text-[#241426]">
          Add Above-Hero Offer Banner
        </h2>
        <p className="mt-1 text-xs text-[#6B576D]">
          Active offer banners display at full-width 16:9 right above the homepage Hero section. Use
          16:9 landscape artwork (e.g., 1920×1080 or 1600×900) so the entire image shows without cropping.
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
                placeholder="e.g. Festive Varmala Preservation Offer — Free Gift Box"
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
              <label className="block text-xs font-semibold text-[#241426]">Short Subtitle (Optional)</label>
              <input
                type="text"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="Limited studio slots this week"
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
                      if (f) uploadToFolder(f, 'offers');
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
            disabled={saving}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#6A1B6D] px-5 text-sm font-semibold text-white hover:bg-[#561359]"
          >
            <Plus className="h-4 w-4" />
            <span>{saving ? 'Publishing...' : 'Publish Offer Banner'}</span>
          </button>
        </form>
      </div>

      <div className="rounded-2xl border border-[#ECE0E9] bg-white p-4 sm:p-6">
        <h3 className="font-display text-2xl font-bold text-[#241426]">
          Configured Offer Banners ({banners.length})
        </h3>
        <div className="mt-4 space-y-4">
          {banners.map((b) => (
            <div
              key={b.id}
              className="overflow-hidden rounded-xl border border-[#ECE0E9] bg-[#FCF8FA]"
            >
              <div className="aspect-video w-full overflow-hidden bg-[#4A154B]">
                <img src={b.imageUrl} alt={b.title} className="h-full w-full object-cover" />
              </div>
              <div className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center">
                <div>
                  <p className="font-semibold text-[#241426]">{b.title}</p>
                  <p className="text-xs text-[#6B576D]">
                    Links to <span className="font-mono">{b.linkUrl}</span> ·{' '}
                    <span className={b.active ? 'font-semibold text-[#1D9E4E]' : 'text-[#7A647C]'}>
                      {b.active ? 'Visible Above Hero' : 'Hidden'}
                    </span>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleBanner(b.id)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#D8C6D6] bg-white px-3 text-xs font-semibold text-[#241426]"
                  >
                    {b.active ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    <span>{b.active ? 'Hide' : 'Activate'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteBanner(b.id)}
                    aria-label={`Delete banner ${b.title}`}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 text-xs font-semibold text-red-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete</span>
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
