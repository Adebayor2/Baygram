"use client";

import EditProfileForm from "@/components/profile/EditProfileForm";
import { PushToggle } from "@/components/pwa/PushToggle";

export default function SettingsPage() {
  return (
    <div className="space-y-6">
      <EditProfileForm />
      <PushToggle />
    </div>
  );
}
