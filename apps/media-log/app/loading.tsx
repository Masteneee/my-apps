// Next.js shows this file instantly while a page's server part is still
// working (for example a title page waiting for TMDB). Without it, the old
// page just sits there and the click feels broken.
import { Loading, SkeletonPosterGrid } from "@/components/Skeleton";

export default function LoadingPage() {
  return (
    <Loading>
      <SkeletonPosterGrid />
    </Loading>
  );
}
