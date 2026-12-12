'use client';

import { useState, type FormEvent } from 'react';
import { KeyRound, Loader2, Plus, X } from 'lucide-react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { useStudio } from '@/features/studio/studio-provider';
import { ROLE_DESCRIPTIONS, ROLE_LABELS, type AdminRole } from '@/features/studio/types';
import { PageHeader, formatDate, initials, timeAgo } from '@/features/studio/studio-ui';

const ROLE_ORDER: AdminRole[] = ['admin', 'super_admin'];

export function Team() {
  const studio = useStudio();
  const manage = studio.isSuperAdmin;
  const [inviteOpen, setInviteOpen] = useState(false);

  return (
    <>
      <PageHeader
        title="Team"
        description={
          manage
            ? 'Who can use this dashboard.'
            : 'Who can use this dashboard. Only a super admin can add or remove people.'
        }
        actions={
          manage && (
            <Button variant="brand" onClick={() => setInviteOpen(true)}>
              <Plus /> Invite someone
            </Button>
          )
        }
      />

      <section className="grid gap-3">
        <div>
          <h3 className="font-semibold">People</h3>
          <p className="text-sm text-muted-foreground">
            {studio.team.length} {studio.team.length === 1 ? 'person has' : 'people have'} a role. Remove a role to take away that access. Anyone who forgets their password can be sent a reset link.
          </p>
        </div>
        <div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Roles</TableHead>
                <TableHead className="hidden text-right sm:table-cell">Last active</TableHead>
                <TableHead className="w-0 text-right">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {studio.team.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="h-24 text-center text-muted-foreground">
                    No one yet. Invite your first admin.
                  </TableCell>
                </TableRow>
              ) : (
                studio.team.map((person) => {
                  const name = person.displayName || person.email;
                  const isYou = person.id === studio.member?.id;
                  return (
                    <TableRow key={person.id}>
                      <TableCell className="py-3">
                        <div className="flex items-center gap-3">
                          <Avatar className="size-8">
                            <AvatarFallback className="bg-primary text-xs font-semibold text-primary-foreground">{initials(name)}</AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <p className="truncate font-medium">
                              {name}
                              {isYou && <span className="ml-1.5 font-normal text-muted-foreground">(you)</span>}
                            </p>
                            <p className="truncate text-xs text-muted-foreground">{person.email}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1.5">
                          {person.roles.map((item) => {
                            const removable = manage && !(isYou && item === 'super_admin');
                            return (
                              <span
                                key={item}
                                className={cn('inline-flex h-6 items-center gap-0.5 whitespace-nowrap rounded-md border pl-2 text-xs font-medium', removable ? 'pr-0.5' : 'pr-2')}
                              >
                                {ROLE_LABELS[item]}
                                {removable && (
                                  <button
                                    type="button"
                                    className="grid size-5 place-items-center rounded text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                                    aria-label={`Remove ${ROLE_LABELS[item]} from ${name}`}
                                    title={`Remove ${ROLE_LABELS[item]}`}
                                    disabled={studio.busy}
                                    onClick={() => studio.removeRole(person, item, ROLE_LABELS[item])}
                                  >
                                    <X className="size-3" />
                                  </button>
                                )}
                              </span>
                            );
                          })}
                        </div>
                      </TableCell>
                      <TableCell className="hidden text-right tabular-nums text-muted-foreground sm:table-cell">
                        {person.lastLoginAt ? timeAgo(person.lastLoginAt) : 'Never'}
                      </TableCell>
                      <TableCell className="text-right">
                        {!isYou && person.status === 'active' && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={studio.busy}
                            onClick={() => studio.sendPasswordReset(person)}
                            aria-label={`Send ${name} a password reset link`}
                            title="Email them a link to choose a new password"
                          >
                            <KeyRound />
                            <span className="hidden whitespace-nowrap md:inline">Reset password</span>
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      </section>

      <section className="grid gap-3">
        <div>
          <h3 className="font-semibold">Pending invitations</h3>
          <p className="text-sm text-muted-foreground">Each invitation is a one-time email link that works for 7 days. Resend to send a fresh link.</p>
        </div>
        <div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Email</TableHead>
                <TableHead className="hidden sm:table-cell">Role</TableHead>
                <TableHead className="hidden md:table-cell">Sent</TableHead>
                <TableHead className="hidden md:table-cell">Link</TableHead>
                <TableHead className="text-right">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {studio.invitations.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">
                    No invitations waiting.
                  </TableCell>
                </TableRow>
              ) : (
                studio.invitations.map((invitation) => (
                    <TableRow key={invitation.id}>
                      <TableCell className="py-3">
                        <p className="max-w-[160px] truncate font-medium sm:max-w-[240px]">{invitation.email}</p>
                        <p className="text-xs text-muted-foreground sm:hidden">
                          {ROLE_LABELS[invitation.role]}
                          {invitation.expired ? ', expired' : ''}
                        </p>
                      </TableCell>
                      <TableCell className="hidden sm:table-cell">
                        <span className="inline-flex h-6 items-center rounded-md border px-2 text-xs font-medium">{ROLE_LABELS[invitation.role]}</span>
                      </TableCell>
                      <TableCell className="hidden tabular-nums text-muted-foreground md:table-cell">{timeAgo(invitation.createdAt)}</TableCell>
                      <TableCell className="hidden md:table-cell">
                        {invitation.expired ? (
                          <span className="text-destructive">Expired</span>
                        ) : (
                          <span className="text-muted-foreground">Works until {formatDate(invitation.expiresAt)}</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        {manage && (
                          <div className="flex justify-end gap-1">
                            <Button size="sm" variant="outline" disabled={studio.busy} onClick={() => studio.invite(invitation.email, invitation.role, true)}>
                              Resend
                            </Button>
                            <Button size="sm" variant="ghost" disabled={studio.busy} onClick={() => studio.cancelInvitation(invitation)}>
                              Revoke
                            </Button>
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </section>

      <InviteDialog open={inviteOpen} onOpenChange={setInviteOpen} />
    </>
  );
}

function InviteDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const studio = useStudio();
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<AdminRole>('admin');

  async function submit(event: FormEvent) {
    event.preventDefault();
    const ok = await studio.invite(email.trim(), role);
    if (ok) {
      setEmail('');
      onOpenChange(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold">Invite someone</DialogTitle>
          <DialogDescription>They get an email with a link to set up their account.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-5">
          <div className="grid gap-2">
            <Label htmlFor="invite-email">Email</Label>
            <Input
              id="invite-email"
              type="email"
              autoComplete="off"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="name@church.org"
              className="h-10"
              required
              autoFocus
            />
          </div>
          <fieldset className="grid gap-1">
            <legend className="mb-2 text-sm font-medium">Role</legend>
            {ROLE_ORDER.map((item) => (
              <label
                key={item}
                className={cn(
                  'flex cursor-pointer items-start gap-3 rounded-md px-3 py-2.5 transition-colors',
                  role === item ? 'bg-selected' : 'hover:bg-accent',
                )}
              >
                <input
                  type="radio"
                  name="invite-role"
                  value={item}
                  checked={role === item}
                  onChange={() => setRole(item)}
                  className="mt-1 size-4 accent-[hsl(var(--primary))]"
                />
                <span>
                  <span className="block text-sm font-semibold">{ROLE_LABELS[item]}</span>
                  <span className="block text-[13px] leading-5 text-muted-foreground">{ROLE_DESCRIPTIONS[item]}</span>
                </span>
              </label>
            ))}
          </fieldset>
          <DialogFooter className="gap-2">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={studio.busy}>
              {studio.busy && <Loader2 className="animate-spin" />} Send invitation
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
