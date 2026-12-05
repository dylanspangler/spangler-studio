import { loadAvailability } from "@/lib/calendar";
import { loadProfile } from "@/lib/profile";
import { googleCalendarAuthorized } from "@/lib/calendar";
import { loadReferrals } from "@/lib/wedding-dates";
import { loadReviewLinks } from "@/lib/reviews";

export const dynamic = "force-dynamic";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const ZONES = ["America/New_York", "America/Chicago", "America/Denver", "America/Los_Angeles"];

export default async function PreferencesPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const query = await searchParams;
  const profile = await loadProfile();
  const hours = await loadAvailability();
  const referrals = await loadReferrals();
  const reviewLinks = await loadReviewLinks();
  const calendarOn = googleCalendarAuthorized();
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <div>
        <h1 className="font-heading text-3xl">Preferences</h1>
        <p className="text-sm text-muted-foreground">Studio details, booking hours, and the signature added to replies.</p>
      </div>
      {query.saved ? <p className="rounded-md border bg-card px-3 py-2 text-sm">Saved.</p> : null}
      {query.error ? <p className="rounded-md border border-destructive px-3 py-2 text-sm text-destructive">{query.error}</p> : null}
      <form
        className="flex flex-col gap-4 rounded-xl border bg-card p-4"
        action={async (formData) => {
          "use server";
          const { redirect } = await import("next/navigation");
          const { saveProfile } = await import("@/lib/profile");
          try {
            await saveProfile(formData);
          } catch (error) {
            const message = error instanceof Error ? error.message : "Could not save.";
            redirect(`/admin/preferences?error=${encodeURIComponent(message)}`);
          }
          redirect("/admin/preferences?saved=1");
        }}
      >
        <label className="flex flex-col gap-1 text-sm">
          Business name
          <input name="businessName" defaultValue={profile.businessName} className="h-10 rounded-md border px-2" />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm">
            Email
            <input name="email" type="email" defaultValue={profile.email} className="h-10 rounded-md border px-2" />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Phone
            <input name="phone" defaultValue={profile.phone} className="h-10 rounded-md border px-2" />
          </label>
        </div>
        <label className="flex flex-col gap-1 text-sm">
          Logo
          <input name="logo" type="file" accept="image/png,image/jpeg,image/webp" className="text-sm" />
        </label>
        {profile.logoUrl ? (
          // Uploaded logo path is dynamic, so it is a plain image rather than the optimizer.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={profile.logoUrl} alt="Studio logo" className="h-16 w-auto" />
        ) : <p className="text-xs text-muted-foreground">No logo uploaded yet.</p>}
        <label className="flex flex-col gap-1 text-sm">
          Timezone
          <select name="timezone" defaultValue={profile.timezone} className="h-10 rounded-md border bg-background px-2">
            {ZONES.map((zone) => <option key={zone}>{zone}</option>)}
          </select>
        </label>
        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm font-medium">Booking defaults</legend>
          <div className="flex flex-wrap gap-2">
            {DAYS.map((day) => (
              <label key={day} className="flex items-center gap-1 rounded-md border px-2 py-2 text-sm">
                <input type="checkbox" name="weekdays" value={day} defaultChecked={hours.weekdays.includes(day)} />
                {day}
              </label>
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm">Start<input name="dayStart" defaultValue={hours.dayStart} className="mt-1 h-10 w-full rounded-md border px-2" /></label>
            <label className="text-sm">End<input name="dayEnd" defaultValue={hours.dayEnd} className="mt-1 h-10 w-full rounded-md border px-2" /></label>
            <label className="text-sm">Notice, hours<input name="minNoticeHours" type="number" defaultValue={hours.minNoticeHours} className="mt-1 h-10 w-full rounded-md border px-2" /></label>
            <label className="text-sm">Days ahead<input name="horizonDays" type="number" defaultValue={hours.horizonDays} className="mt-1 h-10 w-full rounded-md border px-2" /></label>
          </div>
        </fieldset>
        <label className="flex flex-col gap-1 text-sm">
          Email signature
          <textarea name="emailSignature" rows={4} defaultValue={profile.emailSignature} className="rounded-md border px-2 py-2" />
        </label>
        <fieldset className="flex flex-col gap-2 border-t pt-4">
          <legend className="text-sm font-medium">Change password</legend>
          <p className="text-xs text-muted-foreground">Leave these blank to keep the current password.</p>
          <input name="currentPassword" type="password" autoComplete="current-password" placeholder="Current password" className="h-10 rounded-md border px-2" />
          <input name="newPassword" type="password" autoComplete="new-password" placeholder="New password" className="h-10 rounded-md border px-2" />
          <input name="confirmPassword" type="password" autoComplete="new-password" placeholder="Confirm new password" className="h-10 rounded-md border px-2" />
        </fieldset>
        <button className="h-10 rounded-md bg-primary px-4 text-sm text-primary-foreground">Save preferences</button>
      </form>
      <form
        id="reviews"
        className="flex flex-col gap-4 rounded-xl border bg-card p-4"
        action={async (formData) => {
          "use server";
          const { redirect } = await import("next/navigation");
          const { isAdmin } = await import("@/lib/auth");
          const { saveReviewLinks } = await import("@/lib/reviews");
          if (!(await isAdmin())) redirect("/admin/login");
          await saveReviewLinks({ wedding: String(formData.get("weddingReview") ?? ""), media: String(formData.get("mediaReview") ?? "") });
          redirect("/admin/preferences?saved=1#reviews");
        }}
      >
        <div>
          <h2 className="font-medium">Google review links</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Delivery pages show a &quot;Leave a Google review&quot; button, and the After delivery email uses the same link. Weddings go to DS Wedding Films; business and real estate go to Spangler Media. In Google Business Profile, choose &quot;Ask for reviews&quot; and copy the link.
          </p>
        </div>
        <label className="flex flex-col gap-1 text-sm">DS Wedding Films review link<input name="weddingReview" type="url" defaultValue={reviewLinks.wedding} placeholder="https://g.page/r/…/review" className="h-10 rounded-md border px-2" /></label>
        <label className="flex flex-col gap-1 text-sm">Spangler Media review link<input name="mediaReview" type="url" defaultValue={reviewLinks.media} placeholder="https://g.page/r/…/review" className="h-10 rounded-md border px-2" /></label>
        <button className="h-10 rounded-md bg-primary px-4 text-sm text-primary-foreground">Save review links</button>
      </form>
      <form
        id="referrals"
        className="flex flex-col gap-4 rounded-xl border bg-card p-4"
        action={async (formData) => {
          "use server";
          const { redirect } = await import("next/navigation");
          const { isAdmin } = await import("@/lib/auth");
          const { saveReferrals } = await import("@/lib/wedding-dates");
          if (!(await isAdmin())) redirect("/admin/login");
          const text = (name: string) => String(formData.get(name) ?? "");
          await saveReferrals([0, 1].map((index) => ({ name: text(`name${index}`), website: text(`website${index}`), discount: text(`discount${index}`) })));
          redirect("/admin/preferences?saved=1#referrals");
        }}
      >
        <div>
          <h2 className="font-medium">Booked wedding dates</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            When a couple picks a date that is busy on your VMD calendar, or that already has a signed wedding, the inquiry form says you are booked and shows these two videographers instead. Couples only ever see &quot;open&quot; or &quot;booked&quot;, never your events.
          </p>
          <p className={`mt-2 text-sm ${calendarOn ? "text-[var(--studio-success)]" : "text-[var(--studio-warning)]"}`}>
            {calendarOn ? "Google Calendar is connected. Busy events on VMD block a date; holds and notes set to Free do not." : "Google Calendar is not connected yet, so only weddings signed in the studio block a date."}
          </p>
        </div>
        {[0, 1].map((index) => (
          <fieldset key={index} className="grid gap-3 rounded-lg border p-3 sm:grid-cols-3">
            <legend className="px-1 text-sm font-medium">Referral {index + 1}</legend>
            <label className="flex flex-col gap-1 text-sm">Videographer<input name={`name${index}`} defaultValue={referrals[index]?.name ?? ""} placeholder="Business name" className="h-10 rounded-md border px-2" /></label>
            <label className="flex flex-col gap-1 text-sm">Website<input name={`website${index}`} defaultValue={referrals[index]?.website ?? ""} placeholder="theirsite.com" className="h-10 rounded-md border px-2" /></label>
            <label className="flex flex-col gap-1 text-sm">Discount<input name={`discount${index}`} defaultValue={referrals[index]?.discount ?? ""} placeholder="10% or $250" className="h-10 rounded-md border px-2" /></label>
          </fieldset>
        ))}
        <button className="h-10 rounded-md bg-primary px-4 text-sm text-primary-foreground">Save referrals</button>
      </form>
    </div>
  );
}
