'use client';

import { useState, type FormEvent } from 'react';
import { KeyRound, Loader2, Plus, UserMinus } from 'lucide-react';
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
import { useStudio } from '@/features/studio/studio-provider';
import { PageHeader, formatDate, initials, timeAgo } from '@/features/studio/studio-ui';

export function Team() {
  const studio = useStudio();
  const [inviteOpen, setInviteOpen] = useState(false);

  return (
    <>
      <PageHeader
        title="Team"
        description="Who can use this dashboard. Every admin can do everything, including inviting and removing admins."
        actions={
          <Button variant="brand" onClick={() => setInviteOpen(true)}>
            <Plus /> Invite someone
          </Button>
        }
      />

      <section className="grid gap-3">
        <div>
          <h3 className="font-semibold">People</h3>
          <p className="text-sm text-muted-foreground">
            {studio.team.length} {studio.team.length === 1 ? 'admin' : 'admins'}. Remove someone to take away their access; you can’t remove yourself. Anyone who forgets their password can be sent a reset link.
          </p>
        </div>
        <div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead className="hidden text-right sm:table-cell">Last active</TableHead>
                <TableHead className="w-0 text-right">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {studio.team.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={3} className="h-24 text-center text-muted-foreground">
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
                      <TableCell className="hidden text-right tabular-nums text-muted-foreground sm:table-cell">
                        {person.lastLoginAt ? timeAgo(person.lastLoginAt) : 'Never'}
                      </TableCell>
                      <TableCell className="text-right">
                        {!isYou && (
                          <div className="flex justify-end gap-1">
                            {person.status === 'active' && (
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
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={studio.busy}
                              onClick={() => studio.removeAdmin(person)}
                              aria-label={`Remove ${name} from the team`}
                              title="Remove from the team"
                            >
                              <UserMinus />
                              <span className="hidden whitespace-nowrap md:inline">Remove</span>
                            </Button>
                          </div>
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
                  <TableCell colSpan={4} className="h-24 text-center text-muted-foreground">
                    No invitations waiting.
                  </TableCell>
                </TableRow>
              ) : (
                studio.invitations.map((invitation) => (
                    <TableRow key={invitation.id}>
                      <TableCell className="py-3">
                        <p className="max-w-[160px] truncate font-medium sm:max-w-[240px]">{invitation.email}</p>
                        {invitation.expired && <p className="text-xs text-destructive md:hidden">Expired</p>}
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
                        <div className="flex justify-end gap-1">
                          <Button size="sm" variant="outline" disabled={studio.busy} onClick={() => studio.invite(invitation.email, true)}>
                            Resend
                          </Button>
                          <Button size="sm" variant="ghost" disabled={studio.busy} onClick={() => studio.cancelInvitation(invitation)}>
                            Revoke
                          </Button>
                        </div>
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

  async function submit(event: FormEvent) {
    event.preventDefault();
    const ok = await studio.invite(email.trim());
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
          <DialogDescription>They get an email with a link to set up their account, and can then do everything you can.</DialogDescription>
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
