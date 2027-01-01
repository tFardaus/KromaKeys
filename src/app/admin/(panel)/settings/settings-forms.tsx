"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ArrowDown, ArrowUp, Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { saveDeliveryZones, saveStoreSettings } from "@/actions/admin/settings";
import { Field, fieldAria } from "@/components/admin/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { zodFieldErrors } from "@/lib/action-result";
import { formatBDT } from "@/lib/money";
import { deliveryZonesSchema, storeSettingsSchema } from "@/schemas/settings";

type Zone = {
  id?: string;
  uid: string;
  name: string;
  fee: string;
  estimate: string;
  isActive: boolean;
};

function focusFirst(errors: Record<string, string>) {
  const first = Object.keys(errors)[0];
  if (first) document.getElementById(first)?.focus();
}

export function DeliveryZonesForm({ initial }: { initial: Zone[] }) {
  const router = useRouter();
  const [zones, setZones] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();

  const update = (i: number, patch: Partial<Zone>) =>
    setZones((z) => z.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const move = (from: number, to: number) =>
    setZones((z) => {
      const next = [...z];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item!);
      return next;
    });
  const activeCount = zones.filter((z) => z.isActive).length;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const payload = zones.map(({ id, name, fee, estimate, isActive }) => ({
      id,
      name,
      fee,
      estimate,
      isActive,
    }));
    const parsed = deliveryZonesSchema.safeParse(payload);
    if (!parsed.success) {
      const fe = Object.fromEntries(
        Object.entries(zodFieldErrors(parsed.error)).map(([k, v]) => [`zones.${k}`, v]),
      );
      setErrors(fe);
      focusFirst(fe);
      return;
    }
    setErrors({});
    start(async () => {
      const res = await saveDeliveryZones(payload);
      if (!res.ok) {
        setErrors(res.fieldErrors ?? {});
        focusFirst(res.fieldErrors ?? {});
        toast.error(res.message);
        return;
      }
      toast.success(res.message ?? "Saved.");
      router.refresh();
    });
  }

  return (
    <form
      onSubmit={submit}
      noValidate
      className="grid gap-5 rounded-lg border border-line bg-surface p-5"
    >
      <div>
        <h2 className="text-lg">Delivery zones</h2>
        <p className="text-sm text-slate">
          Customers pick one at checkout and the fee is added to the cash they pay on delivery.
        </p>
      </div>
      {activeCount === 0 && (
        <p
          className="rounded-md border border-warning/30 bg-warning/10 p-3 text-sm text-warning"
          role="status"
        >
          No zone is active, so checkout is closed. Customers will see that ordering is temporarily
          unavailable.
        </p>
      )}
      <ol className="grid gap-3">
        {zones.map((z, i) => {
          const base = `zones.${i}`;
          return (
            <li
              key={z.uid}
              className="grid items-end gap-3 rounded-md border border-line p-3 md:grid-cols-[2fr_1fr_1.5fr_auto_auto]"
            >
              <Field id={`${base}.name`} label="Zone" required error={errors[`${base}.name`]}>
                <Input
                  {...fieldAria(`${base}.name`, errors[`${base}.name`])}
                  value={z.name}
                  maxLength={60}
                  onChange={(e) => update(i, { name: e.target.value })}
                />
              </Field>
              <Field id={`${base}.fee`} label="Fee (৳)" required error={errors[`${base}.fee`]}>
                <Input
                  {...fieldAria(`${base}.fee`, errors[`${base}.fee`])}
                  value={z.fee}
                  inputMode="numeric"
                  className="font-mono"
                  onChange={(e) => update(i, { fee: e.target.value.replace(/[^\d]/g, "") })}
                />
              </Field>
              <Field
                id={`${base}.estimate`}
                label="Delivery time"
                error={errors[`${base}.estimate`]}
              >
                <Input
                  {...fieldAria(`${base}.estimate`, errors[`${base}.estimate`])}
                  value={z.estimate}
                  maxLength={40}
                  placeholder="1–2 days"
                  onChange={(e) => update(i, { estimate: e.target.value })}
                />
              </Field>
              <div className="flex h-9 items-center gap-2">
                <Switch
                  id={`${base}.isActive`}
                  checked={z.isActive}
                  onCheckedChange={(v) => update(i, { isActive: v })}
                />
                <label htmlFor={`${base}.isActive`} className="text-sm">
                  Active
                </label>
              </div>
              <div className="flex">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Move ${z.name || "zone"} up`}
                  disabled={i === 0}
                  onClick={() => move(i, i - 1)}
                >
                  <ArrowUp />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Move ${z.name || "zone"} down`}
                  disabled={i === zones.length - 1}
                  onClick={() => move(i, i + 1)}
                >
                  <ArrowDown />
                </Button>
              </div>
            </li>
          );
        })}
      </ol>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          type="button"
          variant="outline"
          onClick={() =>
            setZones((z) => [
              ...z,
              {
                uid: Math.random().toString(36).slice(2),
                name: "",
                fee: "",
                estimate: "",
                isActive: true,
              },
            ])
          }
        >
          <Plus aria-hidden />
          Add zone
        </Button>
        <div className="flex items-center gap-3">
          <p className="hidden text-sm text-slate sm:block">
            {zones
              .filter((z) => z.isActive && z.name)
              .map((z) => `${z.name} ${formatBDT(Number(z.fee || 0))}`)
              .join(", ")}
          </p>
          <Button type="submit" size="lg" disabled={pending}>
            {pending && <Loader2 className="animate-spin" aria-hidden />}
            Save zones
          </Button>
        </div>
      </div>
    </form>
  );
}

type Settings = {
  announcementEnabled: boolean;
  announcementText: string;
  contactPhone: string;
  contactEmail: string;
  contactAddress: string;
  facebookUrl: string;
  instagramUrl: string;
  youtubeUrl: string;
  discordUrl: string;
  lowStockThreshold: string;
};

export function StoreSettingsForm({ initial }: { initial: Settings }) {
  const router = useRouter();
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const set = (patch: Partial<Settings>) => setValues((v) => ({ ...v, ...patch }));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = storeSettingsSchema.safeParse(values);
    if (!parsed.success) {
      const fe = zodFieldErrors(parsed.error);
      setErrors(fe);
      focusFirst(fe);
      return;
    }
    setErrors({});
    start(async () => {
      const res = await saveStoreSettings(values);
      if (!res.ok) {
        setErrors(res.fieldErrors ?? {});
        focusFirst(res.fieldErrors ?? {});
        toast.error(res.message);
        return;
      }
      toast.success(res.message ?? "Saved.");
      router.refresh();
    });
  }

  const text = (
    key: keyof Settings,
    label: string,
    opts: { hint?: string; max: number; placeholder?: string; mode?: "email" | "tel" | "url" },
  ) => (
    <Field id={key} label={label} error={errors[key]} hint={opts.hint}>
      <Input
        {...fieldAria(key, errors[key], !!opts.hint)}
        value={values[key] as string}
        maxLength={opts.max}
        placeholder={opts.placeholder}
        inputMode={opts.mode}
        type={opts.mode === "email" ? "email" : "text"}
        onChange={(e) => set({ [key]: e.target.value } as Partial<Settings>)}
      />
    </Field>
  );

  return (
    <form onSubmit={submit} noValidate className="grid gap-8">
      <section className="grid gap-5 rounded-lg border border-line bg-surface p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg">Announcement bar</h2>
            <p className="text-sm text-slate">
              A single line above the header on every storefront page.
            </p>
          </div>
          <Switch
            id="announcementEnabled"
            aria-label="Show announcement bar"
            checked={values.announcementEnabled}
            onCheckedChange={(v) => set({ announcementEnabled: v })}
          />
        </div>
        <Field
          id="announcementText"
          label="Announcement"
          error={errors.announcementText}
          counter={{ value: values.announcementText.length, max: 160 }}
        >
          <Input
            {...fieldAria("announcementText", errors.announcementText)}
            value={values.announcementText}
            maxLength={160}
            placeholder="Free delivery inside Dhaka this week"
            onChange={(e) => set({ announcementText: e.target.value })}
          />
        </Field>
      </section>

      <section className="grid gap-5 rounded-lg border border-line bg-surface p-5 md:grid-cols-2">
        <div className="md:col-span-2">
          <h2 className="text-lg">Contact details</h2>
          <p className="text-sm text-slate">
            Shown in the footer, on invoices and in search engine data.
          </p>
        </div>
        {text("contactPhone", "Phone", { max: 30, placeholder: "01XXXXXXXXX", mode: "tel" })}
        {text("contactEmail", "Email", {
          max: 254,
          placeholder: "hello@kromakeys.com",
          mode: "email",
        })}
        <Field
          id="contactAddress"
          label="Address"
          error={errors.contactAddress}
          className="md:col-span-2"
        >
          <Textarea
            {...fieldAria("contactAddress", errors.contactAddress)}
            value={values.contactAddress}
            rows={2}
            maxLength={300}
            onChange={(e) => set({ contactAddress: e.target.value })}
          />
        </Field>
        {text("facebookUrl", "Facebook page", {
          max: 300,
          placeholder: "https://facebook.com/kromakeys",
          mode: "url",
        })}
        {text("instagramUrl", "Instagram", {
          max: 300,
          placeholder: "https://instagram.com/kromakeys",
          mode: "url",
        })}
        {text("youtubeUrl", "YouTube", {
          max: 300,
          placeholder: "https://youtube.com/@kromakeys",
          mode: "url",
        })}
        {text("discordUrl", "Discord invite", {
          max: 300,
          placeholder: "https://discord.gg/…",
          mode: "url",
        })}
      </section>

      <section className="grid gap-5 rounded-lg border border-line bg-surface p-5">
        <div>
          <h2 className="text-lg">Inventory</h2>
          <p className="text-sm text-slate">
            Variants at or below this number show a low stock warning.
          </p>
        </div>
        <Field
          id="lowStockThreshold"
          label="Low stock threshold"
          error={errors.lowStockThreshold}
          className="max-w-48"
        >
          <Input
            {...fieldAria("lowStockThreshold", errors.lowStockThreshold)}
            value={values.lowStockThreshold}
            inputMode="numeric"
            className="font-mono"
            onChange={(e) => set({ lowStockThreshold: e.target.value.replace(/[^\d]/g, "") })}
          />
        </Field>
      </section>

      <Button type="submit" size="lg" disabled={pending} className="justify-self-start">
        {pending && <Loader2 className="animate-spin" aria-hidden />}
        Save settings
      </Button>
    </form>
  );
}
