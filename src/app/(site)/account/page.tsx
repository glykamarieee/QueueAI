import type { Metadata } from "next"
import { deleteAccount, saveProfile } from "@/app/actions/account"
import { PasswordForm } from "@/components/auth-forms"
import { ActionForm } from "@/components/client"
import { DeviceAlerts } from "@/components/device-alerts"
import { ButtonLink, Check, Field, Heading, Input, Panel, Select } from "@/components/ui"
import { getProfile, requireUser } from "@/lib/auth"
import { COUNTRIES } from "@/lib/countries"
export const metadata: Metadata = { title: "Account" }
export default async function Account() {
  const user = await requireUser("/account")
  const p = (await getProfile())!
  return <div className="max-w-2xl"><Heading title="Account">{user.email}</Heading><div className="space-y-6">
    <Panel><h2 className="mb-4 text-xl">Profile and notifications</h2><ActionForm action={saveProfile} submit="Save changes">
      <div className="grid gap-4 sm:grid-cols-2"><Field label="First Name"><Input name="first_name" defaultValue={p.first_name ?? p.full_name ?? ""} autoComplete="given-name" required maxLength={60} /></Field><Field label="Last Name"><Input name="last_name" defaultValue={p.last_name ?? ""} autoComplete="family-name" required maxLength={60} /></Field>
        <Field label="Contact number (optional)"><Input name="phone" type="tel" defaultValue={p.phone ?? ""} autoComplete="tel" maxLength={30} /></Field><Field label="Country (optional)"><Select name="country" defaultValue={p.country ?? ""}><option value="">Not set</option>{COUNTRIES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field></div>
      <fieldset><legend className="font-semibold">Notify me about</legend><Check name="notify_in_app" defaultChecked={p.notify_in_app} label="My turn and my ticket" hint="When you are called, miss your turn, are moved, or finish." /><Check name="notify_near" defaultChecked={p.notify_near} label="Almost my turn" hint="When only a few people are ahead of you. Each place sets the number." /><Check name="notify_appointments" defaultChecked={p.notify_appointments} label="Appointments" hint="A reminder the day before, and any change the branch makes." /></fieldset></ActionForm></Panel>
    <DeviceAlerts />
    <Panel><h2 className="text-xl">Priority lane</h2><p className="mb-4 mt-2 text-soft">Ask an organization to confirm that you can use its priority lane.</p><ButtonLink href="/customer/priority" variant="secondary">Priority requests</ButtonLink></Panel>
    <Panel><h2 className="mb-1 text-xl">Password</h2><p className="mb-4 text-soft">Changing it signs out your other devices.</p><PasswordForm /></Panel>
    <Panel><h2 className="text-xl">Getting started</h2><p className="mb-4 mt-2 text-soft">See the short introduction again, or replay the guide from the menu.</p><ButtonLink href="/welcome?again=1&next=/account" variant="secondary">Watch the introduction</ButtonLink></Panel>
    <Panel><h2 className="text-xl">Delete account</h2><p className="mb-4 mt-2 text-soft">Removes your sign-in, name, notifications, saved places, appointments, priority requests and proof documents. Past tickets stay in the branch&apos;s statistics without your name. This cannot be undone.</p>
      <ActionForm action={deleteAccount} submit="Delete my account" variant="danger"><Field label="Type DELETE to confirm"><Input name="confirm" autoComplete="off" required /></Field></ActionForm></Panel></div></div>
}
