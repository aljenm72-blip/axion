"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { headingFont } from "@/lib/fonts";
import Image from "next/image";
import { LogIn, BellIcon, LayoutDashboard, HelpCircle, LogOut, User2 } from "lucide-react";
import { toast } from "react-hot-toast";
import { createClient } from "@/lib/supabase/client";
import type { User } from "@supabase/supabase-js";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

const publicLinks = [
  { href: "/", label: "Home" },
  { href: "/hashcheck", label: "HashCheck" },
  { href: "/account", label: "Account" },
  { href: "/dashboard", label: "Dashboard" },
];

const appLinks = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/account", label: "Account" },
 { href: "/upload", label: "Upload" },
  { href: "/vault", label: "Vault" },
  // { href: "/upload", label: "Upload" },
];

export function Header() {
  const pathname = usePathname();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<User | null>(null);

  const refreshSession = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/session", {
        method: "GET",
        cache: "no-store",
        credentials: "include",
      });

      if (!res.ok) {
        throw new Error("Failed to fetch session");
      }

      const data = await res.json();
      setIsAuthenticated(Boolean(data.authenticated));
      // Session API returns simplified user with id and email
      // onAuthStateChange will update with full User object when available
      if (data.user) {
        // Create minimal user object - onAuthStateChange will provide full User
        setUser({ id: data.user.id, email: data.user.email } as User);
      } else {
        setUser(null);
      }
    } catch (error) {
      setIsAuthenticated(false);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  const getUserInitial = () => {
    if(!user?.email) return "U";
    const emailPart = user.email.split('@')[0];
    return emailPart.charAt(0).toUpperCase();
  }
  // Initialize session and set up auth state listener
  useEffect(() => {
    // Initial session fetch
    refreshSession();

    // Listen for auth state changes from Supabase
    const supabase = createClient();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      // Sync state when auth changes
      setIsAuthenticated(Boolean(session?.user));
      setUser(session?.user ?? null);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [refreshSession]);

  // Refresh session on pathname change
  useEffect(() => {
    refreshSession();
  }, [pathname, refreshSession]);

  // Refresh session when window becomes visible or gains focus
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        refreshSession();
      }
    };

    window.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("focus", refreshSession);

    return () => {
      window.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("focus", refreshSession);
    };
  }, [refreshSession]);

  const navLinks = [
    ...publicLinks,
    ...(isAuthenticated ? appLinks : []),
  ];

  return (
    <header className="sticky top-0 z-50 w-full bg-background/90 shadow-lg shadow-foreground/10 backdrop-blur supports-backdrop-filter:bg-background/70">
      <div className="container mx-auto flex h-20 items-center justify-between px-4">
        <div className="flex items-center gap-3">
      
          <Link
            href="/"
            className={`${headingFont.className} text-2xl font-semibold bg-gradient-to-br from-pink-500 to-blue-500 bg-clip-text text-transparent transition-colors hover:opacity-80`}
          >
            Solid Proof
          </Link>
        </div>
        <div className="flex items-center gap-10">
          <nav className="hidden md:flex items-center gap-10">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="text-sm font-light transition-colors hover:text-foreground/80 text-foreground/70 font-heading"
              >
                {<span className="flex items-center gap-2">{link.label}</span>}
              </Link>
            ))}
          </nav>
        </div>
        <div className="flex items-center justify-center right-0 gap-5">
          <BellIcon
            className="w-6 h-6 text-foreground/70 cursor-pointer"
            onClick={() => {
              toast.success("Notification received");
            }}
          />
          <Link href="/account" className="text-sm text-muted-foreground">
            <span>Hi, Miguel</span>
          </Link>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="relative h-10 w-10 rounded-full p-0">
                <Avatar className="h-10 w-10">
                  <AvatarFallback className="bg-gradient-to-br from-pink-500 to-blue-500 text-white font-semibold">
                    M
                  </AvatarFallback>
                </Avatar>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-56 p-2" align="end" forceMount>
              <DropdownMenuLabel className="font-normal">
                <div className="flex flex-col space-y-1">
                  <p className="text-xs sm:text-[15px] leading-none text-muted-foreground text-center">
                    miguel@solidproof.com
                  </p>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link href="/dashboard" className="cursor-pointer">
                  <LayoutDashboard className="mr-2 h-4 w-4" />
                  <span>Dashboard</span>
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href="/account" className="cursor-pointer">
                  <User2 className="mr-2 h-4 w-4" />
                  <span>Account</span>
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href="/help" className="cursor-pointer">
                  <HelpCircle className="mr-2 h-4 w-4" />
                  <span>Help & Support</span>
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild className="text-red-400 focus:text-red-500">
                <Link href="/logout" className="cursor-pointer">
                  <LogOut className="mr-2 h-4 w-4 text-red-400" />
                  <span>Logout</span>
                </Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}

