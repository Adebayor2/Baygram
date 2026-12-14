"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ChangeEvent } from "react";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { useToast } from "@/components/providers/ToastProvider";
import {
  Avatar,
  Button,
  ErrorState,
  Input,
  Skeleton,
  Textarea,
} from "@/components/ui";
import { graphqlRequest } from "@/lib/graphql/client";
import {
  AvatarUploadSignatureDocument,
  CurrentProfileSettingsDocument,
  RemoveProfileAvatarDocument,
  SetProfileAvatarDocument,
  UpdateProfileFieldsDocument,
  type CurrentMeQuery,
  type CurrentProfileSettingsQuery,
  type ProfileFieldsFragment,
  type UpdateProfileInput,
} from "@/lib/graphql/generated/graphql";
import { uploadToCloudinary } from "@/lib/media/uploadToCloudinary";
import { usernameSchema } from "@/lib/auth/validation";

const editProfileSchema = z.object({
  fullName: z
    .string()
    .trim()
    .max(50, "Full name must be 50 characters or fewer."),
  username: usernameSchema,
  bio: z.string().trim().max(150, "Bio must be 150 characters or fewer."),
  isPrivate: z.boolean(),
});

type EditProfileValues = z.infer<typeof editProfileSchema>;

function updateProfileCache(
  queryClient: ReturnType<typeof useQueryClient>,
  profile: ProfileFieldsFragment,
) {
  queryClient.setQueryData<CurrentMeQuery>(["me"], (current) =>
    current?.me
      ? {
          me: {
            ...current.me,
            username: profile.username,
            fullName: profile.fullName,
            avatarUrl: profile.avatarUrl,
          },
        }
      : current,
  );
  queryClient.setQueryData<CurrentProfileSettingsQuery>(["profile-settings"], {
    me: profile,
  });
  queryClient.setQueryData(["profile", profile.username], { profile });
}

function AvatarEditor({
  profile,
  queryClient,
}: {
  profile: ProfileFieldsFragment;
  queryClient: ReturnType<typeof useQueryClient>;
}) {
  const { showToast } = useToast();
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function upload(file: File) {
    setError("");
    if (!file.type.startsWith("image/")) {
      setError("Choose an image file.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError("Images must be 10 MB or smaller.");
      return;
    }

    setBusy(true);
    setProgress(0);
    try {
      const signatureResult = await graphqlRequest(
        AvatarUploadSignatureDocument,
        { kind: "AVATAR" },
      );
      const publicId = await uploadToCloudinary(
        signatureResult.createUploadSignature,
        file,
        setProgress,
      );
      const result = await graphqlRequest(SetProfileAvatarDocument, {
        publicId,
      });
      updateProfileCache(queryClient, result.setAvatar);
      await queryClient.invalidateQueries({ queryKey: ["me"] });
      showToast("Profile photo updated.");
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "We couldn’t update your profile photo.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setError("");
    setBusy(true);
    try {
      const result = await graphqlRequest(RemoveProfileAvatarDocument);
      updateProfileCache(queryClient, result.removeAvatar);
      await queryClient.invalidateQueries({ queryKey: ["me"] });
      showToast("Profile photo removed.");
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "We couldn’t remove your profile photo.",
      );
    } finally {
      setBusy(false);
    }
  }

  function onFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (file) void upload(file);
  }

  return (
    <section
      aria-labelledby="avatar-heading"
      className="border-b border-line pb-6"
    >
      <h2 id="avatar-heading" className="type-h2">
        Profile photo
      </h2>
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <Avatar
          name={profile.fullName || profile.username}
          src={profile.avatarUrl ?? undefined}
          size={96}
        />
        <div className="flex flex-wrap gap-2">
          <label
            htmlFor="profile-photo"
            className={`inline-flex min-h-11 cursor-pointer items-center justify-center rounded-md bg-ice-200 px-4 text-sm font-semibold text-navy hover:bg-ice-300 ${busy ? "pointer-events-none opacity-50" : ""}`}
          >
            {busy ? "Uploading…" : "Change photo"}
          </label>
          <input
            id="profile-photo"
            type="file"
            accept="image/*"
            aria-label="Profile photo"
            disabled={busy}
            onChange={onFileChange}
            className="sr-only"
          />
          {profile.avatarUrl ? (
            <Button
              type="button"
              variant="ghost"
              disabled={busy}
              onClick={() => void remove()}
            >
              Remove photo
            </Button>
          ) : null}
        </div>
      </div>
      {progress !== null ? (
        <div className="mt-4 max-w-md">
          <div className="flex justify-between text-xs text-ink-muted">
            <span>{busy ? "Uploading profile photo" : "Upload complete"}</span>
            <span>{progress}%</span>
          </div>
          <progress
            aria-label="Profile photo upload progress"
            value={progress}
            max={100}
            className="mt-1 h-2 w-full accent-navy"
          />
        </div>
      ) : null}
      {error ? (
        <p role="alert" className="mt-3 text-sm text-danger">
          {error}
        </p>
      ) : null}
    </section>
  );
}

export default function EditProfileForm() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const profileQuery = useQuery({
    queryKey: ["profile-settings"],
    queryFn: () => graphqlRequest(CurrentProfileSettingsDocument),
  });
  const form = useForm<EditProfileValues>({
    resolver: zodResolver(editProfileSchema),
    mode: "onBlur",
  });
  const bioLength =
    useWatch({ control: form.control, name: "bio" })?.length ?? 0;
  const profile = profileQuery.data?.me;

  useEffect(() => {
    if (!profile) return;
    form.reset({
      fullName: profile.fullName ?? "",
      username: profile.username,
      bio: profile.bio ?? "",
      isPrivate: profile.isPrivate,
    });
  }, [form, profile]);

  const saveProfile = useMutation({
    mutationFn: (input: UpdateProfileInput) =>
      graphqlRequest(UpdateProfileFieldsDocument, { input }),
    onSuccess: async ({ updateProfile }) => {
      updateProfileCache(queryClient, updateProfile);
      await queryClient.invalidateQueries({
        queryKey: ["profile", updateProfile.username],
      });
      showToast("Profile changes saved.");
      if (profile && profile.username !== updateProfile.username) {
        router.replace(`/${updateProfile.username}`);
      }
    },
  });

  if (profileQuery.isPending) {
    return (
      <section
        className="space-y-4"
        aria-label="Loading profile settings"
        aria-busy="true"
      >
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-28 w-full" />
      </section>
    );
  }
  if (profileQuery.isError) {
    return (
      <ErrorState
        title="Couldn’t load your profile settings"
        description={profileQuery.error.message}
        action={
          <Button onClick={() => void profileQuery.refetch()}>Try again</Button>
        }
      />
    );
  }
  if (!profile) {
    return (
      <ErrorState
        title="Finish setting up your account"
        description="Create your profile before editing profile settings."
        action={
          <Button onClick={() => router.replace("/onboarding")}>
            Set up profile
          </Button>
        }
      />
    );
  }

  function submit(values: EditProfileValues) {
    saveProfile.reset();
    const input: UpdateProfileInput = {
      username: values.username,
      fullName: values.fullName || null,
      bio: values.bio || null,
      isPrivate: values.isPrivate,
    };
    saveProfile.mutate(input);
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="type-h1">Edit profile</h1>
        <p className="type-small mt-2 text-ink-muted">
          Update how people see you on BayGram.
        </p>
      </div>

      <div className="space-y-6 rounded-lg border border-line bg-white p-5 shadow-sm sm:p-8">
        <AvatarEditor profile={profile} queryClient={queryClient} />
        <form
          className="space-y-5"
          noValidate
          onSubmit={form.handleSubmit(submit)}
        >
          <fieldset
            disabled={saveProfile.isPending}
            className="space-y-5 disabled:opacity-70"
          >
            <Input
              label="Name"
              autoComplete="name"
              maxLength={50}
              {...form.register("fullName")}
              error={form.formState.errors.fullName?.message}
            />
            <Input
              label="Username"
              autoComplete="username"
              maxLength={20}
              {...form.register("username")}
              error={form.formState.errors.username?.message}
            />
            <Textarea
              label="Bio"
              maxLength={150}
              helper={`${bioLength}/150`}
              {...form.register("bio")}
              error={form.formState.errors.bio?.message}
            />
            <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-md border border-line px-3 py-2">
              <input
                type="checkbox"
                className="size-5 accent-navy"
                {...form.register("isPrivate")}
              />
              <span>
                <span className="block text-sm font-semibold text-navy">
                  Private account
                </span>
                <span className="block text-xs text-ink-muted">
                  Only approved followers can see your posts.
                </span>
              </span>
            </label>
            {saveProfile.isError ? (
              <p role="alert" className="text-sm text-danger">
                {saveProfile.error.message}
              </p>
            ) : null}
            <Button
              type="submit"
              loading={saveProfile.isPending}
              disabled={!form.formState.isDirty}
            >
              Save changes
            </Button>
          </fieldset>
        </form>
      </div>
    </div>
  );
}
