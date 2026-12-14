import {
  Bell,
  Clapperboard,
  Compass,
  House,
  MessageCircle,
  PlusSquare,
  Search,
  Settings,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
};

export const primaryNav: NavItem[] = [
  { label: "Home", href: "/feed", icon: House },
  { label: "Explore", href: "/explore", icon: Search },
  { label: "Create", href: "/create", icon: PlusSquare },
  { label: "Reels", href: "/reels", icon: Clapperboard },
];

export const secondaryNav: NavItem[] = [
  { label: "Notifications", href: "/notifications", icon: Bell },
  { label: "Messages", href: "/messages", icon: MessageCircle },
  { label: "Settings", href: "/settings", icon: Settings },
  { label: "Explore", href: "/explore", icon: Compass },
];
