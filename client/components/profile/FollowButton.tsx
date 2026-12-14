"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/components/providers/ToastProvider";
import { Button } from "@/components/ui";
import { graphqlRequest } from "@/lib/graphql/client";
import {
  FollowProfileDocument,
  ProfileByUsernameQuery,
  UnfollowProfileDocument,
  type ProfileFieldsFragment,
} from "@/lib/graphql/generated/graphql";

type Action = "follow" | "unfollow";
type MutationContext = { previous: ProfileByUsernameQuery | undefined };

export function FollowButton({ profile }: { profile: ProfileFieldsFragment }) {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const queryKey = ["profile", profile.username] as const;
  const mutation = useMutation<
    ProfileFieldsFragment,
    Error,
    Action,
    MutationContext
  >({
    mutationFn: async (action) => {
      if (action === "follow") {
        const result = await graphqlRequest(FollowProfileDocument, {
          username: profile.username,
        });
        return result.follow;
      }
      const result = await graphqlRequest(UnfollowProfileDocument, {
        username: profile.username,
      });
      return result.unfollow;
    },
    onMutate: async (action) => {
      await queryClient.cancelQueries({ queryKey });
      const previous =
        queryClient.getQueryData<ProfileByUsernameQuery>(queryKey);
      queryClient.setQueryData<ProfileByUsernameQuery>(queryKey, (current) => {
        if (!current?.profile) return current;
        const oldProfile = current.profile;
        if (action === "follow") {
          const pending = oldProfile.isPrivate;
          return {
            ...current,
            profile: {
              ...oldProfile,
              viewerFollowStatus: pending ? "REQUESTED" : "FOLLOWING",
              followersCount: oldProfile.followersCount + (pending ? 0 : 1),
            },
          };
        }
        const wasFollowing = oldProfile.viewerFollowStatus === "FOLLOWING";
        return {
          ...current,
          profile: {
            ...oldProfile,
            viewerFollowStatus: "NONE",
            followersCount: Math.max(
              0,
              oldProfile.followersCount - (wasFollowing ? 1 : 0),
            ),
          },
        };
      });
      return { previous };
    },
    onError: (_error, _action, context) => {
      if (context?.previous) {
        queryClient.setQueryData(queryKey, context.previous);
      }
      showToast("We couldn’t update this follow. Please try again.");
    },
    onSuccess: (updated) => {
      queryClient.setQueryData<ProfileByUsernameQuery>(queryKey, (current) =>
        current ? { ...current, profile: updated } : current,
      );
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey });
      void queryClient.invalidateQueries({ queryKey: ["me"] });
    },
  });

  const following = profile.viewerFollowStatus === "FOLLOWING";
  const requested = profile.viewerFollowStatus === "REQUESTED";
  const action: Action = following || requested ? "unfollow" : "follow";
  const label = following ? "Following" : requested ? "Requested" : "Follow";

  return (
    <Button
      type="button"
      variant={following || requested ? "secondary" : "primary"}
      loading={mutation.isPending}
      onClick={() => mutation.mutate(action)}
      aria-label={
        following
          ? `Unfollow @${profile.username}`
          : requested
            ? `Cancel follow request to @${profile.username}`
            : `Follow @${profile.username}`
      }
    >
      {label}
    </Button>
  );
}
