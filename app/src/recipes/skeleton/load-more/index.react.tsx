import { Avatar } from "@ariakit/ui/components/avatar.ariakit.react";
import { Button } from "@ariakit/ui/components/button.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import {
  Skeleton,
  SkeletonBox,
  SkeletonCircle,
  SkeletonLine,
} from "@ariakit/ui/components/skeleton.ariakit.react";
import { useEffect, useState } from "react";
import { getPhoto } from "../../photos.ts";

interface PostImage {
  photo: string;
  alt: string;
}

interface Post {
  id: string;
  author: string;
  initials: string;
  time: string;
  text: string;
  image?: PostImage;
}

const allPosts: Post[] = [
  {
    id: "1",
    author: "Priya Raman",
    initials: "PR",
    time: "2m",
    text: "Shipped the new color tokens today. Every surface now adapts to dark mode and to high contrast.",
    image: {
      photo: "1557672172-298e090bd0f1",
      alt: "Swirls of pink, turquoise, and purple paint",
    },
  },
  {
    id: "2",
    author: "Leo Martins",
    initials: "LM",
    time: "18m",
    text: "Hot take: most loading spinners should be skeletons that match the final layout.",
  },
  {
    id: "3",
    author: "Ana Souza",
    initials: "AS",
    time: "1h",
    text: "Working from a cabin with one bar of signal. Every loading state gets a real test this week.",
    image: {
      photo: "1449158743715-0a90ebb6d2d8",
      alt: "A small log cabin between tall pine trees",
    },
  },
  {
    id: "4",
    author: "Kenji Ito",
    initials: "KI",
    time: "3h",
    text: "Weekend project: a tiny synth that runs in the browser with the Web Audio API.",
  },
  {
    id: "5",
    author: "Maya Chen",
    initials: "MC",
    time: "5h",
    text: "Took the long way home after the release. Nothing to review here, only wheat and a sunset.",
    image: {
      photo: "1500382017468-9049fed747ef",
      alt: "The sun setting over a golden wheat field",
    },
  },
  {
    id: "6",
    author: "Omar Haddad",
    initials: "OH",
    time: "8h",
    text: "Pairing session on keyboard navigation for data grids. Arrow keys, Home, End, and Page Up.",
  },
];

const PAGE_SIZE = 2;
const LATENCY = 1200;

interface Page {
  posts?: Post[];
}

export default function Example() {
  const [pages, setPages] = useState<Page[]>([{}]);
  const loading = pages.some((page) => !page.posts);
  const hasMore = pages.length * PAGE_SIZE < allPosts.length;

  // Simulates a request for each page that has no posts yet.
  useEffect(() => {
    const index = pages.findIndex((page) => !page.posts);
    if (index === -1) return;
    const timer = setTimeout(() => {
      const start = index * PAGE_SIZE;
      const posts = allPosts.slice(start, start + PAGE_SIZE);
      setPages((pages) =>
        pages.map((page, i) => (i === index ? { posts } : page)),
      );
    }, LATENCY);
    return () => clearTimeout(timer);
  }, [pages]);

  return (
    <div className="grid w-[30rem] max-w-full gap-4">
      {/* Outside the busy region, because screen readers can skip what changes
          in it. */}
      <p role="status" className="sr-only">
        {loading ? "Loading posts" : ""}
      </p>
      <section aria-label="Feed" aria-busy={loading} className="grid gap-3">
        {pages.map((page, pageIndex) => (
          // Give each page its own Skeleton so loading more posts leaves
          // earlier pages visible.
          <Skeleton
            key={pageIndex}
            loading={!page.posts}
            className={[
              "grid gap-3",
              // Animate new pages from zero height to avoid abrupt shifts below
              // the feed. Clip only where height can animate and leave room for
              // the card rings.
              pageIndex > 0
                ? "[interpolate-size:allow-keywords] max-h-max starting:max-h-0 transition-[max-height] duration-300 motion-reduce:duration-0 supports-[interpolate-size:allow-keywords]:overflow-clip supports-[interpolate-size:allow-keywords]:[overflow-clip-margin:0.25rem]"
                : "",
            ].join(" ")}
          >
            {page.posts
              ? page.posts.map((post) => (
                  <PostCard key={post.id} post={post} hasImage={!!post.image} />
                ))
              : placeholders.map((hasImage, index) => (
                  <PostCard key={index} hasImage={hasImage} />
                ))}
          </Skeleton>
        ))}
      </section>
      {hasMore && (
        <Button
          $lightnessPush
          disabled={loading}
          onClick={() => setPages((pages) => [...pages, {}])}
          className="justify-self-center"
        >
          Load more
        </Button>
      )}
    </div>
  );
}

// Match the image placeholders to each page's mix of posts so the cards keep
// their height when data arrives.
const placeholders = [true, false];

interface PostCardProps {
  post?: Post;
  hasImage: boolean;
}

function PostCard({ post, hasImage }: PostCardProps) {
  return (
    <Frame
      $lighten
      $rounded="xl"
      $border
      $p={4}
      render={<article />}
      className="grid gap-3 shadow-xs"
    >
      <div className="flex items-center gap-3">
        <SkeletonCircle className="size-9 shrink-0">
          <Avatar $layer="brand" $size={9}>
            {post?.initials}
          </Avatar>
        </SkeletonCircle>
        <div className="flex min-w-0 flex-1 items-baseline gap-2 text-sm">
          <SkeletonLine className="w-28">
            <span className="font-medium">{post?.author}</span>
          </SkeletonLine>
          <SkeletonLine className="w-6">
            <span className="ak-ink-70">{post?.time}</span>
          </SkeletonLine>
        </div>
      </div>
      <p>
        <SkeletonLine className="w-full">{post?.text}</SkeletonLine>
        <SkeletonLine className="w-2/3" />
      </p>
      {hasImage && (
        <SkeletonBox $rounded="lg" className="aspect-2/1 w-full">
          {post?.image && (
            <Frame
              $lightnessPush
              $rounded="lg"
              $p="none"
              render={
                <img
                  {...getPhoto(post.image.photo, 448, 224)}
                  alt={post.image.alt}
                />
              }
              className="aspect-2/1 w-full object-cover"
            />
          )}
        </SkeletonBox>
      )}
    </Frame>
  );
}
