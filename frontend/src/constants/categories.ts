export type ResourceCategory = "video" | "music" | "image" | "novel";

export interface CategoryMeta {
  key: ResourceCategory;
  label: string;
  extensions: readonly string[];
  acceptAttr: string;
  defaultCoverUrl: string;
}

export const CATEGORY_META_REGISTRY: Record<ResourceCategory, CategoryMeta> = {
  video: {
    key: "video",
    label: "视频区",
    extensions: [".mp4", ".webm"],
    acceptAttr: ".mp4,.webm",
    defaultCoverUrl: "/images/default-covers/video.svg",
  },
  music: {
    key: "music",
    label: "音乐区",
    extensions: [".mp3", ".wav", ".flac", ".ogg"],
    acceptAttr: ".mp3,.wav,.flac,.ogg",
    defaultCoverUrl: "/images/default-covers/music.svg",
  },
  image: {
    key: "image",
    label: "图片区",
    extensions: [".jpg", ".jpeg", ".png", ".webp", ".gif"],
    acceptAttr: ".jpg,.jpeg,.png,.webp,.gif",
    defaultCoverUrl: "/images/default-covers/video.svg",
  },
  novel: {
    key: "novel",
    label: "小说区",
    extensions: [".txt", ".md", ".pdf"],
    acceptAttr: ".txt,.md,.pdf",
    defaultCoverUrl: "/images/default-covers/novel.svg",
  },
};

export const DEFAULT_CATEGORY: ResourceCategory = "video";

export const CATEGORY_LIST: readonly CategoryMeta[] = [
  CATEGORY_META_REGISTRY.video,
  CATEGORY_META_REGISTRY.music,
  CATEGORY_META_REGISTRY.image,
  CATEGORY_META_REGISTRY.novel,
];
