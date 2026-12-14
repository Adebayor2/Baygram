"use client";

import { useParams } from "next/navigation";
import { PostDetailContent } from "@/components/posts/PostDetailContent";

export default function PostPage() {
  const params = useParams<{ postId: string }>();
  return <PostDetailContent postId={params.postId} />;
}
