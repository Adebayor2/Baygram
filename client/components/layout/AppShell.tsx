"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Button, ErrorState, Skeleton } from "@/components/ui";
import { useMe } from "@/lib/hooks/useMe";
import { BottomNav } from "./BottomNav";
import { IconRail } from "./IconRail";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";

export function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const me = useMe();
  const profile = me.data?.me;

  useEffect(() => {
    if (me.isSuccess && !profile) router.replace("/onboarding");
  }, [me.isSuccess, profile, router]);

  useEffect(() => {
    const returnToLogin = () => {
      queryClient.clear();
      router.replace("/");
      router.refresh();
    };
    window.addEventListener("baygram:session-expired", returnToLogin);
    return () =>
      window.removeEventListener("baygram:session-expired", returnToLogin);
  }, [queryClient, router]);

  if (me.isPending || !profile) {
    if (me.isError) {
      return (
        <main className="container-page flex min-h-dvh max-w-2xl items-center">
          <ErrorState
            title="We couldn’t load your account"
            description={
              me.error.message || "Check your connection and try again."
            }
            action={
              <Button onClick={() => void me.refetch()}>Try again</Button>
            }
          />
        </main>
      );
    }
    return (
      <main className="container-page min-h-dvh max-w-3xl py-12">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="mt-8 h-56 w-full" />
      </main>
    );
  }

  return (
    <div className="min-h-dvh bg-ice-50">
      <Sidebar profile={profile} />
      <IconRail profile={profile} />
      <div className="min-h-dvh md:pl-[72px] xl:pl-[244px]">
        <TopBar profile={profile} />
        <main className="container-page min-h-[calc(100dvh-56px)] max-w-5xl pb-24 pt-7 md:min-h-[calc(100dvh-64px)] md:pb-10 md:pt-10">
          {children}
        </main>
      </div>
      <BottomNav username={profile.username} avatarUrl={profile.avatarUrl} />
    </div>
  );
}
