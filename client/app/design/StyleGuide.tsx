"use client";

import { useCallback, useState } from "react";
import {
  Bell,
  Bookmark,
  Camera,
  Clapperboard,
  Heart,
  House,
  Image,
  Mail,
  MessageCircle,
  Search,
  Send,
  Settings,
  SquarePlus,
  User,
  Users,
  Video,
} from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import {
  Avatar,
  Badge,
  Button,
  EmptyState,
  ErrorState,
  IconButton,
  Input,
  Modal,
  PasswordInput,
  Segmented,
  Sheet,
  Skeleton,
  Spinner,
  Tabs,
  Textarea,
  Toast,
} from "@/components/ui";

const colors = [
  ["white", "Canvas"],
  ["navy", "Primary text and actions"],
  ["navy-hover", "Button hover"],
  ["navy-pressed", "Button pressed"],
  ["ice-300", "Decorative accent"],
  ["ice-200", "Selected surface"],
  ["ice-100", "Soft surface"],
  ["ice-50", "Page section"],
  ["ink-muted", "Secondary text"],
  ["line", "Borders"],
  ["danger", "Errors"],
  ["danger-soft", "Error surface"],
  ["success", "Success"],
] as const;
const contrastRatios: Record<string, string> = {
  white: "Navy 13.45:1 / white 1.00:1",
  navy: "Navy 1.00:1 / white 13.45:1",
  "navy-hover": "Navy 1.17:1 / white 15.74:1",
  "navy-pressed": "Navy 1.31:1 / white 17.58:1",
  "ice-300": "Navy 8.80:1 / white 1.53:1",
  "ice-200": "Navy 10.98:1 / white 1.23:1",
  "ice-100": "Navy 12.40:1 / white 1.08:1",
  "ice-50": "Navy 12.92:1 / white 1.04:1",
  "ink-muted": "Navy 2.51:1 / white 5.35:1",
  line: "Navy 10.68:1 / white 1.26:1",
  danger: "Navy 2.05:1 / white 6.57:1",
  "danger-soft": "Navy 12.37:1 / white 1.09:1",
  success: "Navy 2.36:1 / white 5.69:1",
};
const icons = [
  [House, "House"],
  [Search, "Search"],
  [SquarePlus, "SquarePlus"],
  [Clapperboard, "Clapperboard"],
  [User, "User"],
  [Heart, "Heart"],
  [MessageCircle, "MessageCircle"],
  [Send, "Send"],
  [Bookmark, "Bookmark"],
  [Bell, "Bell"],
  [Settings, "Settings"],
  [Mail, "Mail"],
  [Camera, "Camera"],
  [Image, "Image"],
  [Video, "Video"],
  [Users, "Users"],
] as const;

export default function StyleGuide() {
  const [mode, setMode] = useState("Log in");
  const [activeTab, setActiveTab] = useState("Posts");
  const [modalOpen, setModalOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [toastOpen, setToastOpen] = useState(false);
  const closeToast = useCallback(() => setToastOpen(false), []);
  return (
    <main className="container-page section-space space-y-12">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-6">
        <div>
          <p className="type-caption text-ink-muted">
            BayGram design foundations
          </p>
          <h1 className="type-display mt-2">Style guide</h1>
          <p className="type-body mt-2 max-w-xl text-ink-muted">
            A single, accessible design language for every screen.
          </p>
        </div>
        <Logo />
      </header>

      <section aria-labelledby="colors-heading">
        <h2 id="colors-heading" className="type-h2">
          Color tokens
        </h2>
        <p className="type-small mt-1 text-ink-muted">
          Contrast ratios are measured against each swatch for navy and white
          text.
        </p>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {colors.map(([token, purpose]) => (
            <article
              key={token}
              className="overflow-hidden rounded-lg border border-line bg-white"
            >
              <div
                className="h-14"
                role="img"
                style={{ backgroundColor: `var(--color-${token})` }}
                aria-label={`${token} color swatch`}
              />
              <div className="p-3">
                <h3 className="type-small">{token}</h3>
                <p className="type-caption mt-1 text-ink-muted">{purpose}</p>
                <p className="type-caption mt-1 text-navy">
                  {contrastRatios[token]}
                </p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="type-heading">
        <h2 id="type-heading" className="type-h2">
          Type scale
        </h2>
        <div className="mt-4 space-y-4 rounded-lg border border-line p-5">
          <p className="type-display">Display · Share moments. Stay close.</p>
          <p className="type-h1">Heading 1 · Page title</p>
          <p className="type-h2">Heading 2 · Section title</p>
          <p className="type-h3">Heading 3 · Card title</p>
          <p className="type-body">
            Body · Photos, stories, and conversations with the people who
            matter.
          </p>
          <p className="type-small">
            Small · Supporting information and helper text
          </p>
          <p className="type-caption text-ink-muted">
            Caption · Timestamp and metadata
          </p>
          <p className="text-[15px] font-semibold">Button · Primary action</p>
        </div>
      </section>

      <section aria-labelledby="icons-heading">
        <h2 id="icons-heading" className="type-h2">
          Icon set
        </h2>
        <ul className="mt-4 grid grid-cols-4 gap-3 sm:grid-cols-8">
          {icons.map(([Icon, name]) => (
            <li
              key={name}
              className="flex flex-col items-center gap-2 rounded-md bg-ice-50 p-3"
            >
              <Icon size={24} strokeWidth={1.75} aria-hidden="true" />
              <span className="type-caption text-center text-ink-muted">
                {name}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="buttons-heading">
        <h2 id="buttons-heading" className="type-h2">
          Buttons
        </h2>
        <div className="mt-4 space-y-5 rounded-lg border border-line p-5">
          <div className="flex flex-wrap items-center gap-3">
            {(["primary", "secondary", "ghost", "danger"] as const).map(
              (variant) => (
                <Button key={variant} variant={variant}>
                  {variant[0].toUpperCase() + variant.slice(1)}
                </Button>
              ),
            )}
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <Button size="sm">Small · 36</Button>
            <Button size="md">Medium · 44</Button>
            <Button size="lg">Large · 52</Button>
            <Button loading>Loading</Button>
            <Button disabled>Disabled</Button>
          </div>
          <Button fullWidth>Full width</Button>
          <IconButton label="Notifications">
            <Bell size={20} />
          </IconButton>
        </div>
      </section>

      <section aria-labelledby="fields-heading">
        <h2 id="fields-heading" className="type-h2">
          Fields
        </h2>
        <div className="mt-4 grid gap-5 rounded-lg border border-line p-5 md:grid-cols-2">
          <Input
            label="Email address"
            type="email"
            placeholder="you@example.com"
            helper="We’ll only use this to sign you in."
          />
          <Input
            label="Username"
            defaultValue="baygram"
            error="That username is already taken."
          />
          <PasswordInput
            label="Password"
            placeholder="Enter a password"
            helper="At least 8 characters."
          />
          <Textarea
            label="Bio"
            placeholder="Write a short introduction"
            helper="Up to 150 characters."
          />
          <Input label="Disabled field" defaultValue="Not editable" disabled />
        </div>
      </section>

      <section aria-labelledby="navigation-heading">
        <h2 id="navigation-heading" className="type-h2">
          Navigation controls
        </h2>
        <div className="mt-4 grid gap-5 rounded-lg border border-line p-5 md:grid-cols-2">
          <div>
            <p className="type-small mb-2">
              Segmented control · try arrow keys
            </p>
            <Segmented
              options={["Log in", "Create account"]}
              value={mode}
              onChange={setMode}
              label="Authentication mode"
            />
            <div role="tabpanel" className="type-small mt-3 text-ink-muted">
              Selected: {mode}
            </div>
          </div>
          <div>
            <p className="type-small mb-2">Underline tabs</p>
            <Tabs
              tabs={["Posts", "Saved", "Tagged"]}
              value={activeTab}
              onChange={setActiveTab}
              label="Profile content"
            />
            <div role="tabpanel" className="type-small mt-3 text-ink-muted">
              Selected: {activeTab}
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="avatars-heading">
        <h2 id="avatars-heading" className="type-h2">
          Avatars and badges
        </h2>
        <div className="mt-4 flex flex-wrap items-end gap-5 rounded-lg border border-line p-5">
          {([24, 32, 40, 56, 96] as const).map((size) => (
            <div key={size} className="flex flex-col items-center gap-2">
              <Avatar name="Ada Lovelace" size={size} />
              <span className="type-caption text-ink-muted">{size}px</span>
            </div>
          ))}
          <Avatar name="Sam Rivera" size={56} storyRing />
          <Avatar name="Image avatar" size={56} src="/icons/icon-192.png" />
          <Badge count={7} />
          <Badge count={124} />
          <Badge>New</Badge>
        </div>
      </section>

      <section aria-labelledby="feedback-heading">
        <h2 id="feedback-heading" className="type-h2">
          Feedback and states
        </h2>
        <div className="mt-4 grid gap-4 rounded-lg border border-line p-5 md:grid-cols-2">
          <div className="space-y-3">
            <p className="type-small">Skeletons</p>
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-28 w-full" />
            <Spinner />
            <EmptyState
              title="Nothing here yet"
              description="Follow people to see their latest posts."
              action={<Button size="sm">Explore people</Button>}
            />
            <ErrorState
              title="Could not load this page"
              description="Check your connection and try again."
              action={
                <Button size="sm" variant="secondary">
                  Try again
                </Button>
              }
            />
          </div>
          <div className="flex flex-col items-start gap-3">
            <Button onClick={() => setToastOpen(true)}>Show toast</Button>
            <Button variant="secondary" onClick={() => setSheetOpen(true)}>
              Open sheet
            </Button>
            <Button variant="secondary" onClick={() => setModalOpen(true)}>
              Open modal
            </Button>
            <div className="mt-4 flex gap-2">
              <Skeleton className="size-12 rounded-full" />
              <div className="space-y-2">
                <Skeleton className="h-3 w-40" />
                <Skeleton className="h-3 w-28" />
              </div>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-line pt-5">
        <p className="type-caption text-ink-muted">
          Reduced motion, keyboard focus, and 44px touch targets are built into
          the UI kit.
        </p>
      </footer>
      <Sheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title="Mobile sheet"
      >
        <p className="type-body">
          Sheets rise from the bottom on small screens and keep keyboard focus
          inside.
        </p>
        <Button className="mt-5" onClick={() => setSheetOpen(false)}>
          Close sheet
        </Button>
      </Sheet>
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Dialog example"
      >
        <p className="type-body">
          Modals are centered on larger screens and trap focus until closed.
        </p>
        <Button className="mt-5" onClick={() => setModalOpen(false)}>
          Done
        </Button>
      </Modal>
      <Toast
        message="Your settings were saved."
        open={toastOpen}
        onDismiss={closeToast}
      />
    </main>
  );
}
