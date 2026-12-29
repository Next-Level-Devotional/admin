'use client';

import Image from 'next/image';
import { useEffect, useState, type ReactNode } from 'react';
import { useTheme } from 'next-themes';
import {
  CalendarDays,
  PanelLeftClose,
  ReceiptText,
  PenLine,
  Smartphone,
  EllipsisVertical,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  Monitor,
  Moon,
  Search,
  Sun,
  UserRound,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from '@/components/ui/command';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Separator } from '@/components/ui/separator';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from '@/components/ui/sidebar';
import { useStudio } from '@/features/studio/studio-provider';
import type { View } from '@/features/studio/types';
import { initials } from '@/features/studio/studio-ui';
import { dateLabel, monthOf, todayKey } from '@/lib/plan-dates';

type NavItem = { view: View; label: string; icon: LucideIcon; count?: number };

export function useNavItems(): NavItem[] {
  return [
    { view: 'overview', label: 'Overview', icon: LayoutDashboard },
    { view: 'plan', label: 'Plan', icon: CalendarDays },
    { view: 'members', label: 'Members', icon: UserRound },
    { view: 'payments', label: 'Payments', icon: ReceiptText },
    { view: 'team', label: 'Team', icon: Users },
    { view: 'app-version', label: 'App version', icon: Smartphone },
  ];
}

const TITLES: Record<View, string> = {
  overview: 'Overview',
  plan: 'Plan',
  members: 'Members',
  payments: 'Payments',
  team: 'Team',
  'app-version': 'App version',
};

/** The admin frame: a sunken sidebar and a white page panel with breadcrumbs. */
export function Shell({ children }: { children: ReactNode }) {
  const studio = useStudio();
  const [paletteOpen, setPaletteOpen] = useState(false);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setPaletteOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const NavIcon = NAV_ICONS[studio.view];

  return (
    <SidebarProvider>
      <AppSidebar onSearch={() => setPaletteOpen(true)} />
      <SidebarInset className="md:peer-data-[variant=inset]:border md:peer-data-[variant=inset]:shadow-[0_1px_3px_rgb(16_24_40/0.06)] dark:md:peer-data-[variant=inset]:shadow-none">
        <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b bg-background/95 backdrop-blur md:rounded-t-xl">
          <div className="flex w-full min-w-0 items-center gap-1 px-4 lg:gap-2 lg:px-8">
            <HeaderTrigger />
            <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-sm">
              <span className="flex shrink-0 items-center gap-2 px-1.5 py-1 font-medium">
                <NavIcon className="size-4 text-muted-foreground" />
                {TITLES[studio.view]}
              </span>
            </nav>
            <div className="ml-auto flex items-center gap-1">
              <Button variant="ghost" size="sm" className="hidden text-muted-foreground hover:text-foreground sm:inline-flex" asChild>
                <a href="/templates/devotional-days-example.csv" download>
                  <FileSpreadsheet /> Template
                </a>
              </Button>
              <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-foreground" onClick={() => setPaletteOpen(true)}>
                <Search /> <span className="hidden sm:inline">Search</span>
              </Button>
            </div>
          </div>
        </header>
        <div className="@container/main mx-auto flex w-full max-w-[1240px] flex-1 flex-col gap-6 px-4 py-6 md:gap-8 lg:px-10 lg:py-10">{children}</div>
      </SidebarInset>
      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
    </SidebarProvider>
  );
}

/** Opens the sidebar on phones, and brings it back on desktop once hidden. */
function HeaderTrigger() {
  const { state, isMobile } = useSidebar();
  if (!isMobile && state === 'expanded') return null;
  return (
    <>
      <SidebarTrigger className="-ml-1" />
      <Separator orientation="vertical" className="mx-1.5 h-4" />
    </>
  );
}

const NAV_ICONS: Record<View, LucideIcon> = {
  overview: LayoutDashboard,
  plan: CalendarDays,
  members: UserRound,
  payments: ReceiptText,
  team: Users,
  'app-version': Smartphone,
};

/** Active item: a white raised pill, as if lifted off the sidebar. */
const ITEM =
  'h-9 gap-3 rounded-lg px-2.5 text-[14px] font-medium text-sidebar-foreground/80 hover:bg-black/[0.04] dark:hover:bg-white/[0.05] [&>svg]:size-[18px] [&>svg]:text-muted-foreground data-[active=true]:raised data-[active=true]:bg-white data-[active=true]:text-foreground data-[active=true]:[&>svg]:text-foreground';

function AppSidebar({ onSearch }: { onSearch: () => void }) {
  const studio = useStudio();
  const nav = useNavItems();
  const { isMobile, setOpenMobile, toggleSidebar } = useSidebar();
  const name = studio.member?.displayName || studio.member?.email || '';
  const close = () => isMobile && setOpenMobile(false);
  const go = (view: View) => {
    studio.setView(view);
    close();
  };
  const today = todayKey();
  const thisMonth = studio.months.find((month) => month.month === monthOf(today));
  // Today's devotion, if the open month is this one and today is still empty.
  const todayMissing = studio.plan?.month === monthOf(today) && !studio.plan.days.some((day) => day.date === today);
  const counts: Partial<Record<View, string>> = {
    team: studio.team.length ? String(studio.team.length) : undefined,
  };

  return (
    <Sidebar variant="inset" collapsible="offcanvas">
      <SidebarHeader className="gap-4 px-3 pt-4">
        <div className="flex items-center justify-between px-1.5">
          <button onClick={() => go('overview')} className="flex items-center gap-2.5">
            <Image src="/brand/nld-icon-mark.svg" alt="" width={28} height={28} className="rounded-[7px]" />
            <span className="font-display text-[17px] font-extrabold tracking-[-0.02em]">NDL Admin</span>
          </button>
          <Button variant="ghost" size="icon" className="hidden size-8 text-muted-foreground md:inline-flex" onClick={toggleSidebar} aria-label="Hide sidebar">
            <PanelLeftClose />
          </Button>
        </div>
        <button onClick={onSearch} className="raised flex h-9 items-center gap-2 rounded-lg px-2.5 text-sm text-muted-foreground transition-colors hover:text-foreground">
          <Search className="size-4" />
          Search…
          <kbd className="ml-auto rounded-md border bg-muted px-1.5 font-sans text-[11px] font-medium">⌘K</kbd>
        </button>
      </SidebarHeader>

      <SidebarContent className="px-1">
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu className="gap-1">
              {nav.map((item) => (
                <SidebarMenuItem key={item.view}>
                  <SidebarMenuButton isActive={studio.view === item.view} onClick={() => go(item.view)} tooltip={item.label} className={ITEM}>
                    <item.icon />
                    <span>{item.label}</span>
                  </SidebarMenuButton>
                  {item.count ? (
                    <SidebarMenuBadge className="top-2 grid h-5 min-w-5 place-items-center rounded-full bg-coral px-1.5 text-[11px] font-semibold text-white peer-hover/menu-button:text-white peer-data-[active=true]/menu-button:text-white">
                      {item.count}
                    </SidebarMenuBadge>
                  ) : counts[item.view] ? (
                    <SidebarMenuBadge className="top-2 text-[13px] font-normal tabular-nums text-muted-foreground peer-data-[active=true]/menu-button:text-muted-foreground">
                      {counts[item.view]}
                    </SidebarMenuBadge>
                  ) : null}
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

      </SidebarContent>

      <SidebarFooter className="gap-3 px-3 pb-4">
        {todayMissing && (
          <div className="raised rounded-xl p-3.5">
            <p className="text-sm font-semibold">Today is empty</p>
            <p className="mt-0.5 text-[13px] text-muted-foreground">
              {dateLabel(today)} has no devotion yet{thisMonth ? `; ${thisMonth.written} written this month.` : '.'}
            </p>
            <Button
              variant="outline"
              size="sm"
              className="mt-3 w-full"
              onClick={() => {
                studio.openDay(today);
                close();
              }}
            >
              <PenLine /> Write today
            </Button>
          </div>
        )}
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton size="lg" className="rounded-lg hover:bg-black/[0.04] data-[state=open]:bg-black/[0.04] dark:hover:bg-white/[0.05] dark:data-[state=open]:bg-white/[0.05]">
                  <Avatar className="size-8 rounded-full">
                    <AvatarFallback className="rounded-full bg-primary text-xs font-semibold text-primary-foreground">{initials(name)}</AvatarFallback>
                  </Avatar>
                  <div className="grid flex-1 text-left text-sm leading-tight">
                    <span className="truncate font-medium">{studio.member?.displayName || 'Admin'}</span>
                    <span className="truncate text-xs text-muted-foreground">Admin</span>
                  </div>
                  <EllipsisVertical className="ml-auto size-4 text-muted-foreground" />
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="min-w-56 rounded-lg" side={isMobile ? 'bottom' : 'right'} align="end" sideOffset={4}>
                <DropdownMenuLabel className="font-normal">
                  <p className="font-medium">{studio.member?.displayName}</p>
                  <p className="truncate text-xs text-muted-foreground">{studio.member?.email}</p>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <ThemeChoice />
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => void studio.signOut()}>
                  <LogOut /> Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}

const THEMES = [
  { value: 'system', label: 'Same as device', icon: Monitor },
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
] as const;

/** Light, dark, or the device's own setting (the default). Saved in this browser. */
function ThemeChoice() {
  const { theme, setTheme } = useTheme();
  return (
    <>
      <DropdownMenuLabel className="text-xs font-medium text-muted-foreground">Appearance</DropdownMenuLabel>
      <DropdownMenuRadioGroup value={theme ?? 'system'} onValueChange={setTheme}>
        {THEMES.map((option) => (
          <DropdownMenuRadioItem key={option.value} value={option.value} className="gap-2" onSelect={(event) => event.preventDefault()}>
            <option.icon className="size-4 text-muted-foreground" /> {option.label}
          </DropdownMenuRadioItem>
        ))}
      </DropdownMenuRadioGroup>
    </>
  );
}

function CommandPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const studio = useStudio();
  const nav = useNavItems();
  const go = (action: () => void) => {
    onOpenChange(false);
    action();
  };
  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput placeholder="Search pages, months and actions" />
      <CommandList>
        <CommandEmpty>Nothing found.</CommandEmpty>
        <CommandGroup heading="Go to">
          {nav.map((item) => (
            <CommandItem key={item.view} onSelect={() => go(() => studio.setView(item.view))}>
              <item.icon /> {item.label}
            </CommandItem>
          ))}
        </CommandGroup>
        {studio.months.length > 0 && (
          <CommandGroup heading="Months">
            {studio.months.map((month) => (
              <CommandItem key={month.month} value={`month ${month.title}`} onSelect={() => go(() => {
                studio.setView('plan');
                studio.setPlanMonth(month.month);
              })}>
                <CalendarDays />
                {month.title}
                <span className="ml-auto text-xs text-muted-foreground">{month.written} written</span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        <CommandSeparator />
        <CommandGroup heading="Actions">
          <CommandItem onSelect={() => go(() => studio.openDay(todayKey()))}>
            <PenLine /> Write today’s devotion
          </CommandItem>
          <CommandItem onSelect={() => go(() => studio.setView('team'))}>
            <Users /> Invite someone
          </CommandItem>
          <CommandItem onSelect={() => go(() => void studio.signOut())}>
            <LogOut /> Sign out
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
